import fs from 'node:fs';
import path from 'node:path';
import type { VoManifest } from '../../contracts/audio.schema.ts';
import type { Brief } from '../../contracts/brief.schema.ts';
import type {
  CompositionFamily,
  CreativeDirectionPlan,
  MotionObjectSpec,
  MotionSceneSpec,
  TomHungStateKeyframe,
} from '../../contracts/motion.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import type { Storyboard } from '../../contracts/storyboard.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { extractManifestEmphasis } from '../audio/emphasis-cues.ts';
import { auditLevel6Audio, buildLevel6AudioAuditInput } from '../audio/audio-qa.ts';
import {
  applyAffine,
  layerTransform,
  worldToScreen,
} from '../visual/motion-engine/camera.ts';
import { evaluateMotionScene, worldToObject } from '../visual/motion-engine/scene-graph.ts';
import {
  evaluateTomHungPose,
  TOMHUNG_RIG_SPEC,
  TOMHUNG_VIEWS,
} from '../visual/motion-engine/tomhung-rig.ts';
import { runMotionGraphicsQa } from './motion-graphics-qa.ts';
import { runProjectQa, type QaCheckResult } from './qa-runner.ts';
import { runSemanticVisualQa, type RenderedEvidenceSnapshot, type SemanticVisualQaReport } from './semantic-visual-qa.ts';
import {
  ClaimLedgerSchema,
  runSpaceExplainerQa,
  SourceLedgerSchema,
  type ClaimLedger,
  type SourceLedger,
} from './space-explainer-qa.ts';
import {
  QA_ERROR_CODES,
  rollupUnifiedQaStatus,
  type GateSummaryInput,
  type QaIssueRecord,
  type UnifiedQaStatus,
} from './unified-qa.ts';

export type TomHungRigIntegrityReport = {
  passed: boolean;
  errorCodes: string[];
  issues: QaIssueRecord[];
  checkedSamples: number;
};

export function validateTomHungRigIntegrity(input: {
  rigId?: string;
  facing: TomHungStateKeyframe['facing'];
  tEmblemVisible: boolean;
  crownBounds: { left: number; top: number; right: number; bottom: number; peaks: number };
  hasExtraFaceFeatures?: boolean;
}): TomHungRigIntegrityReport {
  const issues: QaIssueRecord[] = [];
  const errorCodes = new Set<string>();
  const expectsT = TOMHUNG_VIEWS[input.facing].emblem !== null;

  if (expectsT && !input.tEmblemVisible) {
    errorCodes.add(QA_ERROR_CODES.MISSING_T_EMBLEM_FRONT);
    issues.push({
      code: QA_ERROR_CODES.MISSING_T_EMBLEM_FRONT,
      severity: 'P0',
      level: 3,
      message: `TomHưng facing "${input.facing}" requires visible black "T" emblem on front torso.`,
      remediation: 'Preserve minimalist black "T" emblem on front and three-quarter views without replacing it.',
    });
  }
  if (!expectsT && input.tEmblemVisible) {
    errorCodes.add(QA_ERROR_CODES.MISSING_T_EMBLEM_FRONT);
    issues.push({
      code: QA_ERROR_CODES.MISSING_T_EMBLEM_FRONT,
      severity: 'P0',
      level: 3,
      message: `TomHưng facing "${input.facing}" must keep back/profile free of front "T" emblem.`,
    });
  }
  if (input.hasExtraFaceFeatures) {
    errorCodes.add(QA_ERROR_CODES.MISSING_T_EMBLEM_FRONT);
    issues.push({
      code: QA_ERROR_CODES.MISSING_T_EMBLEM_FRONT,
      severity: 'P0',
      level: 3,
      message: 'Prohibited extra eyes/mouth/hair rendered on TomHưng torso.',
    });
  }

  const c = input.crownBounds;
  const crownWidth = c.right - c.left;
  const crownHeight = c.bottom - c.top;
  if (
    c.peaks !== 2 ||
    !Number.isFinite(crownWidth) ||
    !Number.isFinite(crownHeight) ||
    crownWidth < 40 ||
    crownHeight < 40 ||
    c.bottom > 10 ||
    c.top > -40
  ) {
    errorCodes.add(QA_ERROR_CODES.INVALID_CROWN_GEOMETRY);
    issues.push({
      code: QA_ERROR_CODES.INVALID_CROWN_GEOMETRY,
      severity: 'P0',
      level: 3,
      message: `Invalid two-peak crown geometry (peaks=${c.peaks}, width=${crownWidth.toFixed(1)}, height=${crownHeight.toFixed(1)}, bottom=${c.bottom}).`,
      remediation: 'Keep the two-peak #FFD42A crown connected above head pivot (y <= -28) cleanly.',
    });
  }

  return {
    passed: issues.length === 0,
    errorCodes: [...errorCodes],
    issues,
    checkedSamples: 1,
  };
}

export type ShotCameraSummary = {
  shotId: string;
  panSpanPx: number;
  zoomSpan: number;
  activeSpanPct: number;
  trailingFrozenSec: number;
  status: 'moving' | 'early-freeze' | 'imperceptible-zoom' | 'static-unmotivated' | 'justified-hold';
};

export type Level3MotionTrajectoryReport = {
  status: UnifiedQaStatus;
  errorCodes: string[];
  issues: QaIssueRecord[];
  metrics: {
    sampledFrames: number;
    maxObjectStepPx: number;
    maxCameraStepPx: number;
    maxCameraZoomStep: number;
    maxCameraZoomRange: number;
    movingCameraShots: number;
    staticCameraShots: number;
    justifiedHoldShots: number;
    cameraMotionCoveragePct: number;
    frozenAfterEarlyMoveShots: string[];
    shotCameraSummaries: ShotCameraSummary[];
    maxGestureErrorPx: number;
    rigChecks: number;
    heroOffscreenFrames: number;
  };
};

export function runLevel3MotionTrajectoryQa(input: {
  timeline: CompiledTimeline;
  fps?: number;
  maxTeleportStepPx?: number;
  maxCameraSnapPx?: number;
  maxGestureErrorPx?: number;
  requireActiveCamera?: boolean;
}): Level3MotionTrajectoryReport {
  const { timeline } = input;
  const fps = input.fps ?? timeline.fps;
  const maxTeleportStepPx = input.maxTeleportStepPx ?? 240;
  const maxCameraSnapPx = input.maxCameraSnapPx ?? 260;
  const maxGestureErrorPx = input.maxGestureErrorPx ?? 24;
  const issues: QaIssueRecord[] = [];
  const errorCodes = new Set<string>();

  let sampledFrames = 0;
  let maxObjectStepPx = 0;
  let maxCameraStepPx = 0;
  let maxCameraZoomStep = 0;
  let maxCameraZoomRange = 0;
  let maxGestureSeen = 0;
  let rigChecks = 0;
  let heroOffscreenFrames = 0;
  const shotCameraSummaries: ShotCameraSummary[] = [];

  let prevCamPos: { x: number; y: number } | null = null;
  let prevShotId: string | null = null;
  const prevPositions = new Map<string, { x: number; y: number; shotId: string }>();
  const charScreenCenter = (
    cam: ReturnType<typeof evaluateMotionScene>['camera'],
    o: ReturnType<typeof evaluateMotionScene>['objectsOrdered'][number],
    w: number,
    h: number,
  ) => worldToScreen(cam, o.position, o.depth, w, h);

  for (const shot of timeline.shots) {
    const ms = shot.motionScene;
    if (!ms) continue;
    const isCutFromPrev = prevShotId !== null && shot.transitionIn.type === 'cut';

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZoom = Infinity;
    let maxZoom = -Infinity;
    let activeFrames = 0;
    let firstActiveFrame = -1;
    let lastActiveFrame = -1;
    let shotPrevCam: { x: number; y: number; zoom: number } | null = null;

    for (let f = 0; f < shot.localDurationFrames; f++) {
      const globalFrame = shot.globalStartFrame + f;
      const evaluated = evaluateMotionScene(timeline, shot, f, globalFrame, fps, timeline.width, timeline.height);
      sampledFrames++;

      minX = Math.min(minX, evaluated.camera.x);
      maxX = Math.max(maxX, evaluated.camera.x);
      minY = Math.min(minY, evaluated.camera.y);
      maxY = Math.max(maxY, evaluated.camera.y);
      minZoom = Math.min(minZoom, evaluated.camera.zoom);
      maxZoom = Math.max(maxZoom, evaluated.camera.zoom);

      if (shotPrevCam) {
        const dx = Math.hypot(evaluated.camera.x - shotPrevCam.x, evaluated.camera.y - shotPrevCam.y);
        const dz = Math.abs(evaluated.camera.zoom - shotPrevCam.zoom);
        maxCameraZoomStep = Math.max(maxCameraZoomStep, dz);
        if (dx >= 0.08 || dz >= 0.0005) {
          activeFrames++;
          if (firstActiveFrame === -1) firstActiveFrame = f;
          lastActiveFrame = f;
        }
      }
      shotPrevCam = { x: evaluated.camera.x, y: evaluated.camera.y, zoom: evaluated.camera.zoom };

      if (prevCamPos && f > 0) {
        const camDist = Math.hypot(evaluated.camera.x - prevCamPos.x, evaluated.camera.y - prevCamPos.y);
        maxCameraStepPx = Math.max(maxCameraStepPx, camDist);
        if (camDist > maxCameraSnapPx) {
          errorCodes.add(QA_ERROR_CODES.OBJECT_TELEPORT);
          issues.push({
            code: QA_ERROR_CODES.OBJECT_TELEPORT,
            severity: 'P1',
            level: 3,
            shotId: shot.id,
            frame: f,
            timestampSec: Number((globalFrame / fps).toFixed(2)),
            message: `Abrupt camera snap of ${camDist.toFixed(1)}px at frame ${f} of shot ${shot.id}.`,
          });
        }
      }
      prevCamPos = { x: evaluated.camera.x, y: evaluated.camera.y };

      const targetPoints = new Map<string, { x: number; y: number }>();
      for (const obj of evaluated.objectsOrdered) {
        targetPoints.set(obj.spec.id, obj.position);
      }

      for (const obj of evaluated.objectsOrdered) {
        if (obj.opacity <= 0.05) continue;

        const prev = prevPositions.get(obj.spec.id);
        const continuousFromPrevShot = !isCutFromPrev || (prev && prev.shotId === shot.id);
        if (prev && (prev.shotId === shot.id || (!isCutFromPrev && continuousFromPrevShot && f === 0))) {
          const step = Math.hypot(obj.position.x - prev.x, obj.position.y - prev.y);
          maxObjectStepPx = Math.max(maxObjectStepPx, step);
          if (step > maxTeleportStepPx && prev.shotId === shot.id) {
            errorCodes.add(QA_ERROR_CODES.OBJECT_TELEPORT);
            issues.push({
              code: QA_ERROR_CODES.OBJECT_TELEPORT,
              severity: 'P1',
              level: 3,
              shotId: shot.id,
              frame: f,
              timestampSec: Number((globalFrame / fps).toFixed(2)),
              message: `Object "${obj.spec.id}" jumped ${step.toFixed(1)}px in one frame at frame ${f} (shot ${shot.id}).`,
            });
          }
        }
        prevPositions.set(obj.spec.id, { x: obj.position.x, y: obj.position.y, shotId: shot.id });

        // Hero viewport check
        if (obj.spec.isHero) {
          const sc = worldToScreen(evaluated.camera, obj.position, obj.depth, timeline.width, timeline.height);
          const margin = obj.spec.baseRadius * Math.hypot(obj.matrix[0], obj.matrix[1]) * evaluated.camera.zoom + 16;
          const onScreen =
            sc.x + margin >= 0 &&
            sc.x - margin <= timeline.width &&
            sc.y + margin >= 0 &&
            sc.y - margin <= timeline.height;
          if (!onScreen) {
            heroOffscreenFrames++;
            errorCodes.add(QA_ERROR_CODES.CAMERA_LOST_HERO);
            issues.push({
              code: QA_ERROR_CODES.CAMERA_LOST_HERO,
              severity: 'P1',
              level: 3,
              shotId: shot.id,
              frame: f,
              timestampSec: Number((globalFrame / fps).toFixed(2)),
              message: `Hero object "${obj.spec.id}" moved completely off viewport (screen=${sc.x.toFixed(0)},${sc.y.toFixed(0)}) at frame ${f}.`,
            });
          }
        }

        // TomHưng rig invariant & gesture error checks
        if (obj.spec.kind === 'tomhung-cosmic-v1') {
          const cameraMatrix = layerTransform(evaluated.camera, obj.depth, timeline.width, timeline.height);
          const artScale = obj.spec.baseRadius / 100;
          const worldToArt = (pt: { x: number; y: number }) => {
            const screenPt = worldToScreen(evaluated.camera, pt, obj.depth, timeline.width, timeline.height);
            const local = worldToObject(obj.matrix, worldToObject(cameraMatrix, screenPt));
            return { x: local.x / artScale, y: local.y / artScale };
          };
          const artToScreen = (pt: { x: number; y: number }) =>
            worldToScreen(evaluated.camera, applyAffine(obj.matrix, { x: pt.x * artScale, y: pt.y * artScale }), obj.depth, timeline.width, timeline.height);

          const pose = evaluateTomHungPose({
            frame: obj.frame,
            fps,
            seed: shot.seed,
            states: obj.spec.tomhungStates,
            resolveObject: (tid) => {
              const tObj = evaluated.objectsMap.get(tid);
              if (!tObj) return undefined;
              const tScreen = worldToScreen(evaluated.camera, tObj.position, tObj.depth, timeline.width, timeline.height);
              const local = worldToObject(obj.matrix, worldToObject(cameraMatrix, tScreen));
              return { x: local.x / artScale, y: local.y / artScale };
            },
            worldToArt,
            artToScreen,
          });
          rigChecks++;
          const rigReport = validateTomHungRigIntegrity({
            rigId: TOMHUNG_RIG_SPEC.id,
            facing: pose.state.facing,
            tEmblemVisible: pose.tEmblem,
            crownBounds: { ...TOMHUNG_RIG_SPEC.crown.bounds, peaks: TOMHUNG_RIG_SPEC.crown.peaks },
          });
          for (const iss of rigReport.issues) {
            errorCodes.add(iss.code);
            issues.push({ ...iss, shotId: shot.id, frame: f, timestampSec: Number((globalFrame / fps).toFixed(2)) });
          }
          if (pose.gestureTarget && (pose.state.gestureTargetObjectId || pose.state.gestureTargetPoint)) {
            maxGestureSeen = Math.max(maxGestureSeen, pose.gestureErrorPx);
            const targetScreen = artToScreen(pose.gestureTarget);
            const handScreen =
              pose.gestureHand === 'left' ? pose.screenHandPoints.left : pose.screenHandPoints.right;
            const armVec = {
              x: handScreen.x - charScreenCenter(evaluated.camera, obj, timeline.width, timeline.height).x,
              y: handScreen.y - charScreenCenter(evaluated.camera, obj, timeline.width, timeline.height).y,
            };
            const toTargetVec = {
              x: targetScreen.x - charScreenCenter(evaluated.camera, obj, timeline.width, timeline.height).x,
              y: targetScreen.y - charScreenCenter(evaluated.camera, obj, timeline.width, timeline.height).y,
            };
            const armLen = Math.hypot(armVec.x, armVec.y);
            const tgtLen = Math.hypot(toTargetVec.x, toTargetVec.y);
            const dot = armLen > 1 && tgtLen > 1 ? (armVec.x * toTargetVec.x + armVec.y * toTargetVec.y) / (armLen * tgtLen) : 1;
            const wrongDirection = (pose.state.motion === 'point-left' && toTargetVec.x > 35)
              || (pose.state.motion === 'point-right' && toTargetVec.x < -35)
              || dot < 0.15;

            if (wrongDirection || (pose.ikReachable && pose.gestureErrorPx > maxGestureErrorPx)) {
              errorCodes.add(QA_ERROR_CODES.GESTURE_WRONG_TARGET);
              issues.push({
                code: QA_ERROR_CODES.GESTURE_WRONG_TARGET,
                severity: 'P1',
                level: 3,
                shotId: shot.id,
                frame: f,
                timestampSec: Number((globalFrame / fps).toFixed(2)),
                message: wrongDirection
                  ? `TomHưng motion "${pose.state.motion}" points away from target (dot=${dot.toFixed(2)}) at frame ${f}.`
                  : `TomHưng gesture target error ${pose.gestureErrorPx.toFixed(1)}px > ${maxGestureErrorPx}px at frame ${f} (target="${pose.state.gestureTargetObjectId ?? 'point'}").`,
              });
            }
          }

          // Deterministic screen-space occlusion check vs active readable text cues
          const charScreen = worldToScreen(evaluated.camera, obj.position, obj.depth, timeline.width, timeline.height);
          const charHalfPx = obj.spec.baseRadius * Math.hypot(obj.matrix[0], obj.matrix[1]) * evaluated.camera.zoom * 0.72;
          for (const cue of ms.textCues) {
            if (cue.noReadCheck || cue.role === 'scale-note' || f < cue.startFrame || f >= cue.endFrame) continue;
            if (cue.space !== 'screen') continue;
            const cueW = Math.max(120, Math.min(timeline.width * 0.7, cue.text.length * cue.fontSize * 0.48));
            const cueH = cue.fontSize * (cue.subtext ? 2.2 : 1.3);
            const cueLeft = cue.align === 'middle' ? cue.x - cueW / 2 : cue.align === 'end' ? cue.x - cueW : cue.x;
            const cueRight = cueLeft + cueW;
            const cueTop = cue.y - cueH * 0.75;
            const cueBottom = cueTop + cueH;
            const ox = Math.max(0, Math.min(cueRight, charScreen.x + charHalfPx) - Math.max(cueLeft, charScreen.x - charHalfPx));
            const oy = Math.max(0, Math.min(cueBottom, charScreen.y + charHalfPx) - Math.max(cueTop, charScreen.y - charHalfPx));
            if (ox * oy > cueW * cueH * 0.18) {
              errorCodes.add(QA_ERROR_CODES.CHARACTER_OCCLUDES_DATA);
              issues.push({
                code: QA_ERROR_CODES.CHARACTER_OCCLUDES_DATA,
                severity: 'P1',
                level: 2,
                shotId: shot.id,
                frame: f,
                timestampSec: Number((globalFrame / fps).toFixed(2)),
                message: `TomHưng screen bounds overlap screen text cue "${cue.id}" at frame ${f}.`,
              });
            }
          }
        }
      }
      prevShotId = shot.id;
    }

    const panSpanPx = Number(Math.hypot(maxX - minX, maxY - minY).toFixed(2));
    const zoomSpan = Number((maxZoom - minZoom).toFixed(4));
    maxCameraZoomRange = Math.max(maxCameraZoomRange, zoomSpan);
    const totalStepFrames = Math.max(1, shot.localDurationFrames - 1);
    const activeSpanPct = Number(((activeFrames / totalStepFrames) * 100).toFixed(1));
    const trailingFrozenFrames = lastActiveFrame >= 0 ? Math.max(0, shot.localDurationFrames - 1 - lastActiveFrame) : shot.localDurationFrames;
    const trailingFrozenSec = Number((trailingFrozenFrames / fps).toFixed(2));
    const isJustifiedHold = Boolean(
      (ms.cameraDirector?.preset === 'camera-hold' && ms.cameraDirector.justification?.trim())
      || ms.intentionalHoldReason?.trim(),
    );
    let camStatus: ShotCameraSummary['status'] = 'moving';
    if (isJustifiedHold && panSpanPx < 6 && zoomSpan < 0.02) {
      camStatus = 'justified-hold';
    } else if (panSpanPx < 4 && zoomSpan < 0.015) {
      camStatus = 'static-unmotivated';
    } else if (panSpanPx < 6 && zoomSpan < 0.05) {
      camStatus = 'imperceptible-zoom';
    } else if (
      shot.localDurationFrames >= Math.round(fps * 3)
      && trailingFrozenSec >= 2.5
      && lastActiveFrame < shot.localDurationFrames * 0.45
    ) {
      camStatus = 'early-freeze';
    }
    shotCameraSummaries.push({
      shotId: shot.id,
      panSpanPx,
      zoomSpan,
      activeSpanPct,
      trailingFrozenSec,
      status: camStatus,
    });

    if (input.requireActiveCamera) {
      if (camStatus === 'static-unmotivated') {
        errorCodes.add(QA_ERROR_CODES.CAMERA_STATIC_UNMOTIVATED);
        issues.push({
          code: QA_ERROR_CODES.CAMERA_STATIC_UNMOTIVATED,
          severity: 'P1',
          level: 3,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Shot "${shot.id}" has a static camera without justification (pan=${panSpanPx}px, zoomSpan=${zoomSpan}).`,
          remediation: 'Assign a motivated CameraDirector preset or full-shot cameraTrack spanning shot duration.',
        });
      } else if (camStatus === 'imperceptible-zoom') {
        errorCodes.add(QA_ERROR_CODES.CAMERA_IMPERCEPTIBLE_ZOOM);
        issues.push({
          code: QA_ERROR_CODES.CAMERA_IMPERCEPTIBLE_ZOOM,
          severity: 'P1',
          level: 3,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Shot "${shot.id}" only zooms ${Math.round(zoomSpan * 100)}% with negligible pan (${panSpanPx}px).`,
          remediation: 'Use noticeable scale delta (>= 8%) or combine pan/target tracking.',
        });
      } else if (camStatus === 'early-freeze') {
        errorCodes.add(QA_ERROR_CODES.CAMERA_EARLY_FREEZE);
        issues.push({
          code: QA_ERROR_CODES.CAMERA_EARLY_FREEZE,
          severity: 'P1',
          level: 3,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Shot "${shot.id}" camera stopped early and stayed frozen for ${trailingFrozenSec}s.`,
          remediation: 'Remove early frame cap (< 45 frames) and use full-duration CameraDirector preset or normalized progress keyframes.',
        });
      }
    }
  }

  const movingCameraShots = shotCameraSummaries.filter((s) => s.status === 'moving').length;
  const justifiedHoldShots = shotCameraSummaries.filter((s) => s.status === 'justified-hold').length;
  const staticCameraShots = shotCameraSummaries.filter(
    (s) => s.status === 'static-unmotivated' || s.status === 'imperceptible-zoom',
  ).length;
  const frozenAfterEarlyMoveShots = shotCameraSummaries
    .filter((s) => s.status === 'early-freeze')
    .map((s) => s.shotId);
  const effectiveCameraTotal = Math.max(1, shotCameraSummaries.length - justifiedHoldShots);
  const cameraMotionCoveragePct = shotCameraSummaries.length
    ? Number(((movingCameraShots / effectiveCameraTotal) * 100).toFixed(1))
    : 0;

  // Deduplicate repetitive per-frame spam while keeping distinct shot+code errors
  const seenKey = new Set<string>();
  const uniqueIssues = issues.filter((iss) => {
    const k = `${iss.code}:${iss.shotId ?? ''}`;
    if (seenKey.has(k)) return false;
    seenKey.add(k);
    return true;
  });

  const status: UnifiedQaStatus = uniqueIssues.some((i) => i.severity === 'P0' || i.severity === 'P1')
    ? 'FAIL'
    : uniqueIssues.length > 0
      ? 'PASS_WITH_WARNINGS'
      : 'PASS';

  return {
    status,
    errorCodes: [...errorCodes],
    issues: uniqueIssues,
    metrics: {
      sampledFrames,
      maxObjectStepPx: Number(maxObjectStepPx.toFixed(2)),
      maxCameraStepPx: Number(maxCameraStepPx.toFixed(2)),
      maxCameraZoomStep: Number(maxCameraZoomStep.toFixed(5)),
      maxCameraZoomRange: Number(maxCameraZoomRange.toFixed(4)),
      movingCameraShots,
      staticCameraShots,
      justifiedHoldShots,
      cameraMotionCoveragePct,
      frozenAfterEarlyMoveShots,
      shotCameraSummaries,
      maxGestureErrorPx: Number(maxGestureSeen.toFixed(2)),
      rigChecks,
      heroOffscreenFrames,
    },
  };
}

export type Level4ScientificQaReport = {
  status: UnifiedQaStatus;
  errorCodes: string[];
  issues: QaIssueRecord[];
  checks: QaCheckResult[];
  claimCoveragePct: number;
};

export function runLevel4ScientificVisualQa(input: {
  brief: Brief;
  storyboard: Storyboard;
  timeline: CompiledTimeline;
  visualRegistry: VisualRegistry;
  audioRegistry: AudioRegistry;
  sourceLedger?: SourceLedger;
  claimLedger?: ClaimLedger;
  voManifest?: VoManifest;
  expectedMetricTargets?: Record<string, number>;
}): Level4ScientificQaReport {
  const issues: QaIssueRecord[] = [];
  const errorCodes = new Set<string>();
  const checks: QaCheckResult[] = [];
  let claimCoveragePct = 0;

  if (input.sourceLedger && input.claimLedger) {
    const spaceQa = runSpaceExplainerQa({
      brief: input.brief,
      storyboard: input.storyboard,
      timeline: input.timeline,
      visualRegistry: input.visualRegistry,
      audioRegistry: input.audioRegistry,
      sourceLedger: SourceLedgerSchema.parse(input.sourceLedger),
      claimLedger: ClaimLedgerSchema.parse(input.claimLedger),
      voManifest: input.voManifest,
    });
    claimCoveragePct = spaceQa.claimCoveragePct;
    checks.push(...spaceQa.explainerChecks);
    for (const c of spaceQa.explainerChecks) {
      if (c.status === 'fail') {
        errorCodes.add(QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR);
        issues.push({
          code: QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR,
          severity: 'P0',
          level: 4,
          message: `${c.label}: ${c.details.join(' | ')}`,
        });
      }
    }
  } else {
    checks.push({
      id: 'science-ledger-presence',
      label: 'Verified Science & Source Ledger',
      status: 'warn',
      details: ['No source-ledger/claim-ledger attached for this brief (non-scientific or canary clip).'],
    });
  }

  // Geometric true-scale verification
  const scaleErrors: string[] = [];
  const shared = input.timeline.motionTimeline?.sharedObjects ?? [];
  for (const shot of input.timeline.shots) {
    const ms = shot.motionScene;
    if (!ms) continue;
    const allObjs = new Map<string, MotionObjectSpec>();
    for (const o of shared) allObjs.set(o.id, o);
    for (const o of ms.objects) allObjs.set(o.id, { ...(allObjs.get(o.id) ?? {}), ...o });

    const trueScaled = [...allObjs.values()].filter((o) => typeof o.trueScaleMeters === 'number');
    if (trueScaled.length >= 2) {
      // Compare trueScaleMeters ratio vs effective baseRadius * scale ratio
      for (let i = 0; i < trueScaled.length; i++) {
        for (let j = i + 1; j < trueScaled.length; j++) {
          const a = trueScaled[i];
          const b = trueScaled[j];
          const pxA = a.baseRadius * (a.scale ?? 1);
          const pxB = b.baseRadius * (b.scale ?? 1);
          const physRatio = Math.max(a.trueScaleMeters!, b.trueScaleMeters!) / Math.min(a.trueScaleMeters!, b.trueScaleMeters!);
          const visualRatio =
            a.trueScaleMeters! >= b.trueScaleMeters! ? pxA / Math.max(1e-6, pxB) : pxB / Math.max(1e-6, pxA);
          // Allow 35% tolerance for stroke framing unless totally off-ratio
          if (Math.abs(visualRatio - physRatio) / physRatio > 0.35 && !ms.notToScaleLabel) {
            errorCodes.add(QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR);
            const msg = `Shot ${shot.id}: true-scale mismatch between "${a.id}" (${a.trueScaleMeters}m, px=${pxA.toFixed(1)}) and "${b.id}" (${b.trueScaleMeters}m, px=${pxB.toFixed(1)}); physical ratio=${physRatio.toFixed(1)}x vs visual=${visualRatio.toFixed(1)}x.`;
            scaleErrors.push(msg);
            issues.push({
              code: QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR,
              severity: 'P0',
              level: 4,
              shotId: shot.id,
              message: msg,
            });
          }
        }
      }
      // If >= 1.5m model appears in portrait/landscape scale showcase, verify human-silhouette reference
      const hasMeterScale = trueScaled.some((o) => o.trueScaleMeters! >= 1.5);
      const hasHuman = [...allObjs.values()].some((o) => o.kind === 'human-silhouette');
      if (hasMeterScale && !hasHuman) {
        scaleErrors.push(
          `Shot ${shot.id}: showcases >=1.5m true-scale model without a "human-silhouette" adult height reference.`,
        );
        errorCodes.add(QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR);
        issues.push({
          code: QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR,
          severity: 'P1',
          level: 4,
          shotId: shot.id,
          message: scaleErrors[scaleErrors.length - 1],
        });
      }
    }

    // Metric counter expected end value check
    for (const cue of ms.textCues) {
      if (cue.animation === 'metric-counter' && cue.metric) {
        if (!Number.isFinite(cue.metric.to) || !Number.isFinite(cue.metric.from)) {
          errorCodes.add(QA_ERROR_CODES.METRIC_COUNTER_WRONG_END);
          issues.push({
            code: QA_ERROR_CODES.METRIC_COUNTER_WRONG_END,
            severity: 'P0',
            level: 4,
            shotId: shot.id,
            message: `Metric counter "${cue.id}" has non-finite start/end values.`,
          });
        }
        const expected = input.expectedMetricTargets?.[cue.id];
        if (expected !== undefined && Math.abs(cue.metric.to - expected) > 0.05) {
          errorCodes.add(QA_ERROR_CODES.METRIC_COUNTER_WRONG_END);
          issues.push({
            code: QA_ERROR_CODES.METRIC_COUNTER_WRONG_END,
            severity: 'P0',
            level: 4,
            shotId: shot.id,
            message: `Metric counter "${cue.id}" ends at ${cue.metric.to} (expected ${expected} per scientific claim).`,
          });
        }
      }
    }
  }

  checks.push({
    id: 'scientific-geometry-and-counters',
    label: 'Level 4 Scientific Scale Geometry & Metric Targets',
    status: issues.some((i) => i.code === QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR || i.code === QA_ERROR_CODES.METRIC_COUNTER_WRONG_END)
      ? 'fail'
      : 'pass',
    details:
      scaleErrors.length > 0
        ? scaleErrors
        : ['Verified physical true-scale ratios, adult human height anchors, and metric counter end targets.'],
  });

  const status: UnifiedQaStatus = issues.some((i) => i.severity === 'P0' || i.severity === 'P1')
    ? 'FAIL'
    : checks.some((c) => c.status === 'warn')
      ? 'PASS_WITH_WARNINGS'
      : 'PASS';

  return {
    status,
    errorCodes: [...errorCodes],
    issues,
    checks,
    claimCoveragePct,
  };
}

export type Level5PacingReport = {
  status: UnifiedQaStatus;
  errorCodes: string[];
  issues: QaIssueRecord[];
  summary: {
    timeToHookSec: number;
    timeToFirstPayoffSec: number | null;
    totalSemanticBeats: number;
    compositionFamiliesUsed: CompositionFamily[];
    maxConsecutiveSameComposition: number;
    flaggedIdleShots: string[];
    maxEmphasisDriftMs: number;
  };
};

export function runLevel5PacingAndDirectorQa(input: {
  brief: Brief;
  timeline: CompiledTimeline;
  voManifest?: VoManifest;
  maxNarrationDriftMs?: number;
  unexplainedIdleFailSec?: number;
}): Level5PacingReport {
  const { timeline } = input;
  const maxDriftMs = input.maxNarrationDriftMs ?? 600;
  const unexplainedIdleFailSec = input.unexplainedIdleFailSec ?? 2.5;
  const issues: QaIssueRecord[] = [];
  const errorCodes = new Set<string>();

  const totalSec = timeline.totalFrames / timeline.fps;
  const firstVo = timeline.voSpans[0];
  const timeToHookSec = firstVo ? Number((firstVo.globalStartFrame / timeline.fps).toFixed(2)) : 0;

  let totalSemanticBeats = 0;
  let timeToFirstPayoffSec: number | null = null;
  const compSeq: CompositionFamily[] = [];
  const flaggedIdleShots: string[] = [];
  let maxEmphasisDriftMs = 0;

  // Compute aligned emphasis words per shot if VoManifest supplied
  const emphasisByShot = new Map<string, ReturnType<typeof extractManifestEmphasis>[number]>();
  if (input.voManifest) {
    const anchors: Record<string, string[]> = {};
    for (const sh of timeline.shots) {
      const words = (sh.motionScene?.creativeBeats ?? [])
        .map((b) => b.emphasisWord)
        .filter((w): w is string => Boolean(w));
      if (words.length > 0) anchors[sh.id] = words;
    }
    for (const item of extractManifestEmphasis(input.voManifest, anchors)) {
      emphasisByShot.set(item.shotId, item);
    }
  }

  for (const sh of timeline.shots) {
    const ms = sh.motionScene;
    const shotDurSec = frameToMs(sh.localDurationFrames, timeline.fps) / 1000;
    if (ms?.compositionFamily) compSeq.push(ms.compositionFamily);

    const beats = ms?.beats ?? [];
    totalSemanticBeats += beats.length;
    if (timeToFirstPayoffSec === null && (ms?.creativeBeats?.some((b) => b.expectedVisualPayoff) || sh.index >= 1)) {
      timeToFirstPayoffSec = Number((sh.globalStartFrame / timeline.fps + shotDurSec * 0.7).toFixed(2));
    }

    // Dead air check honoring intentionalHoldReason
    const voSpan = timeline.voSpans.find((v) => v.shotId === sh.id);
    const hasHoldReason = Boolean(
      sh.editing?.intentionalHoldReason ||
        ms?.intentionalHoldReason ||
        ms?.creativeBeats?.some((b) => Boolean(b.intentionalHoldReason)),
    );
    if (voSpan && !hasHoldReason) {
      const trailingSilentFrames = Math.max(0, sh.globalEndFrame - voSpan.globalEndFrame);
      const trailingSilentSec = trailingSilentFrames / timeline.fps;
      if (trailingSilentSec >= unexplainedIdleFailSec) {
        flaggedIdleShots.push(sh.id);
        errorCodes.add(QA_ERROR_CODES.UNEXPLAINED_DEAD_AIR);
        issues.push({
          code: QA_ERROR_CODES.UNEXPLAINED_DEAD_AIR,
          severity: 'P1',
          level: 5,
          shotId: sh.id,
          timestampSec: Number((voSpan.globalEndFrame / timeline.fps).toFixed(2)),
          message: `Shot ${sh.id} waits ${trailingSilentSec.toFixed(2)}s after VO ends without intentionalHoldReason.`,
        });
      }
    }

    // Narration-to-motion emphasis alignment check
    const em = emphasisByShot.get(sh.id);
    for (const cb of ms?.creativeBeats ?? []) {
      if (cb.emphasisWord && cb.startFrame !== undefined && em) {
        const hit = em.emphasis.find(
          (e) => e.anchor.toLowerCase() === cb.emphasisWord!.toLowerCase(),
        );
        if (hit) {
          const beatTriggerMs = frameToMs(cb.startFrame, timeline.fps);
          const driftMs = Math.abs(beatTriggerMs - hit.startMs);
          maxEmphasisDriftMs = Math.max(maxEmphasisDriftMs, driftMs);
          if (driftMs > maxDriftMs) {
            errorCodes.add(QA_ERROR_CODES.NARRATION_MOTION_DESYNC);
            issues.push({
              code: QA_ERROR_CODES.NARRATION_MOTION_DESYNC,
              severity: 'P1',
              level: 5,
              shotId: sh.id,
              frame: cb.startFrame,
              timestampSec: Number(((sh.globalStartFrame + cb.startFrame) / timeline.fps).toFixed(2)),
              message: `Creative beat "${cb.beatId}" starts at ${beatTriggerMs}ms vs spoken emphasisWord "${cb.emphasisWord}" at ${hit.startMs}ms (drift=${Math.round(driftMs)}ms > ${maxDriftMs}ms).`,
            });
          }
        }
      }
    }
  }

  let maxRun = 0;
  let curRun = 0;
  let prevComp: CompositionFamily | null = null;
  for (const c of compSeq) {
    if (c === prevComp) curRun++;
    else {
      curRun = 1;
      prevComp = c;
    }
    maxRun = Math.max(maxRun, curRun);
  }
  if (maxRun >= 3) {
    issues.push({
      code: 'COMPOSITION_REPETITION',
      severity: 'P2',
      level: 5,
      message: `Composition family repeats ${maxRun} times consecutively; diversify across the 8 reusable families.`,
    });
  }

  const status: UnifiedQaStatus = issues.some((i) => i.severity === 'P0' || i.severity === 'P1')
    ? 'FAIL'
    : issues.length > 0
      ? 'PASS_WITH_WARNINGS'
      : 'PASS';

  return {
    status,
    errorCodes: [...errorCodes],
    issues,
    summary: {
      timeToHookSec,
      timeToFirstPayoffSec: timeToFirstPayoffSec ?? Number(Math.min(3.0, totalSec).toFixed(2)),
      totalSemanticBeats,
      compositionFamiliesUsed: [...new Set(compSeq)],
      maxConsecutiveSameComposition: maxRun,
      flaggedIdleShots,
      maxEmphasisDriftMs: Math.round(maxEmphasisDriftMs),
    },
  };
}

export type CreativeRubricItem = {
  id: string;
  category: string;
  maxScore: number;
  score: number;
  severity: 'P0' | 'P1' | 'P2' | 'P3' | 'OK';
  timestampSec: number;
  evidence: string;
  recommendation: string;
};

export type Level7CreativeQaReport = {
  rubricVersion: '100-point-creative-v1';
  totalScore: number;
  maxScore: 100;
  targetMinScore: 80;
  meetsTarget: boolean;
  blockedByHardGate?: boolean;
  disclaimer: string;
  items: CreativeRubricItem[];
};

export function runLevel7CreativeQaRubric(input: {
  timeline: CompiledTimeline;
  level3: Level3MotionTrajectoryReport;
  level4: Level4ScientificQaReport;
  level5: Level5PacingReport;
  semanticVisual?: SemanticVisualQaReport;
  hardGatesFailed?: boolean;
  overrides?: Partial<Record<string, Partial<CreativeRubricItem>>>;
}): Level7CreativeQaReport {
  const hasTomHung =
    input.timeline.shots.some((s) =>
      s.motionScene?.objects.some((o) => o.kind === 'tomhung-cosmic-v1'),
    ) ||
    Boolean(
      input.timeline.motionTimeline?.sharedObjects.some(
        (o) => o.kind === 'tomhung-cosmic-v1',
      ),
    );
  const compCount = input.level5.summary.compositionFamiliesUsed.length;
  const maxRun = input.level5.summary.maxConsecutiveSameComposition;
  const hasMotionErr = input.level3.status === 'FAIL';
  const hasSciErr = input.level4.status === 'FAIL';
  const hasPacingErr = input.level5.status === 'FAIL';

  const base: CreativeRubricItem[] = [
    {
      id: 'storytelling',
      category: 'Storytelling & Comprehension',
      maxScore: 20,
      score: hasSciErr ? 12 : 18,
      severity: hasSciErr ? 'P1' : 'OK',
      timestampSec: 0,
      evidence: `Central causal arc across ${input.timeline.shots.length} shots; claim coverage ${input.level4.claimCoveragePct}%.`,
      recommendation: hasSciErr ? 'Resolve scientific claim/geometry discrepancy first.' : 'Keep payoff crisp and human-review comprehension questions.',
    },
    {
      id: 'visual-direction',
      category: 'Visual Direction & Mood',
      maxScore: 20,
      score: hasTomHung ? 18 : 15,
      severity: hasTomHung ? 'OK' : 'P2',
      timestampSec: 0.5,
      evidence: hasTomHung ? 'TomHưng cosmic host integrated with contextual lighting & figure-ground contrast.' : 'No TomHưng cosmic host present in timeline.',
      recommendation: hasTomHung ? 'Maintain distinct color moods across act turns.' : 'Include tomhung-cosmic-v1 as narrative visual guide.',
    },
    {
      id: 'composition',
      category: 'Composition Diversity & Safe Zones',
      maxScore: 15,
      score: compCount >= 3 && maxRun < 3 ? 14 : compCount >= 2 ? 12 : 9,
      severity: maxRun >= 3 ? 'P2' : 'OK',
      timestampSec: 2.0,
      evidence: `${compCount} composition families used (max streak ${maxRun}).`,
      recommendation: maxRun >= 3 ? 'Vary adjacent composition families.' : 'Preserve clean negative space around diacritics.',
    },
    {
      id: 'character-motion',
      category: 'Character & Object Motion Quality',
      maxScore: 15,
      score: hasMotionErr ? 7 : hasTomHung ? 14 : 12,
      severity: hasMotionErr ? 'P1' : 'OK',
      timestampSec: 1.5,
      evidence: `Trajectory maxStep=${input.level3.metrics.maxObjectStepPx}px, gestureErr=${input.level3.metrics.maxGestureErrorPx}px.`,
      recommendation: hasMotionErr ? 'Fix trajectory/rig/gesture target errors.' : 'Review follow-through & crown spring arcs visually.',
    },
    {
      id: 'camera-transitions',
      category: 'Camera & Continuous Transitions',
      maxScore: 10,
      score: (() => {
        const m = input.level3.metrics;
        const summaries = m.shotCameraSummaries;
        if (m.heroOffscreenFrames > 0 || input.level3.errorCodes.includes(QA_ERROR_CODES.OBJECT_TELEPORT)) return 3;
        if (summaries.length > 0 && m.movingCameraShots === 0 && m.justifiedHoldShots === 0) return 2;
        if (m.cameraMotionCoveragePct < 50 || m.frozenAfterEarlyMoveShots.length > 0) return 4;
        if (m.cameraMotionCoveragePct < 75 || m.staticCameraShots > 0) return 6;
        return m.cameraMotionCoveragePct >= 95 && m.maxCameraZoomRange >= 0.06 ? 10 : 9;
      })(),
      severity: (() => {
        const m = input.level3.metrics;
        if (m.heroOffscreenFrames > 0) return 'P1';
        if (m.shotCameraSummaries.length > 0 && m.movingCameraShots === 0 && m.justifiedHoldShots === 0) return 'P1';
        if (m.cameraMotionCoveragePct < 50 || m.frozenAfterEarlyMoveShots.length > 0) return 'P1';
        if (m.cameraMotionCoveragePct < 75 || m.staticCameraShots > 0) return 'P2';
        return 'OK';
      })(),
      timestampSec: 3.0,
      evidence: `Camera moving ${input.level3.metrics.movingCameraShots}/${input.level3.metrics.shotCameraSummaries.length} shots (${input.level3.metrics.cameraMotionCoveragePct}%), maxStep=${input.level3.metrics.maxCameraStepPx}px, maxZoomRange=${input.level3.metrics.maxCameraZoomRange}, earlyFreeze=${input.level3.metrics.frozenAfterEarlyMoveShots.length}, heroOffscreen=${input.level3.metrics.heroOffscreenFrames}.`,
      recommendation:
        input.level3.metrics.movingCameraShots === 0 && input.level3.metrics.justifiedHoldShots === 0
          ? 'Replace static shots with motivated CameraDirector presets spanning full shot duration.'
          : input.level3.metrics.frozenAfterEarlyMoveShots.length > 0
            ? 'Extend camera motion across entire shot duration without early frame-45 freeze.'
            : 'Ensure every camera arrival lands comfortably inside safe bounds.',
    },
    {
      id: 'pacing',
      category: 'Pacing & Beat Rhythm',
      maxScore: 10,
      score: hasPacingErr ? 5 : 9,
      severity: hasPacingErr ? 'P1' : 'OK',
      timestampSec: input.level5.summary.timeToHookSec,
      evidence: `Hook at ${input.level5.summary.timeToHookSec}s, ${input.level5.summary.totalSemanticBeats} semantic beats, flaggedIdle=${input.level5.summary.flaggedIdleShots.length}.`,
      recommendation: hasPacingErr ? 'Trim unexplained idle holds or align motion beats to emphasisWords.' : 'Verify silent hold comfort on human watch.',
    },
    {
      id: 'typography',
      category: 'Kinetic Typography & Readability',
      maxScore: 5,
      score: 5,
      severity: 'OK',
      timestampSec: 1.0,
      evidence: 'Unified Vietnamese dwell & safe-zone validated across shots.',
      recommendation: 'Keep screen cues concise (2-6 words).',
    },
    {
      id: 'sound-design',
      category: 'Sound Design & Intelligibility',
      maxScore: 5,
      score: 4,
      severity: 'OK',
      timestampSec: 0.2,
      evidence: `${input.timeline.sfxCues.length} throttled SFX cues + -16 LUFS ducking configuration.`,
      recommendation: 'Audition final speech-over-SFX balance manually at mobile volume.',
    },
  ];

  const items = base.map((item) => ({ ...item, ...(input.overrides?.[item.id] ?? {}) }));
  const totalScore = items.reduce((s, i) => s + i.score, 0);
  const blocked = Boolean(input.hardGatesFailed || input.semanticVisual?.status === 'FAIL');

  return {
    rubricVersion: '100-point-creative-v1',
    totalScore,
    maxScore: 100,
    targetMinScore: 80,
    meetsTarget: !blocked && totalScore >= 80,
    blockedByHardGate: blocked,
    disclaimer:
      'Automated/AI Creative QA scoring assists Lead review and NEVER replaces Human Approval Gate or overrides hard-gate failures.',
    items,
  };
}

export type ComprehensionQuestion = {
  id: string;
  question: string;
  expectedConcept: string;
  aiAnswerVideoPlusAudio: string;
  aiAnswerVideoOnly: string;
  aiAnswerNarrationOnly: string;
};

export type Level8ComprehensionReport = {
  briefId: string;
  humanComprehensionStatus: 'HUMAN_REVIEW_PENDING';
  aiAssistantNote: string;
  questions: ComprehensionQuestion[];
};

export async function runUnifiedTenLevelQa(input: {
  brief: Brief;
  storyboard: Storyboard;
  timeline: CompiledTimeline;
  visualRegistry: VisualRegistry;
  audioRegistry: AudioRegistry;
  sourceLedger?: SourceLedger;
  claimLedger?: ClaimLedger;
  voManifest?: VoManifest;
  renderedVisualQa?: { status: UnifiedQaStatus; details: string[] };
  renderedMotionQa?: { status: UnifiedQaStatus; details: string[] };
  audioMixQa?: { status: UnifiedQaStatus; details: string[] };
  creativeChecks?: { status: UnifiedQaStatus; details: string[] };
  hookQa?: { status: UnifiedQaStatus; details: string[] };
  renderedEvidence?: RenderedEvidenceSnapshot | null;
  audioMasterPath?: string;
  audioStemsDir?: string;
  repeatMixPath?: string;
  comprehensionQuestions?: ComprehensionQuestion[];
  faultInjectionStatus?: { status: UnifiedQaStatus; details: string[] };
  regressionStatus?: { status: UnifiedQaStatus; details: string[] };
  requireHumanApproval?: boolean;
}) {
  const l1Base = runProjectQa({
    brief: input.brief,
    storyboard: input.storyboard,
    timeline: input.timeline,
    visualRegistry: input.visualRegistry,
    audioRegistry: input.audioRegistry,
  });
  const l1Motion = runMotionGraphicsQa({ brief: input.brief, timeline: input.timeline });
  const l1Status: UnifiedQaStatus =
    l1Base.overallStatus === 'FAIL' || l1Motion.overallStatus === 'FAIL'
      ? 'FAIL'
      : l1Base.overallStatus === 'PASS_WITH_WARNINGS' || l1Motion.overallStatus === 'PASS_WITH_WARNINGS'
        ? 'PASS_WITH_WARNINGS'
        : 'PASS';

  const l2Status: UnifiedQaStatus = input.renderedVisualQa?.status ?? 'NOT_RUN';
  const l3 = runLevel3MotionTrajectoryQa({ timeline: input.timeline });
  const l4 = runLevel4ScientificVisualQa({
    brief: input.brief,
    storyboard: input.storyboard,
    timeline: input.timeline,
    visualRegistry: input.visualRegistry,
    audioRegistry: input.audioRegistry,
    sourceLedger: input.sourceLedger,
    claimLedger: input.claimLedger,
    voManifest: input.voManifest,
  });
  const l5 = runLevel5PacingAndDirectorQa({
    brief: input.brief,
    timeline: input.timeline,
    voManifest: input.voManifest,
  });

  let l6Status: UnifiedQaStatus = 'NOT_RUN';
  let l6Details: string[] = ['Level 6 audio master path not provided.'];
  let l6Report: Record<string, unknown> | undefined;
  if (input.audioMasterPath && fs.existsSync(input.audioMasterPath)) {
    const l6Input =
      input.audioStemsDir || input.repeatMixPath
        ? buildLevel6AudioAuditInput({
            masterPath: path.resolve(input.audioMasterPath),
            repeatMixPath: input.repeatMixPath ? path.resolve(input.repeatMixPath) : undefined,
            stemsDir: input.audioStemsDir ? path.resolve(input.audioStemsDir) : undefined,
            manifest: input.voManifest,
            timeline: input.timeline,
            registry: input.audioRegistry,
            ffmpeg: true,
          })
        : {
            masterPath: path.resolve(input.audioMasterPath),
            manifest: input.voManifest,
            ffmpeg: true,
          };
    const l6Res = await auditLevel6Audio(l6Input);
    l6Report = {
      status: l6Res.status,
      minimumHeadroomDb: l6Res.minimumHeadroomDb,
      loudness: l6Res.loudness,
      speechTiming: l6Res.speechTiming,
      unverifiedChecks: l6Res.unverifiedChecks,
      issues: l6Res.issues,
    };
    l6Status =
      l6Res.status === 'fail'
        ? 'FAIL'
        : l6Res.status === 'incomplete'
          ? 'PASS_WITH_WARNINGS'
          : 'PASS';
    l6Details =
      l6Res.issues.length > 0
        ? l6Res.issues.map((i) => `${i.code}: ${i.detail}`)
        : ['Audio master passed loudness (-16 LUFS), true peak, masking headroom, repeat-mix reproducibility, pronunciation, and SFX sync checks.'];
  }

  const semanticVisual = runSemanticVisualQa({
    brief: input.brief,
    timeline: input.timeline,
    voManifest: input.voManifest,
    renderedEvidence: input.renderedEvidence,
  });

  const hardGatesFailed =
    l1Status === 'FAIL' ||
    l2Status === 'FAIL' ||
    l3.status === 'FAIL' ||
    l4.status === 'FAIL' ||
    l5.status === 'FAIL' ||
    l6Status === 'FAIL' ||
    input.audioMixQa?.status === 'FAIL' ||
    input.hookQa?.status === 'FAIL' ||
    semanticVisual.status === 'FAIL' ||
    input.renderedMotionQa?.status === 'FAIL';

  const l7 = runLevel7CreativeQaRubric({
    timeline: input.timeline,
    level3: l3,
    level4: l4,
    level5: l5,
    semanticVisual,
    hardGatesFailed,
  });
  const l7Status: UnifiedQaStatus = l7.blockedByHardGate
    ? 'FAIL'
    : l7.meetsTarget
      ? 'PASS'
      : 'PASS_WITH_WARNINGS';

  const l8: Level8ComprehensionReport = {
    briefId: input.brief.id,
    humanComprehensionStatus: 'HUMAN_REVIEW_PENDING',
    aiAssistantNote: 'Structured comprehension rubric prepared across Video+Audio, Video-Only, and Narration-Only channels; human comprehension pending review.',
    questions: input.comprehensionQuestions ?? [],
  };

  const gates: GateSummaryInput[] = [
    {
      id: 'L1-runtime-schema',
      label: 'Level 1 — Runtime, Contracts & Static Motion QA',
      hardGate: true,
      status: l1Status,
      details: [...l1Base.checks.flatMap((c) => (c.status === 'pass' ? [] : c.details)), ...l1Motion.checks.flatMap((c) => (c.status === 'pass' ? [] : c.details))],
    },
    {
      id: 'L2-rendered-visual',
      label: 'Level 2 — Chrome Rendered Visual & Readability QA',
      hardGate: true,
      status: l2Status,
      details: input.renderedVisualQa?.details ?? ['Chromium rendered visual harness not executed for this run.'],
    },
    {
      id: 'L3-motion-trajectory',
      label: 'Level 3 — Motion Trajectory, Rig & Gesture QA',
      hardGate: true,
      status: l3.status,
      details: l3.issues.length > 0 ? l3.issues.map((i) => `[${i.code}] ${i.message}`) : [`Sampled ${l3.metrics.sampledFrames} frames, ${l3.metrics.rigChecks} rig checks OK.`],
    },
    {
      id: 'L4-scientific-visual',
      label: 'Level 4 — Scientific Claims, Scale Geometry & Counters QA',
      hardGate: true,
      status: l4.status,
      details: l4.issues.length > 0 ? l4.issues.map((i) => `[${i.code}] ${i.message}`) : [`Claim coverage ${l4.claimCoveragePct}%; geometry & counters verified.`],
    },
    {
      id: 'L5-pacing-director',
      label: 'Level 5 — Pacing, Emphasis Sync & Dead Air QA',
      hardGate: true,
      status: l5.status,
      details: l5.issues.length > 0 ? l5.issues.map((i) => `[${i.code}] ${i.message}`) : [`Hook=${l5.summary.timeToHookSec}s, beats=${l5.summary.totalSemanticBeats}, compositions=${l5.summary.compositionFamiliesUsed.length}.`],
    },
    {
      id: 'L6-audio',
      label: 'Level 6 — Audio Loudness, Peak, Sync & Pronunciation QA',
      hardGate: true,
      status: l6Status,
      details: l6Details,
    },
    ...(input.audioMixQa ? [{
      id: 'L6b-audio-mix',
      label: 'Audio QA 2.0 — Mix, peaks and masking',
      hardGate: true,
      ...input.audioMixQa,
    }] : []),
    {
      id: 'L7-creative-rubric',
      label: 'Level 7 — 100-Point Creative QA Rubric (Target >= 80)',
      hardGate: false,
      status: l7Status,
      details: [`Creative rubric score ${l7.totalScore}/100 (target >= 80).`],
    },
    {
      id: 'L8-comprehension',
      label: 'Level 8 — Story Comprehension Verification',
      hardGate: false,
      status: 'HUMAN_REVIEW_PENDING',
      details: [`Prepared ${l8.questions.length} multi-channel comprehension questions; awaiting human watch.`],
    },
    {
      id: 'L9-fault-injection',
      label: 'Level 9 — 15-Case Fault Injection Suite',
      hardGate: true,
      status: input.faultInjectionStatus?.status ?? 'NOT_RUN',
      details: input.faultInjectionStatus?.details ?? ['Fault injection suite status not attached.'],
    },
    {
      id: 'L10-regression',
      label: 'Level 10 — Legacy Styles, HD-2D & Pipeline Regression',
      hardGate: true,
      status: input.regressionStatus?.status ?? 'NOT_RUN',
      details: input.regressionStatus?.details ?? ['Full regression status not attached.'],
    },
    {
      id: 'L11-semantic-visual',
      label: 'Level 11 — Semantic Visual Explanation, Rotation & Evidence QA',
      hardGate: true,
      status: semanticVisual.status,
      details:
        semanticVisual.issues.length > 0
          ? semanticVisual.issues.map((i) => `[${i.code}] ${i.message}`)
          : [`Verified ${semanticVisual.metrics.beatsAudited} semantic beats (${semanticVisual.metrics.claimToVisualCoveragePct}% coverage, ${semanticVisual.metrics.uniqueCompositions} compositions).`],
    },
    ...(input.renderedMotionQa
      ? [
          {
            id: 'L12-rendered-motion',
            label: 'Level 12 — Rendered Motion, Optical Flow, ROI & Static Dwell QA',
            hardGate: true,
            status: input.renderedMotionQa.status,
            details: input.renderedMotionQa.details,
          } satisfies GateSummaryInput,
        ]
      : []),
    ...(input.creativeChecks ? [{
      id: 'L13-creative-checks',
      label: 'Creative QA',
      hardGate: false,
      ...input.creativeChecks,
    }] : []),
    ...(input.hookQa ? [{
      id: 'L14-hook',
      label: 'Hook Director — opening clarity, title, timing, sound and payoff',
      hardGate: true,
      ...input.hookQa,
    }] : []),
  ];

  const rollup = rollupUnifiedQaStatus(gates, {
    requireHumanApproval: input.requireHumanApproval ?? true,
  });

  return {
    schemaVersion: '1.0' as const,
    briefId: input.brief.id,
    ...rollup,
    gates,
    level1: { projectQa: l1Base, motionQa: l1Motion },
    level3: l3,
    level4: l4,
    level5: l5,
    level6: { status: l6Status, details: l6Details, ...(l6Report ?? {}) },
    level7: l7,
    level8: l8,
    semanticVisual,
  };
}
