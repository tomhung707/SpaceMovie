import type { VoManifest } from '../../contracts/audio.schema.ts';
import type { Brief } from '../../contracts/brief.schema.ts';
import type { MotionObjectSpec, VisualExplanationBeat } from '../../contracts/motion.schema.ts';
import type { CompiledShot, CompiledTimeline } from '../../contracts/timeline.schema.ts';
import {
  classifyScaleNote,
  classifyTextCueLayer,
  DEFAULT_PRODUCTION_VISIBILITY_POLICY,
  isTextCueVisible,
  shouldRenderNotToScaleLabel,
} from '../../contracts/visibility.ts';
import { evaluateMotionScene } from '../visual/motion-engine/scene-graph.ts';
import { worldToScreen } from '../visual/motion-engine/camera.ts';
import { QA_ERROR_CODES, type UnifiedQaStatus } from './unified-qa.ts';

export const SEMANTIC_QA_ERROR_CODES = {
  ...QA_ERROR_CODES,
  MISSING_VISUAL_EVIDENCE: 'FAULT_MISSING_VISUAL_EVIDENCE',
  OBJECT_INVISIBLE_IN_FRAME: 'FAULT_OBJECT_INVISIBLE_IN_FRAME',
  DISTANCE_RULER_MISSING: 'FAULT_DISTANCE_RULER_MISSING',
  MOON_ROTATION_WRONG: 'FAULT_MOON_ROTATION_WRONG',
  DECORATIVE_UNRELATED_MOTION: 'FAULT_DECORATIVE_UNRELATED_MOTION',
  LABEL_TOO_SMALL_OR_OVERLAP: 'FAULT_LABEL_TOO_SMALL_OR_OVERLAP',
  EMPTY_PAYOFF: 'FAULT_EMPTY_PAYOFF',
  COMPOSITION_MONOTONY: 'FAULT_COMPOSITION_MONOTONY',
  CLEAN_VISUAL_VIOLATION: 'FAULT_CLEAN_VISUAL_POLLUTION',
  BRAND_ACTING_INSUFFICIENT: 'FAULT_HOST_LOGO_ONLY',
} as const;

export type SemanticVisualIssue = {
  code: string;
  severity: 'P0' | 'P1' | 'P2';
  criterion: string;
  shotId?: string;
  beatId?: string;
  frame?: number;
  message: string;
};

export type RenderedEvidenceSnapshot = {
  viewport?: string;
  evidenceSummary?: {
    renderedEvidenceKinds: string[];
    renderedByShot?: Record<string, string[]>;
    invisibleEvidenceObjects: string[];
    missingRulers: string[];
    smallLabels: string[];
    labelOverlaps: string[];
    markerAnglesByObject?: Record<string, Array<{ frame: number; angle: number }>>;
    hostOccludingEvidence?: string[];
    hostVisibleFrames?: number;
    hostDistinctMotions?: string[];
  };
};

export type BrandActingReport = {
  hostVisibleShots: number;
  totalShots: number;
  hostVisibleRatio: number;
  hasHookHost: boolean;
  hasMidActingHost: boolean;
  hasPayoffHost: boolean;
  interactiveActingShots: number;
  distinctHostMotions: string[];
  renderedHostFramesObserved: number | null;
  status: 'pass' | 'warn' | 'fail';
  notes: string[];
};

export type SemanticVisualQaReport = {
  schemaVersion: '1.0';
  briefId: string;
  status: UnifiedQaStatus;
  errorCodes: string[];
  issues: SemanticVisualIssue[];
  criteria: Array<{
    id: string;
    label: string;
    status: 'pass' | 'warn' | 'fail';
    details: string[];
  }>;
  brandActing: BrandActingReport;
  metrics: {
    beatsAudited: number;
    claimToVisualCoveragePct: number;
    uniqueCompositions: number;
    hostBesidePlanetRatio: number;
    renderedEvidenceVerified: boolean;
  };
  verificationLayers: {
    automatedStructural: UnifiedQaStatus;
    renderedVisual: UnifiedQaStatus;
    humanComprehension: 'HUMAN_REVIEW_PENDING';
  };
};

function effectiveShotObjects(timeline: CompiledTimeline, shot: CompiledShot): MotionObjectSpec[] {
  const shared = timeline.motionTimeline?.sharedObjects ?? [];
  const map = new Map<string, MotionObjectSpec>();
  for (const s of shared) map.set(s.id, s);
  for (const o of shot.motionScene?.objects ?? []) {
    const prev = map.get(o.id);
    map.set(o.id, prev ? { ...prev, ...o, metadata: { ...prev.metadata, ...o.metadata } } : o);
  }
  return [...map.values()];
}

function inferRequiredKindsFromNarration(shot: CompiledShot, beat?: VisualExplanationBeat, briefDialogue?: string): string[] {
  const explicit = beat?.requiredVisualKinds ?? [];
  if (explicit.length > 0) return explicit;
  const text = `${briefDialogue ?? ''} ${beat?.narration ?? ''} ${beat?.visualEvidence ?? ''}`.toLowerCase();
  const req = new Set<string>();
  if (/(đại dương|băng biển|mặt cắt.*nước|tầng nước sâu)/u.test(text)) req.add('ocean-cutaway');
  if (/(miệng phun thủy nhiệt|hóa tổng hợp|vi khuẩn đáy biển)/u.test(text)) req.add('hydrothermal-vent');
  if (/(tiếp tuyến|tangent)/u.test(text)) req.add('tangent-arrow');
  if (/(trường hấp dẫn|sóng hấp dẫn|tốc độ ánh sáng)/u.test(text)) req.add('gravity-wave-ring');
  if (/(188|thước đo|khoảng cách tương ứng)/u.test(text) && !text.includes('không vẽ theo tỉ lệ')) {
    req.add('distance-track');
  }
  return [...req];
}

function boxVisibleRatio(
  center: { x: number; y: number },
  radiusPx: number,
  width: number,
  height: number,
): number {
  const left = center.x - radiusPx;
  const right = center.x + radiusPx;
  const top = center.y - radiusPx;
  const bottom = center.y + radiusPx;
  const area = Math.max(1, (right - left) * (bottom - top));
  const ix = Math.max(0, Math.min(right, width) - Math.max(left, 0));
  const iy = Math.max(0, Math.min(bottom, height) - Math.max(top, 0));
  return (ix * iy) / area;
}

export function runSemanticVisualQa(input: {
  brief: Brief;
  timeline: CompiledTimeline;
  voManifest?: VoManifest;
  renderedEvidence?: RenderedEvidenceSnapshot | null;
  unexplainedDeadAirSec?: number;
  minLabelFontPx?: number;
}): SemanticVisualQaReport {
  const issues: SemanticVisualIssue[] = [];
  const errorCodes = new Set<string>();
  const { timeline, brief } = input;
  const fps = timeline.fps;
  const maxDeadAirSec = input.unexplainedDeadAirSec ?? 1.5;
  const minFont = input.minLabelFontPx ?? 24;
  const explanationBeats = timeline.motionTimeline?.visualExplanationPlan?.beats ?? [];
  const visibilityPolicy =
    timeline.visibilityPolicy ??
    timeline.motionTimeline?.visibilityPolicy ??
    brief.visibilityPolicy ??
    DEFAULT_PRODUCTION_VISIBILITY_POLICY;

  const fail = (
    code: string,
    severity: 'P0' | 'P1' | 'P2',
    criterion: string,
    message: string,
    extra: { shotId?: string; beatId?: string; frame?: number } = {},
  ) => {
    if (severity !== 'P2') errorCodes.add(code);
    issues.push({ code, severity, criterion, message, ...extra });
  };

  let coveredBeats = 0;
  const compositions: string[] = [];
  let hostBesidePlanetCount = 0;
  let hostVisibleShots = 0;
  let interactiveActingShots = 0;
  const distinctHostMotions = new Set<string>();
  let hasHookHost = false;
  let hasMidActingHost = false;
  let hasPayoffHost = false;

  if (
    visibilityPolicy.showSourceAttribution ||
    visibilityPolicy.showTechnicalAnnotations ||
    visibilityPolicy.showDebugOverlay ||
    visibilityPolicy.showScaleDisclaimerWhenRequired
  ) {
    fail(
      SEMANTIC_QA_ERROR_CODES.CLEAN_VISUAL_VIOLATION,
      'P1',
      'clean-visual-standard',
      'Production visibilityPolicy must keep showSourceAttribution, showTechnicalAnnotations, showDebugOverlay, and showScaleDisclaimerWhenRequired disabled by default.',
    );
  }

  for (const [shotIdx, shot] of timeline.shots.entries()) {
    const ms = shot.motionScene;
    const beat = explanationBeats.find((b) => b.shotId === shot.id) ?? explanationBeats[shotIdx];
    const objs = effectiveShotObjects(timeline, shot);
    const comp = beat?.compositionFamily ?? ms?.compositionFamily ?? 'character-led-opening';
    compositions.push(comp);

    const hasHost = objs.some((o) => o.kind === 'tomhung-cosmic-v1' && (o.opacity ?? 1) > 0.05);
    if (hasHost) {
      hostVisibleShots++;
      if (shotIdx === 0) hasHookHost = true;
      else if (shotIdx === timeline.shots.length - 1) hasPayoffHost = true;
      else hasMidActingHost = true;
      const hostObj = objs.find((o) => o.kind === 'tomhung-cosmic-v1');
      const states = hostObj?.tomhungStates ?? [];
      for (const st of states) {
        if (st.motion) distinctHostMotions.add(st.motion);
      }
      const isInteractive = states.some(
        (st) =>
          Boolean(st.gestureTargetObjectId) ||
          Boolean(st.handAttachment) ||
          ['hold-object', 'point-left', 'point-right', 'point-up', 'point-down', 'inspect', 'surprise', 'curious', 'brand-signature', 'present', 'react', 'fly'].includes(st.motion),
      );
      if (isInteractive) interactiveActingShots++;
    }
    const sphereKinds = new Set(['earth', 'sun', 'moon', 'saturn', 'venus', 'mercury', 'black-hole', 'marble']);
    const simplePlanetCount = objs.filter((o) => sphereKinds.has(o.kind)).length;
    const explanationDiagramCount = objs.filter((o) =>
      ['ocean-cutaway', 'hydrothermal-vent', 'tangent-arrow', 'gravity-wave-ring', 'distance-track', 'observer-viewpoint', 'surface-marker', 'split-panel', 'scale-ruler', 'human-silhouette', 'photon-stream'].includes(o.kind),
    ).length;
    if (hasHost && simplePlanetCount >= 1 && explanationDiagramCount === 0 && !['character-led-opening', 'character-reaction-closeup'].includes(comp)) {
      hostBesidePlanetCount++;
    }

    // 1 & 2 & 7: Claim-to-visual + visual evidence presence & frame visibility
    const reqKinds = inferRequiredKindsFromNarration(shot, beat, brief.shots[shotIdx]?.dialogueText);
    const midFrame = Math.floor(shot.localDurationFrames / 2);
    const evalMid = ms
      ? evaluateMotionScene(timeline, shot, midFrame, shot.globalStartFrame + midFrame, fps, timeline.width, timeline.height)
      : undefined;

    let shotEvidenceOk = true;
    for (const kind of reqKinds) {
      const matchingSpecs = objs.filter((o) => o.kind === kind || o.morphTargetKind === kind);
      if (matchingSpecs.length === 0) {
        shotEvidenceOk = false;
        const isRuler = kind === 'distance-track' || kind === 'scale-ruler';
        fail(
          isRuler ? SEMANTIC_QA_ERROR_CODES.DISTANCE_RULER_MISSING : SEMANTIC_QA_ERROR_CODES.MISSING_VISUAL_EVIDENCE,
          'P0',
          isRuler ? 'distance-ruler' : 'visual-evidence-relevance',
          `Shot "${shot.id}" explains "${beat?.scientificClaim ?? shot.narrativePurpose}" without required "${kind}" visual evidence.`,
          { shotId: shot.id, beatId: beat?.beatId },
        );
        continue;
      }

      if (evalMid) {
        const anyVisibleAtAnyKey = matchingSpecs.some((spec) => {
          const checkFrames = [0, Math.min(shot.localDurationFrames - 1, midFrame), Math.max(0, shot.localDurationFrames - 10)];
          return checkFrames.some((lf) => {
            const evalAt = evaluateMotionScene(timeline, shot, lf, shot.globalStartFrame + lf, fps, timeline.width, timeline.height);
            const st = evalAt?.objectsMap.get(spec.id);
            if (!evalAt || !st || st.opacity <= 0.05) return false;
            const sc = worldToScreen(evalAt.camera, st.position, st.depth, timeline.width, timeline.height);
            const r = Math.max(24, spec.baseRadius * Math.hypot(st.matrix[0], st.matrix[1]) * evalAt.camera.zoom);
            return boxVisibleRatio(sc, r, timeline.width, timeline.height) >= 0.15;
          });
        });

        if (!anyVisibleAtAnyKey) {
          shotEvidenceOk = false;
          const isRuler = kind === 'distance-track' || kind === 'scale-ruler';
          fail(
            isRuler ? SEMANTIC_QA_ERROR_CODES.DISTANCE_RULER_MISSING : SEMANTIC_QA_ERROR_CODES.OBJECT_INVISIBLE_IN_FRAME,
            'P0',
            isRuler ? 'distance-ruler' : 'object-visibility',
            `Evidence object "${kind}" exists in "${shot.id}" scene graph but is invisible or off-viewport in rendered frames.`,
            { shotId: shot.id, beatId: beat?.beatId, frame: midFrame },
          );
        }
      }
    }

    // Check explicit hero / required non-hidden objects visibility at midFrame
    if (evalMid) {
      for (const spec of objs) {
        if (!spec.isHero) continue;
        const ev = evalMid.objectsMap.get(spec.id);
        if (!ev || ev.opacity <= 0.05) {
          fail(
            SEMANTIC_QA_ERROR_CODES.OBJECT_INVISIBLE_IN_FRAME,
            'P0',
            'object-visibility',
            `Hero evidence object "${spec.id}" (${spec.kind}) is transparent/hidden at mid-frame ${midFrame} in "${shot.id}".`,
            { shotId: shot.id, beatId: beat?.beatId, frame: midFrame },
          );
        }
      }
    }

    if (shotEvidenceOk && (reqKinds.length > 0 || objs.length > 0)) coveredBeats++;

    // 3: Semantic motion check (flag decorative/unrelated motion when beat intends static inspection hold or erratic jitter)
    if (beat && ms) {
      const staticIntent = /\b(static|still|freeze|hold|đứng yên|giữ nguyên|giữ tĩnh)\b/i.test(
        `${beat.subjectAction} ${beat.cameraIntent}`,
      );
      if (staticIntent) {
        const subjectObj = objs.find(
          (o) => o.id === beat.subject || beat.visualEvidence.includes(o.id) || beat.visualEvidence.includes(o.kind),
        );
        const hasDecorativeOscillation = Boolean(
          (subjectObj?.breathing && subjectObj.breathing.amplitude >= 0.08) ||
          subjectObj?.tracks?.rotationDeg?.some((k, idx, arr) => idx > 0 && Math.abs(k.value - arr[idx - 1].value) >= 45),
        );
        if (hasDecorativeOscillation) {
          fail(
            SEMANTIC_QA_ERROR_CODES.DECORATIVE_UNRELATED_MOTION,
            'P1',
            'semantic-motion',
            `Shot "${shot.id}" pairs decorative spin/breathing motion with a static semantic hold intent ("${beat.subjectAction}").`,
            { shotId: shot.id, beatId: beat.beatId },
          );
        }
      }
    }

    // 5 & 9: Label font size >= 24px + label-to-label overlap + Clean Visual gate
    if (ms) {
      const visibleCues = ms.textCues.filter((cue) => isTextCueVisible(cue, visibilityPolicy));
      for (const cue of visibleCues) {
        if (
          !cue.licenseAttributionRequired &&
          ['source-attribution', 'technical-annotation', 'debug-overlay', 'scale-disclaimer'].includes(
            classifyTextCueLayer(cue),
          )
        ) {
          fail(
            SEMANTIC_QA_ERROR_CODES.CLEAN_VISUAL_VIOLATION,
            'P1',
            'clean-visual-standard',
            `Visible text cue "${cue.id}" in "${shot.id}" leaks source/technical/debug/scale-disclaimer text onto rendered video frames.`,
            { shotId: shot.id, beatId: beat?.beatId },
          );
        }
        if (cue.fontSize < minFont && cue.role !== 'scale-note' && cue.role !== 'scale-disclaimer') {
          fail(
            SEMANTIC_QA_ERROR_CODES.LABEL_TOO_SMALL_OR_OVERLAP,
            'P1',
            'subtitle-label-readability',
            `Text cue "${cue.id}" in "${shot.id}" uses fontSize=${cue.fontSize}px (< ${minFont}px minimum).`,
            { shotId: shot.id, beatId: beat?.beatId },
          );
        }
      }
      if (ms.notToScaleLabel && shouldRenderNotToScaleLabel(ms.notToScaleLabel, visibilityPolicy)) {
        fail(
          SEMANTIC_QA_ERROR_CODES.CLEAN_VISUAL_VIOLATION,
          'P1',
          'clean-visual-standard',
          `notToScaleLabel in "${shot.id}" would render on screen under current visibilityPolicy; disable showScaleDisclaimerWhenRequired or move scale clarity to narration/metadata.`,
          { shotId: shot.id, beatId: beat?.beatId },
        );
      }
      if (ms.notToScaleLabel && ['technical-annotation', 'debug-overlay'].includes(classifyScaleNote(ms.notToScaleLabel))) {
        fail(
          SEMANTIC_QA_ERROR_CODES.CLEAN_VISUAL_VIOLATION,
          'P1',
          'clean-visual-standard',
          `notToScaleLabel in "${shot.id}" contains technical/debug text instead of a viewer-relevant scale disclaimer.`,
          { shotId: shot.id, beatId: beat?.beatId },
        );
      }
      for (let i = 0; i < visibleCues.length; i++) {
        for (let j = i + 1; j < visibleCues.length; j++) {
          const a = visibleCues[i];
          const b = visibleCues[j];
          if (a.space !== 'screen' || b.space !== 'screen') continue;
          if (a.endFrame <= b.startFrame || b.endFrame <= a.startFrame) continue;
          const aH = a.fontSize * (a.subtext ? 2.1 : 1.25);
          const bH = b.fontSize * (b.subtext ? 2.1 : 1.25);
          const aW = Math.min(timeline.width * 0.8, a.text.length * a.fontSize * 0.52);
          const bW = Math.min(timeline.width * 0.8, b.text.length * b.fontSize * 0.52);
          const aL = a.align === 'middle' ? a.x - aW / 2 : a.align === 'end' ? a.x - aW : a.x;
          const bL = b.align === 'middle' ? b.x - bW / 2 : b.align === 'end' ? b.x - bW : b.x;
          const ox = Math.max(0, Math.min(aL + aW, bL + bW) - Math.max(aL, bL));
          const oy = Math.max(0, Math.min(a.y + aH * 0.4, b.y + bH * 0.4) - Math.max(a.y - aH * 0.6, b.y - bH * 0.6));
          if (ox * oy > Math.min(aW * aH, bW * bH) * 0.2) {
            fail(
              SEMANTIC_QA_ERROR_CODES.LABEL_TOO_SMALL_OR_OVERLAP,
              'P1',
              'subtitle-label-readability',
              `Screen text cues "${a.id}" and "${b.id}" overlap in shot "${shot.id}".`,
              { shotId: shot.id, beatId: beat?.beatId },
            );
          }
        }
      }

      // 6: Scientific geometry — Lunar surface orientation & rotation rule check
      if (beat?.expectedRotationRule && beat.expectedRotationRule !== 'none') {
        const moonObj = objs.find((o) => o.kind === 'moon' || o.id.includes('moon'));
        const markerObj = objs.find((o) => o.kind === 'surface-marker' && (!o.parentId || o.parentId === moonObj?.id));
        const rotKeys = moonObj?.tracks?.rotationDeg ?? markerObj?.tracks?.rotationDeg ?? [];
        const orbitDelta = (() => {
          if (moonObj?.orbit) return (moonObj.orbit.angularSpeedDegPerSec * shot.localDurationFrames) / fps;
          const pos = moonObj?.tracks?.position ?? [];
          if (pos.length >= 2) {
            const cx = 540;
            const cy = 780;
            const a0 = Math.atan2(pos[0].y - cy, pos[0].x - cx) * (180 / Math.PI);
            const a1 = Math.atan2(pos[pos.length - 1].y - cy, pos[pos.length - 1].x - cx) * (180 / Math.PI);
            let d = a1 - a0;
            while (d <= -180) d += 360;
            while (d > 180) d -= 360;
            return d;
          }
          return 0;
        })();
        const rotDelta =
          rotKeys.length >= 2 ? rotKeys[rotKeys.length - 1].value - rotKeys[0].value : 0;

        if (beat.expectedRotationRule === 'synchronous' && Math.abs(orbitDelta) >= 20) {
          if (Math.abs(rotDelta) < 10 || Math.sign(rotDelta) !== Math.sign(orbitDelta)) {
            fail(
              SEMANTIC_QA_ERROR_CODES.MOON_ROTATION_WRONG,
              'P0',
              'scientific-geometry',
              `Shot "${shot.id}" expects synchronous lunar rotation matching orbit (${orbitDelta.toFixed(0)}deg), got rotation delta=${rotDelta.toFixed(0)}deg.`,
              { shotId: shot.id, beatId: beat.beatId },
            );
          }
        }
        if (beat.expectedRotationRule === 'non-rotating' && Math.abs(rotDelta) > 10) {
          fail(
            SEMANTIC_QA_ERROR_CODES.MOON_ROTATION_WRONG,
            'P0',
            'scientific-geometry',
            `Shot "${shot.id}" demonstrates a non-rotating Moon counterfactual but lunar rotation changed by ${rotDelta.toFixed(0)}deg.`,
            { shotId: shot.id, beatId: beat.beatId },
          );
        }
      }

      // Host occluding non-host scientific evidence object in scene graph
      if (evalMid && hasHost) {
        const hostEv = evalMid.objectsOrdered.find((o) => o.spec.kind === 'tomhung-cosmic-v1');
        if (hostEv && hostEv.opacity > 0.1) {
          const hs = worldToScreen(evalMid.camera, hostEv.position, hostEv.depth, timeline.width, timeline.height);
          const hr = hostEv.spec.baseRadius * Math.hypot(hostEv.matrix[0], hostEv.matrix[1]) * evalMid.camera.zoom * 0.72;
          for (const evObj of evalMid.objectsOrdered) {
            if (evObj.spec.kind === 'tomhung-cosmic-v1' || evObj.opacity <= 0.1) continue;
            const isPrimaryEvidence = reqKinds.includes(evObj.spec.kind) || evObj.spec.isHero;
            if (!isPrimaryEvidence) continue;
            const es = worldToScreen(evalMid.camera, evObj.position, evObj.depth, timeline.width, timeline.height);
            const er = Math.max(24, evObj.spec.baseRadius * Math.hypot(evObj.matrix[0], evObj.matrix[1]) * evalMid.camera.zoom * 0.6);
            const ox = Math.max(0, Math.min(hs.x + hr, es.x + er) - Math.max(hs.x - hr, es.x - er));
            const oy = Math.max(0, Math.min(hs.y + hr, es.y + er) - Math.max(hs.y - hr, es.y - er));
            const eArea = Math.max(1, 4 * er * er);
            if (ox * oy > eArea * 0.32) {
              fail(
                QA_ERROR_CODES.CHARACTER_OCCLUDES_DATA,
                'P1',
                'host-action-relevance',
                `TomHưng overlaps primary scientific object "${evObj.spec.id}" (${evObj.spec.kind}) in shot "${shot.id}".`,
                { shotId: shot.id, beatId: beat?.beatId, frame: midFrame },
              );
            }
          }
        }
      }
    }

    // 10: Trailing dead air after VO ends without intentionalHoldReason
    const voSpan = timeline.voSpans.find((v) => v.shotId === shot.id);
    const hasHoldReason = Boolean(
      shot.editing?.intentionalHoldReason ||
      ms?.intentionalHoldReason ||
      brief.motionTimeline?.creativeDirectionPlan?.beats.find((b) => b.beatId === beat?.beatId)?.intentionalHoldReason,
    );
    if (voSpan && !hasHoldReason) {
      const trailingSec = Math.max(0, shot.globalEndFrame - voSpan.globalEndFrame) / fps;
      if (trailingSec > maxDeadAirSec) {
        fail(
          QA_ERROR_CODES.UNEXPLAINED_DEAD_AIR,
          'P1',
          'pacing-dead-air',
          `Shot "${shot.id}" lingers ${trailingSec.toFixed(2)}s (> ${maxDeadAirSec}s) after VO ends without intentionalHoldReason.`,
          { shotId: shot.id, beatId: beat?.beatId },
        );
      }
    }

    // 11: Payoff visualization check on final shot
    if (shotIdx === timeline.shots.length - 1 && timeline.shots.length >= 2) {
      const visibleNonHostScientific = objs.filter(
        (o) =>
          o.kind !== 'tomhung-cosmic-v1' &&
          o.kind !== 'guide-probe-v1' &&
          (o.opacity ?? 1) > 0.05 &&
          (!evalMid || (evalMid.objectsMap.get(o.id)?.opacity ?? 0) > 0.05),
      );
      if (visibleNonHostScientific.length === 0) {
        fail(
          SEMANTIC_QA_ERROR_CODES.EMPTY_PAYOFF,
          'P1',
          'payoff-visualization',
          `Closing payoff shot "${shot.id}" renders host on an empty backdrop without scientific visual payoff.`,
          { shotId: shot.id, beatId: beat?.beatId },
        );
      }
    }
  }

  // 4: Composition monotony check
  let maxStreak = 0;
  let curStreak = 0;
  let prevComp = '';
  for (const c of compositions) {
    curStreak = c === prevComp ? curStreak + 1 : 1;
    prevComp = c;
    maxStreak = Math.max(maxStreak, curStreak);
  }
  const uniqueCompositions = new Set(compositions).size;
  const hostBesidePlanetRatio = timeline.shots.length
    ? Number((hostBesidePlanetCount / timeline.shots.length).toFixed(2))
    : 0;
  if (timeline.shots.length >= 3 && (maxStreak >= 3 || hostBesidePlanetRatio > 0.6)) {
    fail(
      SEMANTIC_QA_ERROR_CODES.COMPOSITION_MONOTONY,
      'P2',
      'composition-repetition',
      `Composition monotony detected: maxStreak=${maxStreak}, hostBesidePlanetRatio=${hostBesidePlanetRatio}.`,
    );
  }

  // Chrome rendered evidence rollup if available
  const re = input.renderedEvidence?.evidenceSummary;
  if (re) {
    for (const inv of re.invisibleEvidenceObjects) {
      fail(
        SEMANTIC_QA_ERROR_CODES.OBJECT_INVISIBLE_IN_FRAME,
        'P0',
        'rendered-object-visibility',
        `Chrome DOM confirmed invisible evidence object: ${inv}`,
      );
    }
    for (const mr of re.missingRulers) {
      fail(
        SEMANTIC_QA_ERROR_CODES.DISTANCE_RULER_MISSING,
        'P0',
        'rendered-distance-ruler',
        `Chrome DOM confirmed off-screen or missing ruler: ${mr}`,
      );
    }
    for (const sl of re.smallLabels) {
      fail(
        SEMANTIC_QA_ERROR_CODES.LABEL_TOO_SMALL_OR_OVERLAP,
        'P1',
        'rendered-label-readability',
        `Chrome DOM small label: ${sl}`,
      );
    }
    for (const ov of re.labelOverlaps) {
      fail(
        SEMANTIC_QA_ERROR_CODES.LABEL_TOO_SMALL_OR_OVERLAP,
        'P1',
        'rendered-label-overlap',
        `Chrome DOM overlapping scientific labels: ${ov}`,
      );
    }
    for (const occ of re.hostOccludingEvidence ?? []) {
      fail(
        QA_ERROR_CODES.CHARACTER_OCCLUDES_DATA,
        'P1',
        'rendered-host-occlusion',
        occ,
      );
    }
  }

  const claimToVisualCoveragePct = timeline.shots.length
    ? Math.round((coveredBeats / timeline.shots.length) * 100)
    : 100;

  const totalShots = timeline.shots.length;
  const hostVisibleRatio = totalShots ? Number((hostVisibleShots / totalShots).toFixed(2)) : 0;
  const brandActingNotes: string[] = [];
  const isLongMultiShotCosmic = brief.style === 'cosmic-motion-v1' && totalShots >= 4;
  if (isLongMultiShotCosmic) {
    if (hostVisibleShots < 3) {
      brandActingNotes.push(`Host appears in ${hostVisibleShots}/${totalShots} shots (need >= 3 for multi-beat storytelling).`);
    }
    if (!hasHookHost) brandActingNotes.push('Missing TomHưng in hook shot (shot 0).');
    if (!hasMidActingHost) brandActingNotes.push('Missing TomHưng in mid-explanation / discovery shots.');
    if (!hasPayoffHost) brandActingNotes.push('Missing TomHưng in closing payoff shot.');
    if (distinctHostMotions.size < 2) {
      brandActingNotes.push(`Host uses only ${distinctHostMotions.size} distinct motion(s) (need >= 2).`);
    }
    if (brandActingNotes.length > 0) {
      fail(
        SEMANTIC_QA_ERROR_CODES.BRAND_ACTING_INSUFFICIENT,
        'P1',
        'brand-acting',
        `TomHưng Brand Acting insufficient (${hostVisibleShots}/${totalShots} shots): ${brandActingNotes.join(' ')}`,
      );
    }
  } else {
    brandActingNotes.push(`Short ${totalShots}-shot fixture (${hostVisibleShots}/${totalShots} host shots).`);
  }

  const hasHard = issues.some((i) => i.severity === 'P0' || i.severity === 'P1');
  const status: UnifiedQaStatus = hasHard ? 'FAIL' : issues.length > 0 ? 'PASS_WITH_WARNINGS' : 'PASS';

  const criteriaLabels: Array<[string, string]> = [
    ['visual-evidence-relevance', '1-2. Claim-to-Visual & Visual Evidence Relevance'],
    ['semantic-motion', '3. Semantic Motion Purpose (No Decorative Jitter)'],
    ['composition-repetition', '4. Composition Diversity & Anti-Monotony'],
    ['host-action-relevance', '5. Host Action Relevance & Zero Occlusion'],
    ['brand-acting', '5b. TomHưng Brand Acting Standard (Hook + Mid Interaction + Payoff)'],
    ['scientific-geometry', '6. Scientific Geometry & Lunar Rotation Fidelity'],
    ['object-visibility', '7-8. Object Visibility & Camera Arrival'],
    ['subtitle-label-readability', '9. Scientific Label Size (>=24px) & Zero Overlap'],
    ['pacing-dead-air', '10. Pacing & Unexplained Dead Air (<=1.5s)'],
    ['payoff-visualization', '11. Closing Visual Payoff'],
    ['clean-visual-standard', '12. Clean Visual Standard (Zero On-Screen Source/Tech/Debug Clutter)'],
  ];

  const criteria = criteriaLabels.map(([id, label]) => {
    const matched = issues.filter((iss) => iss.criterion.includes(id));
    const st: 'pass' | 'warn' | 'fail' = matched.some((m) => m.severity === 'P0' || m.severity === 'P1')
      ? 'fail'
      : matched.length > 0
        ? 'warn'
        : 'pass';
    return {
      id,
      label,
      status: st,
      details: matched.length > 0 ? matched.map((m) => `[${m.code}] ${m.message}`) : ['Verified OK'],
    };
  });

  return {
    schemaVersion: '1.0',
    briefId: brief.id,
    status,
    errorCodes: [...errorCodes],
    issues,
    criteria,
    brandActing: {
      hostVisibleShots,
      totalShots,
      hostVisibleRatio,
      hasHookHost,
      hasMidActingHost,
      hasPayoffHost,
      interactiveActingShots,
      distinctHostMotions: [...distinctHostMotions],
      renderedHostFramesObserved: re?.hostVisibleFrames ?? null,
      status: brandActingNotes.length > 0 && isLongMultiShotCosmic ? 'fail' : 'pass',
      notes: brandActingNotes.length > 0 ? brandActingNotes : ['TomHưng drives hook, mid-explanation interaction, and closing payoff cleanly.'],
    },
    metrics: {
      beatsAudited: Math.max(timeline.shots.length, explanationBeats.length),
      claimToVisualCoveragePct,
      uniqueCompositions,
      hostBesidePlanetRatio,
      renderedEvidenceVerified: Boolean(re),
    },
    verificationLayers: {
      automatedStructural: status,
      renderedVisual: re ? (re.invisibleEvidenceObjects.length + re.missingRulers.length + re.smallLabels.length + re.labelOverlaps.length > 0 ? 'FAIL' : 'PASS') : 'NOT_RUN',
      humanComprehension: 'HUMAN_REVIEW_PENDING',
    },
  };
}
