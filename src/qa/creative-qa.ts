import type { Brief } from '../../contracts/brief.schema.ts';
import type { VoManifest } from '../../contracts/audio.schema.ts';
import type { MotionObjectSpec, MotionSceneSpec } from '../../contracts/motion.schema.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';

export interface CreativeComprehensionQuestion {
  id: string;
  question: string;
  expectedAnswer?: string;
  expectedConcept?: string;
  evidenceShotId?: string;
}

export type CreativeQaStatus = 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';

export interface CreativeQaIssue {
  id: string;
  axis: 'composition' | 'semantic-visual' | 'storytelling' | 'creative-regression';
  severity: 'error' | 'warn';
  shotId?: string;
  message: string;
}

export interface CreativeQaReport {
  schemaVersion: '1.0';
  briefId: string;
  status: CreativeQaStatus;
  creativeRegressionDetected: boolean;
  composition: {
    uniqueCompositionFamilies: number;
    consecutiveRepeatPairs: number;
    maxHeroWidthOccupancy: number;
    minHeroWidthOccupancy: number;
    viewportClipRisks: string[];
    darkSpaceContrastReady: boolean;
  };
  semanticVisual: {
    barChartChecks: number;
    constantCounterWarnings: number;
    opticalInsetOrderWarnings: number;
  };
  storytelling: {
    hasHookBeat: boolean;
    hasPayoffBeat: boolean;
    deadAirShots: string[];
    tomHungShotRatio: number;
    passiveWatermarkShots: string[];
  };
  creativeRegression: {
    baselineId: 'phase12b-hybrid-c';
    infographicRegressionRisk: boolean;
    reasons: string[];
  };
  comprehension: {
    method: 'simulated-non-human';
    humanTested: false;
    disclaimer: string;
    totalQuestions: number;
    visualOnlyPassCount: number;
    audioVisualPassCount: number;
    items: Array<{
      id: string;
      evidenceShotId?: string;
      visualOnlyPass: boolean;
      audioVisualPass: boolean;
    }>;
  };
  issues: CreativeQaIssue[];
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.5;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function shotRoleFromFamily(scene: MotionSceneSpec | undefined, idx: number, total: number): 'establishing' | 'macro' | 'diagram' | 'character-led' {
  const fam = scene?.compositionFamily;
  if (fam === 'macro-insert') return 'macro';
  if (fam === 'scientific-cutaway' || fam === 'fullscreen-science-viz' || fam === 'split-screen-comparison' || fam === 'top-down-diagram') {
    return 'diagram';
  }
  if (idx === 0 || idx === total - 1 || fam === 'character-led-opening' || fam === 'character-reaction-closeup') {
    return 'character-led';
  }
  return 'establishing';
}

function approxObjectClipRisk(obj: MotionObjectSpec, scene: MotionSceneSpec, width: number, height: number): boolean {
  if (obj.kind === 'tomhung-cosmic-v1' || obj.safeViewportMarginPx !== undefined) return false;
  if (!['clock-dial', 'optical-inset', 'water-tank', 'diagram-graph', 'scale-ruler'].includes(obj.kind)) return false;
  const cam = scene.cameraDirector;
  const zoom = Math.max(cam?.fromZoom ?? 1, cam?.toZoom ?? 1);
  const panX = Math.abs(cam?.panX ?? 0);
  const panY = Math.abs(cam?.panY ?? 0);
  const effectiveR = obj.baseRadius * zoom * 0.72;
  const x = obj.position.x;
  const y = obj.position.y;
  const safeBottom = height * 0.80;
  return x - effectiveR - panX * 0.35 < 24 || x + effectiveR + panX * 0.35 > width - 24 || y - effectiveR - panY * 0.35 < 24 || y + effectiveR > safeBottom;
}

const CONSTANT_QUANTITY_PATTERNS = /mật\s*độ|khối\s*lượng|tuổi\s*vũ\s*trụ|chu\s*kỳ|bán\s*kính|g\/cm|tỷ\s*năm/i;
const TIME_DURATION_PATTERNS = /8:20|08:20|phút|giây|tỷ\s*lệ|\%|xem|nhìn\s*thấy/i;

export function runCreativeQa(input: {
  brief: Brief;
  timeline: CompiledTimeline;
  voManifest?: VoManifest;
  comprehensionQuestions?: CreativeComprehensionQuestion[];
}): CreativeQaReport {
  const issues: CreativeQaIssue[] = [];
  const shots = input.brief.shots;
  const width = input.timeline.width || 1080;
  const height = input.timeline.height || 1920;
  const families = new Set<string>();
  let consecutiveRepeatPairs = 0;
  const occupancies: number[] = [];
  const viewportClipRisks: string[] = [];
  let darkSpaceContrastReady = false;
  let barChartChecks = 0;
  let constantCounterWarnings = 0;
  let opticalInsetOrderWarnings = 0;
  const deadAirShots: string[] = [];
  let tomHungShots = 0;
  const passiveWatermarkShots: string[] = [];
  let maxZoomSpanRatio = 1;
  let hasHybridCVisualTokens = false;

  const uttByShot = new Map((input.voManifest?.utterances ?? []).map((u) => [u.shotId, u]));
  const shotById = new Map(shots.map((s) => [s.id, s]));

  for (let i = 0; i < shots.length; i += 1) {
    const sh = shots[i];
    const ms = sh.motionScene;
    const cs = sh.cosmicScene;
    const fam = ms?.compositionFamily ?? cs?.template ?? 'default';
    families.add(fam);
    if (i > 0) {
      const prev = shots[i - 1];
      const prevFam = prev.motionScene?.compositionFamily ?? prev.cosmicScene?.template ?? 'default';
      if (fam === prevFam && fam !== 'default') consecutiveRepeatPairs += 1;
    }

    if (ms) {
      const theme = ms.theme;
      if (theme && ((theme.edgeShadeOpacity ?? 0) >= 0.5 || (hexLuminance(theme.backgroundTop) < 0.04 && (theme.nebulaOpacity ?? 1) <= 0.45))) {
        darkSpaceContrastReady = true;
      }
      const zoomFrom = ms.cameraDirector?.fromZoom ?? 1;
      const zoomTo = ms.cameraDirector?.toZoom ?? 1;
      maxZoomSpanRatio = Math.max(maxZoomSpanRatio, Math.max(zoomFrom, zoomTo) / Math.max(1e-9, Math.min(zoomFrom, zoomTo)));

      const objs = ms.objects ?? [];
      const heroObjs = objs.filter((o) => o.isHero && o.kind !== 'tomhung-cosmic-v1');
      const role = shotRoleFromFamily(ms, i, shots.length);
      if (heroObjs.length > 0) {
        const maxHeroR = Math.max(...heroObjs.map((o) => o.baseRadius * (o.scale ?? 1)));
        const occ = Number(((maxHeroR * 2) / width).toFixed(3));
        occupancies.push(occ);
        if ((role === 'establishing' || role === 'macro') && occ < 0.14 && !ms.recipeId?.includes('scale')) {
          issues.push({
            id: `comp-small-hero-${sh.id}`,
            axis: 'composition',
            severity: 'warn',
            shotId: sh.id,
            message: `Shot ${sh.id} (${role}) has small hero screen occupancy ${(occ * 100).toFixed(1)}%. Consider larger framing or close-up.`,
          });
        }
      }

      for (let oi = 0; oi < objs.length; oi += 1) {
        const obj = objs[oi];
        if (obj.variant === 'horizon-sphere' || obj.metadata?.beamStyle === 'ray') {
          hasHybridCVisualTokens = true;
        }
        if (approxObjectClipRisk(obj, ms, width, height)) {
          const msg = `${sh.id}:${obj.id}(${obj.kind})`;
          viewportClipRisks.push(msg);
          issues.push({
            id: `comp-clip-${sh.id}-${obj.id}`,
            axis: 'composition',
            severity: 'warn',
            shotId: sh.id,
            message: `Object ${obj.id} (${obj.kind}) risks clipping viewport edge under camera zoom without safeViewportMarginPx.`,
          });
        }

        if (obj.kind === 'diagram-graph' && obj.metadata?.bars?.length) {
          barChartChecks += 1;
          const diagKind = obj.metadata.diagramKind;
          if (diagKind && diagKind !== 'bar-chart') {
            issues.push({
              id: `sem-chart-mismatch-${sh.id}`,
              axis: 'semantic-visual',
              severity: 'error',
              shotId: sh.id,
              message: `Object ${obj.id} passes metadata.bars but sets diagramKind="${diagKind}" instead of "bar-chart".`,
            });
          }
          if (!obj.metadata.chartUnit && !ms.textCues?.some((c) => Boolean(c.unitText))) {
            issues.push({
              id: `sem-chart-unit-${sh.id}`,
              axis: 'semantic-visual',
              severity: 'warn',
              shotId: sh.id,
              message: `Bar chart ${obj.id} omits metadata.chartUnit and cue unitText.`,
            });
          }
        }

        if (obj.kind === 'optical-inset') {
          const overlappingEarlierTarget = objs.slice(0, oi).some((prevObj) => {
            if (prevObj.kind === 'tomhung-cosmic-v1' || prevObj.kind === 'optical-inset') return false;
            return Math.hypot(prevObj.position.x - obj.position.x, prevObj.position.y - obj.position.y) < obj.baseRadius * 0.65;
          });
          if (overlappingEarlierTarget) {
            opticalInsetOrderWarnings += 1;
            issues.push({
              id: `sem-inset-zorder-${sh.id}`,
              axis: 'semantic-visual',
              severity: 'warn',
              shotId: sh.id,
              message: `optical-inset "${obj.id}" is ordered AFTER an overlapping target in objects[] and may occlude it.`,
            });
          }
        }
      }

      for (const cue of ms.textCues ?? []) {
        if (cue.metric && Math.abs(cue.metric.to - cue.metric.from) > Math.max(0.01, Math.abs(cue.metric.to) * 0.05)) {
          const labelCtx = `${cue.eyebrow ?? ''} ${cue.unitText ?? ''} ${sh.narrativePurpose ?? ''}`;
          if (CONSTANT_QUANTITY_PATTERNS.test(labelCtx) && !TIME_DURATION_PATTERNS.test(labelCtx) && cue.layoutPreset === 'rolling-counter') {
            constantCounterWarnings += 1;
            issues.push({
              id: `sem-fake-counter-${sh.id}-${cue.id}`,
              axis: 'semantic-visual',
              severity: 'warn',
              shotId: sh.id,
              message: `Cue "${cue.id}" rolls static constant (${cue.metric.from} -> ${cue.metric.to}); avoid implying the physical value varies over time.`,
            });
          }
        }
      }

      const host = objs.find((o) => o.kind === 'tomhung-cosmic-v1');
      if (host) {
        tomHungShots += 1;
        const states = host.tomhungStates ?? [];
        const active = states.some(
          (st) =>
            !['idle-float', 'idle-breathe'].includes(st.motion ?? 'idle-float') ||
            Boolean(st.gestureTargetObjectId) ||
            Boolean(st.lookAtObjectId) ||
            Boolean(st.handAttachment),
        );
        if (!active) {
          passiveWatermarkShots.push(sh.id);
          issues.push({
            id: `story-watermark-${sh.id}`,
            axis: 'storytelling',
            severity: 'warn',
            shotId: sh.id,
            message: `TomHưng in ${sh.id} uses only idle motion without gestureTargetObjectId/lookAtObjectId.`,
          });
        }
      }
    }

    const utt = uttByShot.get(sh.id);
    if (utt) {
      const tShot = input.timeline.shots.find((ts) => ts.id === sh.id);
      const shotDurMs = tShot ? (tShot.localDurationFrames / input.timeline.fps) * 1000 : utt.durationMs;
      const lastWordEnd = utt.captions?.length ? Math.max(...utt.captions.map((c) => c.endMs)) : utt.durationMs;
      const tailMs = shotDurMs - (sh.padStartFrames ? (sh.padStartFrames / input.timeline.fps) * 1000 : 0) - lastWordEnd;
      const hasIntentionalHold = Boolean(sh.motionScene?.cameraDirector?.justification) || Boolean(sh.motionScene?.cameraTrack?.some((k) => Boolean(k.intentionalHoldReason)));
      if (tailMs > 750 && !hasIntentionalHold) {
        deadAirShots.push(sh.id);
        issues.push({
          id: `story-dead-air-${sh.id}`,
          axis: 'storytelling',
          severity: 'warn',
          shotId: sh.id,
          message: `Shot ${sh.id} trails VO by ${Math.round(tailMs)}ms without intentionalHoldReason.`,
        });
      }
    }
  }

  if (consecutiveRepeatPairs >= 3) {
    issues.push({
      id: 'comp-repeated-layout',
      axis: 'composition',
      severity: 'warn',
      message: `High consecutive repeated composition count (${consecutiveRepeatPairs} pairs) risks slideshow feel.`,
    });
  }

  const maxHeroWidthOccupancy = occupancies.length > 0 ? Math.max(...occupancies) : 0;
  const minHeroWidthOccupancy = occupancies.length > 0 ? Math.min(...occupancies) : 0;
  const tomHungShotRatio = Number((tomHungShots / Math.max(1, shots.length)).toFixed(2));

  const regressionReasons: string[] = [];
  if (!darkSpaceContrastReady) regressionReasons.push('Missing dark-space edgeShadeOpacity / low-nebula contrast profile');
  if (maxHeroWidthOccupancy < 0.45 && shots.length >= 3) regressionReasons.push(`Max hero width occupancy (${(maxHeroWidthOccupancy * 100).toFixed(0)}%) stays below cinematic macro threshold (45%)`);
  if (families.size < Math.min(2, shots.length)) regressionReasons.push('Fewer than 2 distinct composition families across multi-shot sequence');
  const infographicRegressionRisk = regressionReasons.length >= 2 && !hasHybridCVisualTokens && maxZoomSpanRatio < 1.25;
  if (infographicRegressionRisk) {
    issues.push({
      id: 'creative-regression-vs-hybrid-c',
      axis: 'creative-regression',
      severity: 'warn',
      message: `Creative regression warning vs Phase 12B Hybrid C baseline: ${regressionReasons.join('; ')}`,
    });
  }

  // Simulated comprehension evaluation (explicitly non-human)
  const questions = input.comprehensionQuestions ?? [];
  const compItems = questions.map((q) => {
    const sh = q.evidenceShotId ? shotById.get(q.evidenceShotId) : undefined;
    const ms = sh?.motionScene;
    const visualTokens = [
      ...(ms?.objects ?? []).flatMap((o) => [o.kind, o.label ?? '', o.metadata?.conceptualLabel ?? '', ...(o.metadata?.bars ?? []).map((b) => b.display ?? b.label)]),
      ...(ms?.textCues ?? []).flatMap((c) => [c.text, c.eyebrow ?? '', c.unitText ?? '']),
    ]
      .join(' ')
      .trim();
    const answerText = q.expectedAnswer ?? q.expectedConcept ?? '';
    const audioTokens = `${sh?.dialogueText ?? ''} ${visualTokens}`.trim();
    const expectedWords = answerText
      .toLowerCase()
      .split(/[\s,.;:!?()—–-]+/)
      .filter((w: string) => w.length >= 3);
    const hasVisualMatch = Boolean(ms && ((ms.objects?.length ?? 0) > 0 && (visualTokens.length > 10 || expectedWords.some((w: string) => visualTokens.toLowerCase().includes(w)))));
    const hasAudioMatch = expectedWords.length === 0 || expectedWords.filter((w: string) => audioTokens.toLowerCase().includes(w)).length >= 1;
    return {
      id: q.id,
      evidenceShotId: q.evidenceShotId,
      visualOnlyPass: hasVisualMatch,
      audioVisualPass: hasVisualMatch && hasAudioMatch,
    };
  });

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarn = issues.some((i) => i.severity === 'warn');

  return {
    schemaVersion: '1.0',
    briefId: input.brief.id,
    status: hasError ? 'FAIL' : hasWarn ? 'PASS_WITH_WARNINGS' : 'PASS',
    creativeRegressionDetected: infographicRegressionRisk,
    composition: {
      uniqueCompositionFamilies: families.size,
      consecutiveRepeatPairs,
      maxHeroWidthOccupancy,
      minHeroWidthOccupancy,
      viewportClipRisks,
      darkSpaceContrastReady,
    },
    semanticVisual: {
      barChartChecks,
      constantCounterWarnings,
      opticalInsetOrderWarnings,
    },
    storytelling: {
      hasHookBeat: shots.length > 0 && Boolean(shots[0].narrativePurpose),
      hasPayoffBeat: shots.length > 0 && Boolean(shots[shots.length - 1].narrativePurpose),
      deadAirShots,
      tomHungShotRatio,
      passiveWatermarkShots,
    },
    creativeRegression: {
      baselineId: 'phase12b-hybrid-c',
      infographicRegressionRisk,
      reasons: regressionReasons,
    },
    comprehension: {
      method: 'simulated-non-human',
      humanTested: false,
      disclaimer: 'Simulated structural check over brief/visual primitives and narration only; never substitute for real human viewer testing.',
      totalQuestions: compItems.length,
      visualOnlyPassCount: compItems.filter((c) => c.visualOnlyPass).length,
      audioVisualPassCount: compItems.filter((c) => c.audioVisualPass).length,
      items: compItems,
    },
    issues,
  };
}
