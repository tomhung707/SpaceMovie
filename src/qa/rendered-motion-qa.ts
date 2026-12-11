import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { MotionObjectSpec } from '../../contracts/motion.schema.ts';
import type { CompiledShot, CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { worldToScreen } from '../visual/motion-engine/camera.ts';
import { motionSafeArea } from '../visual/motion-engine/compositions.ts';
import { getMotionPreset } from '../visual/motion-engine/motion-library.ts';
import { evaluateMotionScene } from '../visual/motion-engine/scene-graph.ts';
import { runLevel3MotionTrajectoryQa } from './advanced-qa.ts';
import { QA_ERROR_CODES, type QaIssueRecord, type UnifiedQaStatus } from './unified-qa.ts';

export type NormalizedBox = { x0: number; y0: number; x1: number; y1: number };

export type MotionAnalysisFrameEntry = {
  globalFrame: number;
  shotId: string;
  localFrame: number;
  camera: { x: number; y: number; zoom: number; rotationDeg: number };
  mainSubjectBoxes: NormalizedBox[];
  tomHungBoxes: NormalizedBox[];
  textBoxes: NormalizedBox[];
};

export type MotionAnalysisManifest = {
  schemaVersion: '1.0';
  briefId: string;
  width: number;
  height: number;
  fps: number;
  sampleFps: number;
  shots: Array<{
    shotId: string;
    startFrame: number;
    endFrame: number;
    justifiedHold: boolean;
  }>;
  loopChecks: Array<{
    id: string;
    periodSec: number;
    startSec: number;
    endSec: number;
  }>;
  frames: MotionAnalysisFrameEntry[];
};

export type PythonVideoMotionReport = {
  schemaVersion: '1.0';
  videoPath: string;
  sampleFps: number;
  analysisResolution: { width: number; height: number };
  totalSampledFrames: number;
  durationSec: number;
  maxUnintendedStaticDwellSec: number;
  shots: Array<{
    shotId: string;
    justifiedHold: boolean;
    sampledPairs: number;
    globalMeanDiff: number;
    globalMeanFlowPx: number;
    mainSubjectMeanDiff: number | null;
    mainSubjectMeanFlowPx: number | null;
    mainSubjectActivePct: number | null;
    tomHungMeanDiff: number | null;
    tomHungMeanFlowPx: number | null;
    backgroundMeanDiff: number | null;
    backgroundMeanFlowPx: number | null;
    maxStaticDwellSec: number;
    textJitterEvents: number;
  }>;
  loopContinuity: Array<{
    id: string;
    periodSec: number;
    meanSeamDelta: number;
    meanIntraDelta: number;
    seamJumpRatio: number;
  }>;
};

export type RenderedMotionQaReport = {
  schemaVersion: '1.0';
  briefId: string;
  status: UnifiedQaStatus;
  errorCodes: string[];
  issues: QaIssueRecord[];
  metrics: {
    totalShots: number;
    movingCameraShots: number;
    cameraMotionCoveragePct: number;
    maxCameraStepPx: number;
    maxCameraZoomRange: number;
    maxCameraJitterScore: number;
    maxUnintendedStaticDwellSec: number;
    staticSubjectViolations: number;
    pixelAnalysisExecuted: boolean;
    videoDurationSec: number | null;
    meanSubjectFlowPx: number | null;
    meanBackgroundFlowPx: number | null;
    loopSeamMaxJumpRatio: number | null;
  };
  pixelAnalysis?: PythonVideoMotionReport;
};

const BG_PARTICLE_KINDS = new Set(['particle-field', 'nebula-flow']);
const COSMIC_MAIN_SUBJECT_KINDS = new Set([
  'earth',
  'sun',
  'saturn',
  'venus',
  'mercury',
  'black-hole',
  'moon',
  'galaxy',
  'comet',
  'asteroid',
  'ocean-cutaway',
  'diagram-graph',
  'optical-inset',
  'spacetime-grid',
  'density-cutaway',
  'water-tank',
  'spacecraft',
  'neutron-star',
  'white-dwarf',
  'red-giant',
  'elliptical-galaxy',
  'star-cluster',
  'clock-dial',
  'photon-stream',
  'orbit-ring',
]);

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function objectScreenBox(
  obj: ReturnType<typeof evaluateMotionScene>['objectsOrdered'][number],
  camera: ReturnType<typeof evaluateMotionScene>['camera'],
  w: number,
  h: number,
): NormalizedBox {
  const sc = worldToScreen(camera, obj.position, obj.depth, w, h);
  const scaleMag = Math.hypot(obj.matrix[0], obj.matrix[1]);
  const rx = Math.max(24, obj.spec.baseRadius * scaleMag * Math.pow(camera.zoom, obj.depth));
  return {
    x0: clamp01((sc.x - rx) / w),
    y0: clamp01((sc.y - rx) / h),
    x1: clamp01((sc.x + rx) / w),
    y1: clamp01((sc.y + rx) / h),
  };
}

function cueScreenBox(
  cue: NonNullable<CompiledShot['motionScene']>['textCues'][number],
  w: number,
  h: number,
): NormalizedBox {
  const estW = Math.min(w * 0.82, Math.max(120, cue.text.length * cue.fontSize * 0.48));
  const estH = cue.fontSize * (cue.subtext ? 2.4 : 1.45);
  const left = cue.align === 'middle' ? cue.x - estW / 2 : cue.align === 'end' ? cue.x - estW : cue.x;
  const top = cue.y - cue.fontSize;
  return {
    x0: clamp01(left / w),
    y0: clamp01(top / h),
    x1: clamp01((left + estW) / w),
    y1: clamp01((top + estH) / h),
  };
}

export function extractMotionAnalysisManifest(
  timeline: CompiledTimeline,
  options: { sampleFps?: number } = {},
): MotionAnalysisManifest {
  const fps = timeline.fps || 30;
  const sampleFps = options.sampleFps ?? 6;
  const stepFrames = Math.max(1, Math.round(fps / sampleFps));
  const frames: MotionAnalysisFrameEntry[] = [];
  const loopChecks: MotionAnalysisManifest['loopChecks'] = [];

  for (const shot of timeline.shots) {
    const ms = shot.motionScene;
    if (!ms) continue;
    const isHoldShot = Boolean(
      (ms.cameraDirector?.preset === 'camera-hold' && ms.cameraDirector.justification?.trim())
      || ms.intentionalHoldReason?.trim(),
    );
    if (isHoldShot) {
      for (const obj of ms.objects) {
        for (const layer of obj.motionLayers ?? []) {
          if (!layer.enabled) continue;
          if (layer.loopMode === 'continuous' && shot.localDurationFrames >= fps * 2) {
            const preset = getMotionPreset(layer.presetId);
            const baseFrames = preset?.defaultDurationFrames ?? 90;
            const periodSec = Math.max(0.5, Number(((baseFrames / Math.max(0.1, layer.speed)) / fps).toFixed(2)));
            if (shot.localDurationFrames / fps >= periodSec * 1.8) {
              loopChecks.push({
                id: `${shot.id}:${obj.id}:${layer.presetId}`,
                periodSec,
                startSec: Number((shot.globalStartFrame / fps).toFixed(2)),
                endSec: Number((shot.globalEndFrame / fps).toFixed(2)),
              });
            }
          }
        }
      }
    }

    for (let f = 0; f < shot.localDurationFrames; f += stepFrames) {
      const gf = shot.globalStartFrame + f;
      const evaluated = evaluateMotionScene(timeline, shot, f, gf, fps, timeline.width, timeline.height);
      const mainSubjectBoxes: NormalizedBox[] = [];
      const tomHungBoxes: NormalizedBox[] = [];
      for (const obj of evaluated.objectsOrdered) {
        if (obj.opacity <= 0.05) continue;
        if (BG_PARTICLE_KINDS.has(obj.spec.kind)) continue;
        const box = objectScreenBox(obj, evaluated.camera, timeline.width, timeline.height);
        if (obj.spec.kind === 'tomhung-cosmic-v1') {
          tomHungBoxes.push(box);
        } else if (obj.spec.isHero || COSMIC_MAIN_SUBJECT_KINDS.has(obj.spec.kind)) {
          mainSubjectBoxes.push(box);
        }
      }
      const textBoxes = ms.textCues
        .filter((cue) => f >= cue.startFrame && f < cue.endFrame)
        .map((cue) => cueScreenBox(cue, timeline.width, timeline.height));

      frames.push({
        globalFrame: gf,
        shotId: shot.id,
        localFrame: f,
        camera: {
          x: Number(evaluated.camera.x.toFixed(2)),
          y: Number(evaluated.camera.y.toFixed(2)),
          zoom: Number(evaluated.camera.zoom.toFixed(4)),
          rotationDeg: Number(evaluated.camera.rotationDeg.toFixed(2)),
        },
        mainSubjectBoxes,
        tomHungBoxes,
        textBoxes,
      });
    }
  }

  return {
    schemaVersion: '1.0',
    briefId: timeline.briefId,
    width: timeline.width,
    height: timeline.height,
    fps,
    sampleFps,
    shots: timeline.shots.map((s) => ({
      shotId: s.id,
      startFrame: s.globalStartFrame,
      endFrame: s.globalEndFrame,
      justifiedHold: Boolean(
        (s.motionScene?.cameraDirector?.preset === 'camera-hold' && s.motionScene.cameraDirector.justification?.trim())
        || s.motionScene?.intentionalHoldReason?.trim(),
      ),
    })),
    loopChecks,
    frames,
  };
}

function hasActiveObjectMotionSpec(spec: MotionObjectSpec): boolean {
  if ((spec.motionLayers ?? []).some((l) => l.enabled && l.amplitude > 0)) return true;
  if (spec.orbit) return true;
  if (spec.breathing && spec.breathing.amplitude > 0) return true;
  if (spec.squashStretch && spec.squashStretch.amount > 0) return true;
  if (spec.secondaryLag && spec.secondaryLag.amplitudePx > 0) return true;
  if (spec.tracks) {
    if ((spec.tracks.position?.length ?? 0) >= 2) return true;
    if ((spec.tracks.scale?.length ?? 0) >= 2) return true;
    if ((spec.tracks.rotationDeg?.length ?? 0) >= 2) return true;
    if ((spec.tracks.morphProgress?.length ?? 0) >= 2) return true;
  }
  if (spec.metadata?.axialRotationDegPerSec && Math.abs(spec.metadata.axialRotationDegPerSec) > 0.1) return true;
  if (spec.metadata?.cloudDriftSpeed && Math.abs(spec.metadata.cloudDriftSpeed) > 0.05) return true;
  if (spec.metadata?.diskSpinSpeed && Math.abs(spec.metadata.diskSpinSpeed) > 0.05) return true;
  if (spec.metadata?.drawOnDurationFrames && spec.metadata.drawOnDurationFrames > 0) return true;
  if ((spec.tomhungStates?.length ?? 0) >= 2) return true;
  if ((spec.probeStates?.length ?? 0) >= 2) return true;
  return false;
}

function hasObjectKinematicMovement(
  timeline: CompiledTimeline,
  shot: CompiledShot,
  objId: string,
  fps: number,
): { maxPosDeltaPx: number; maxRotDeltaDeg: number; maxScaleDelta: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minRot = Infinity;
  let maxRot = -Infinity;
  let minScale = Infinity;
  let maxScale = -Infinity;

  const step = Math.max(1, Math.floor(fps / 6));
  for (let f = 0; f < shot.localDurationFrames; f += step) {
    const ev = evaluateMotionScene(timeline, shot, f, shot.globalStartFrame + f, fps, timeline.width, timeline.height);
    const obj = ev.objectsMap.get(objId);
    if (!obj) continue;
    minX = Math.min(minX, obj.position.x);
    maxX = Math.max(maxX, obj.position.x);
    minY = Math.min(minY, obj.position.y);
    maxY = Math.max(maxY, obj.position.y);
    const rot = Math.atan2(obj.matrix[1], obj.matrix[0]) * 180 / Math.PI;
    minRot = Math.min(minRot, rot);
    maxRot = Math.max(maxRot, rot);
    const sc = Math.hypot(obj.matrix[0], obj.matrix[1]);
    minScale = Math.min(minScale, sc);
    maxScale = Math.max(maxScale, sc);
  }
  return {
    maxPosDeltaPx: minX === Infinity ? 0 : Math.hypot(maxX - minX, maxY - minY),
    maxRotDeltaDeg: minRot === Infinity ? 0 : maxRot - minRot,
    maxScaleDelta: minScale === Infinity ? 0 : maxScale - minScale,
  };
}

export function auditTimelineMotionQuality(
  timeline: CompiledTimeline,
  options: {
    requireActiveCamera?: boolean;
    allowStaticSubjectFallback?: boolean;
    pixelReport?: PythonVideoMotionReport;
  } = {},
): RenderedMotionQaReport {
  const fps = timeline.fps || 30;
  const requireActiveCamera = options.requireActiveCamera ?? true;
  const issues: QaIssueRecord[] = [];
  const errorCodes = new Set<string>();

  const l3 = runLevel3MotionTrajectoryQa({
    timeline,
    fps,
    requireActiveCamera,
  });

  for (const iss of l3.issues) {
    errorCodes.add(iss.code);
    issues.push(iss);
  }

  let maxCameraJitterScore = 0;
  let maxUnintendedStaticDwellSec = 0;
  let staticSubjectViolations = 0;

  for (let shotIdx = 0; shotIdx < timeline.shots.length; shotIdx++) {
    const shot = timeline.shots[shotIdx];
    const ms = shot.motionScene;
    if (!ms) continue;

    const isJustifiedHold = Boolean(
      (ms.cameraDirector?.preset === 'camera-hold' && ms.cameraDirector.justification?.trim())
      || ms.intentionalHoldReason?.trim(),
    );

    // 1. Camera chaos / jitter check (rapid sign-reversals & erratic high-frequency camera jumps)
    if (shot.localDurationFrames >= 12) {
      const cams: Array<{ x: number; y: number; zoom: number }> = [];
      for (let f = 0; f < shot.localDurationFrames; f += 2) {
        const ev = evaluateMotionScene(timeline, shot, f, shot.globalStartFrame + f, fps, timeline.width, timeline.height);
        cams.push({ x: ev.camera.x, y: ev.camera.y, zoom: ev.camera.zoom });
      }
      let reversals = 0;
      let prevDx = 0;
      let prevDy = 0;
      let highVelSteps = 0;
      for (let i = 1; i < cams.length; i++) {
        const dx = cams[i].x - cams[i - 1].x;
        const dy = cams[i].y - cams[i - 1].y;
        const speed = Math.hypot(dx, dy);
        if (speed > 28) highVelSteps++;
        if (i > 1 && ((dx * prevDx < -25) || (dy * prevDy < -25))) {
          reversals++;
        }
        prevDx = dx;
        prevDy = dy;
      }
      const jitterScore = Number(((reversals * 1.5 + highVelSteps) / Math.max(1, cams.length / 4)).toFixed(2));
      maxCameraJitterScore = Math.max(maxCameraJitterScore, jitterScore);
      if (reversals >= 4 || (highVelSteps >= 4 && reversals >= 2)) {
        errorCodes.add(QA_ERROR_CODES.CAMERA_CHAOS);
        issues.push({
          code: QA_ERROR_CODES.CAMERA_CHAOS,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Camera trajectory in "${shot.id}" shows chaotic jitter (reversals=${reversals}, spikes=${highVelSteps}).`,
          remediation: 'Smooth camera keyframes or use a damped CameraDirector preset.',
        });
      }
    }

    // 2. Check object activity vs background-only motion & required cosmic subject motion
    const camSummary = l3.metrics.shotCameraSummaries.find((s) => s.shotId === shot.id);
    const camMoving = camSummary ? camSummary.status === 'moving' : false;

    const bgParticlesActive = ms.objects.some((o) => BG_PARTICLE_KINDS.has(o.kind) && (hasActiveObjectMotionSpec(o) || o.kind === 'particle-field'));
    const mainCosmicObjs = ms.objects.filter((o) => COSMIC_MAIN_SUBJECT_KINDS.has(o.kind));
    let anyMainSubjectActive = false;

    const expBeat = timeline.motionTimeline?.visualExplanationPlan?.beats.find((b) => b.shotId === shot.id);
    const narrationText = [
      shot.captions.map((c) => c.text).join(' '),
      ms.textCues.map((c) => c.text).join(' '),
      ms.creativeBeats?.map((b) => b.narrativePurpose).join(' ') ?? '',
      expBeat?.narration ?? '',
      expBeat?.scientificClaim ?? '',
      expBeat?.subjectAction ?? '',
    ].join(' ').toLowerCase();
    const expectsNonRotatingEarth =
      expBeat?.expectedRotationRule === 'non-rotating'
      || Boolean(ms.motionDirectionBeat?.intentionalHoldReason?.toLowerCase().includes('stop'))
      || /ngừng quay|đứng yên|stopped spinning/i.test(narrationText);

    for (const obj of mainCosmicObjs) {
      const kin = hasObjectKinematicMovement(timeline, shot, obj.id, fps);
      const specActive = hasActiveObjectMotionSpec(obj);
      const hasIntrinsicSpin =
        (obj.kind === 'earth' && (
          Boolean(obj.metadata?.axialRotationDegPerSec && Math.abs(obj.metadata.axialRotationDegPerSec) > 0.1)
          || Boolean(obj.metadata?.cloudDriftSpeed && Math.abs(obj.metadata.cloudDriftSpeed) > 0.05)
          || (obj.motionLayers ?? []).some((l) => l.enabled && /earth|cloud|spin|rotate/i.test(l.presetId))
        ))
        || (obj.kind === 'black-hole' && (
          Boolean(obj.metadata?.diskSpinSpeed && Math.abs(obj.metadata.diskSpinSpeed) > 0.05)
          || (obj.motionLayers ?? []).some((l) => l.enabled && /accretion|infall|lensing|tidal|spin/i.test(l.presetId))
        ))
        || (obj.kind === 'galaxy' && (
          (obj.motionLayers ?? []).some((l) => l.enabled && /galaxy|spiral|spin|rotate/i.test(l.presetId))
          || (obj.tracks?.rotationDeg?.length ?? 0) >= 2
        ))
        || (obj.kind === 'saturn' && (
          (obj.motionLayers ?? []).some((l) => l.enabled && /saturn|ring|spin|rotate/i.test(l.presetId))
          || (obj.tracks?.rotationDeg?.length ?? 0) >= 2
        ));

      const objActive = specActive || hasIntrinsicSpin || kin.maxPosDeltaPx > 6 || kin.maxRotDeltaDeg > 2 || kin.maxScaleDelta > 0.04;
      if (objActive) anyMainSubjectActive = true;

      // Semantic checks for cosmic subjects
      if (obj.kind === 'earth' && !expectsNonRotatingEarth && !hasIntrinsicSpin && (shot.localDurationFrames >= fps * 2) && !options.allowStaticSubjectFallback) {
        if (/quay|tự quay|vòng quay|spin|rotat/i.test(narrationText) || (obj.motionLayers !== undefined && (obj.motionLayers?.length ?? 0) === 0)) {
          staticSubjectViolations++;
          errorCodes.add(QA_ERROR_CODES.STATIC_MAIN_SUBJECT);
          issues.push({
            code: QA_ERROR_CODES.STATIC_MAIN_SUBJECT,
            severity: 'P1',
            level: 12,
            shotId: shot.id,
            timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
            message: `Earth object "${obj.id}" lacks continuous axial rotation/cloud drift in "${shot.id}".`,
            remediation: 'Attach earth-axial-spin / cloud-band-drift motionLayers or metadata.axialRotationDegPerSec.',
          });
        }
      }

      if (obj.kind === 'black-hole' && !hasIntrinsicSpin && kin.maxRotDeltaDeg < 2 && (obj.motionLayers?.length ?? 0) === 0) {
        staticSubjectViolations++;
        errorCodes.add(QA_ERROR_CODES.STATIC_MAIN_SUBJECT);
        issues.push({
          code: QA_ERROR_CODES.STATIC_MAIN_SUBJECT,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Black hole "${obj.id}" lacks accretion disk rotation or infall motion in "${shot.id}".`,
          remediation: 'Attach accretion-disk-spin / infall-particle-spiral motionLayers or metadata.diskSpinSpeed.',
        });
      }

      if (obj.kind === 'galaxy' && !hasIntrinsicSpin && kin.maxRotDeltaDeg < 2 && kin.maxScaleDelta < 0.05 && (obj.motionLayers?.length ?? 0) === 0) {
        staticSubjectViolations++;
        errorCodes.add(QA_ERROR_CODES.STATIC_MAIN_SUBJECT);
        issues.push({
          code: QA_ERROR_CODES.STATIC_MAIN_SUBJECT,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Galaxy "${obj.id}" is static in "${shot.id}".`,
          remediation: 'Attach galaxy-spiral-rotation motionLayers or continuous rotation/scale track.',
        });
      }

      if (obj.kind === 'saturn' && !hasIntrinsicSpin && kin.maxRotDeltaDeg < 2 && kin.maxScaleDelta < 0.05 && (obj.motionLayers?.length ?? 0) === 0) {
        staticSubjectViolations++;
        errorCodes.add(QA_ERROR_CODES.STATIC_MAIN_SUBJECT);
        issues.push({
          code: QA_ERROR_CODES.STATIC_MAIN_SUBJECT,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Saturn "${obj.id}" rings/planet have no animated ring motion in "${shot.id}".`,
          remediation: 'Attach saturn-ring-rotation / saturn-ring-shimmer motionLayers.',
        });
      }
    }

    if (!camMoving && !anyMainSubjectActive && mainCosmicObjs.length > 0 && bgParticlesActive && !isJustifiedHold) {
      errorCodes.add(QA_ERROR_CODES.BACKGROUND_ONLY_MOTION);
      issues.push({
        code: QA_ERROR_CODES.BACKGROUND_ONLY_MOTION,
        severity: 'P1',
        level: 12,
        shotId: shot.id,
        timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
        message: `Shot "${shot.id}" only moves background stars/particles while camera and main subject "${mainCosmicObjs[0].id}" are frozen.`,
        remediation: 'Animate the main scientific subject via motionLayers and use a motivated CameraDirector preset.',
      });
    }

    // 3. TomHưng static check
    const tomObj = ms.objects.find((o) => o.kind === 'tomhung-cosmic-v1');
    if (tomObj && shot.localDurationFrames >= fps * 2.5) {
      const states = tomObj.tomhungStates ?? [];
      const kin = hasObjectKinematicMovement(timeline, shot, tomObj.id, fps);
      const hasTomMotion =
        states.length >= 2
        || states.some((s) => s.motion !== 'idle-float' && s.motion !== 'idle-breathe')
        || (tomObj.motionLayers ?? []).some((l) => l.enabled && l.amplitude > 0)
        || (tomObj.breathing?.amplitude ?? 0) > 0
        || kin.maxPosDeltaPx > 4;
      if (!hasTomMotion) {
        errorCodes.add(QA_ERROR_CODES.STATIC_TOMHUNG);
        issues.push({
          code: QA_ERROR_CODES.STATIC_TOMHUNG,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `TomHưng "${tomObj.id}" stays completely rigid/static in "${shot.id}".`,
          remediation: 'Add acting keyframes (tomhungStates), gentle-float / breathing layers, or position motion.',
        });
      }
    }

    // 4. Loop seam continuity check (timeline-level asymmetric one-shot or non-seamless continuous loop config)
    for (const obj of [...mainCosmicObjs, ...(tomObj ? [tomObj] : [])]) {
      for (const layer of obj.motionLayers ?? []) {
        if (!layer.enabled) continue;
        if (layer.loopMode === 'continuous' && layer.endFrame !== undefined && layer.blendOutFrames === 0 && layer.startFrame === undefined) {
          errorCodes.add(QA_ERROR_CODES.LOOP_SEAM_JUMP);
          issues.push({
            code: QA_ERROR_CODES.LOOP_SEAM_JUMP,
            severity: 'P1',
            level: 12,
            shotId: shot.id,
            timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
            message: `Continuous motion layer "${layer.presetId}" on "${obj.id}" terminates abruptly at frame ${layer.endFrame} without blendOutFrames.`,
            remediation: 'Use seamless full-shot loop or non-zero blendOutFrames.',
          });
        }
        if (layer.params && typeof layer.params.loopSeamJumpDeg === 'number' && Math.abs(layer.params.loopSeamJumpDeg) > 10) {
          errorCodes.add(QA_ERROR_CODES.LOOP_SEAM_JUMP);
          issues.push({
            code: QA_ERROR_CODES.LOOP_SEAM_JUMP,
            severity: 'P1',
            level: 12,
            shotId: shot.id,
            timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
            message: `Loop preset "${layer.presetId}" on "${obj.id}" has phase discontinuity (${layer.params.loopSeamJumpDeg} deg).`,
          });
        }
      }
    }

    // 5. Text jitter / bad screen-anchored config during moving camera
    const safe = motionSafeArea(timeline.width, timeline.height);
    for (const cue of ms.textCues) {
      if (cue.space === 'world-anchored' && !cue.anchorObjectId && camMoving) {
        errorCodes.add(QA_ERROR_CODES.TEXT_CAMERA_JITTER);
        issues.push({
          code: QA_ERROR_CODES.TEXT_CAMERA_JITTER,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Text cue "${cue.id}" in "${shot.id}" uses world-anchored space without anchorObjectId during camera move.`,
        });
      }
      if (cue.space === 'screen' && (cue.y < safe.top - 40 || cue.y > safe.bottom + 40)) {
        errorCodes.add(QA_ERROR_CODES.SAFE_ZONE_VIOLATION);
        issues.push({
          code: QA_ERROR_CODES.SAFE_ZONE_VIOLATION,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Text cue "${cue.id}" placed outside vertical mobile safe zone (y=${cue.y}).`,
        });
      }
    }

    // 6. Unintended static dwell estimation across shot
    if (!isJustifiedHold && shot.localDurationFrames >= fps * 2.5) {
      const tomActive = Boolean(
        tomObj && (
          (tomObj.tomhungStates?.length ?? 0) >= 2
          || (tomObj.motionLayers ?? []).some((l) => l.enabled && l.amplitude > 0)
          || (tomObj.breathing?.amplitude ?? 0) > 0
          || hasObjectKinematicMovement(timeline, shot, tomObj.id, fps).maxPosDeltaPx > 4
        ),
      );
      if (!camMoving && !anyMainSubjectActive && !tomActive) {
        const dwellSec = Number((shot.localDurationFrames / fps).toFixed(2));
        maxUnintendedStaticDwellSec = Math.max(maxUnintendedStaticDwellSec, dwellSec);
        errorCodes.add(QA_ERROR_CODES.STATIC_DWELL_EXCESS);
        issues.push({
          code: QA_ERROR_CODES.STATIC_DWELL_EXCESS,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Shot "${shot.id}" stays visually static for ${dwellSec}s (> 2.5s) without intentionalHoldReason.`,
          remediation: 'Add motivated camera movement, object animation, or explicit camera-hold justification.',
        });
      } else if (camSummary?.status === 'early-freeze' && !anyMainSubjectActive && !tomActive && camSummary.trailingFrozenSec > 2.5) {
        maxUnintendedStaticDwellSec = Math.max(maxUnintendedStaticDwellSec, camSummary.trailingFrozenSec);
        errorCodes.add(QA_ERROR_CODES.STATIC_DWELL_EXCESS);
        issues.push({
          code: QA_ERROR_CODES.STATIC_DWELL_EXCESS,
          severity: 'P1',
          level: 12,
          shotId: shot.id,
          timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
          message: `Shot "${shot.id}" freezes visually for trailing ${camSummary.trailingFrozenSec}s (> 2.5s).`,
        });
      }
    }

    // 7. Cross-shot boundary reset / teleport for persistent objects
    if (shotIdx > 0) {
      const prevShot = timeline.shots[shotIdx - 1];
      const prevMs = prevShot.motionScene;
      const transType = ms.transition?.type ?? shot.transitionIn.type;
      const persistIds = new Set(ms.transition?.persistObjectIds ?? []);
      const sameGroup = Boolean(ms.sceneGroupId && ms.sceneGroupId === prevMs?.sceneGroupId);
      const isContinuous = sameGroup || ['match-cut', 'camera-zoom', 'scale-handoff', 'morph', 'match-position', 'zoom-through', 'focus-shift'].includes(transType);

      if (prevMs && isContinuous) {
        const prevEndEval = evaluateMotionScene(
          timeline,
          prevShot,
          Math.max(0, prevShot.localDurationFrames - 1),
          prevShot.globalEndFrame - 1,
          fps,
          timeline.width,
          timeline.height,
        );
        const curStartEval = evaluateMotionScene(
          timeline,
          shot,
          0,
          shot.globalStartFrame,
          fps,
          timeline.width,
          timeline.height,
        );
        for (const curObj of curStartEval.objectsOrdered) {
          if (!persistIds.has(curObj.spec.id) && !sameGroup) continue;
          const prevObj = prevEndEval.objectsMap.get(curObj.spec.id);
          if (!prevObj) continue;
          const dist = Math.hypot(curObj.position.x - prevObj.position.x, curObj.position.y - prevObj.position.y);
          if (dist > 220 && transType === 'none') {
            errorCodes.add(QA_ERROR_CODES.OBJECT_RESET_BOUNDARY);
            issues.push({
              code: QA_ERROR_CODES.OBJECT_RESET_BOUNDARY,
              severity: 'P1',
              level: 12,
              shotId: shot.id,
              timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
              message: `Persistent object "${curObj.spec.id}" jumped ${dist.toFixed(0)}px across continuous shot boundary "${prevShot.id}" -> "${shot.id}".`,
            });
          }
          // Check phase reset on shared rotating/orbiting object without persistMotionPhase
          const curHasContinuousLayer = (curObj.spec.motionLayers ?? []).some((l) => l.enabled && l.loopMode === 'continuous');
          const prevHasContinuousLayer = (prevObj.spec.motionLayers ?? []).some((l) => l.enabled && l.loopMode === 'continuous');
          if ((curHasContinuousLayer && prevHasContinuousLayer || (curObj.spec.orbit && prevObj.spec.orbit)) && curObj.spec.persistMotionPhase === false) {
            errorCodes.add(QA_ERROR_CODES.OBJECT_RESET_BOUNDARY);
            issues.push({
              code: QA_ERROR_CODES.OBJECT_RESET_BOUNDARY,
              severity: 'P1',
              level: 12,
              shotId: shot.id,
              timestampSec: Number((shot.globalStartFrame / fps).toFixed(2)),
              message: `Persistent spinning/orbiting object "${curObj.spec.id}" explicitly disabled persistMotionPhase across continuous boundary.`,
            });
          }
        }
      }
    }
  }

  // Optional pixel/optical-flow corroboration when rendered MP4 analysis was run
  let meanSubjectFlowPx: number | null = null;
  let meanBackgroundFlowPx: number | null = null;
  let loopSeamMaxJumpRatio: number | null = null;

  if (options.pixelReport) {
    const px = options.pixelReport;
    maxUnintendedStaticDwellSec = Math.max(maxUnintendedStaticDwellSec, px.maxUnintendedStaticDwellSec);
    if (px.maxUnintendedStaticDwellSec > 2.5) {
      errorCodes.add(QA_ERROR_CODES.STATIC_DWELL_EXCESS);
      issues.push({
        code: QA_ERROR_CODES.STATIC_DWELL_EXCESS,
        severity: 'P1',
        level: 12,
        message: `Rendered video pixel analysis detected ${px.maxUnintendedStaticDwellSec}s of unintended static dwell (> 2.5s).`,
      });
    }

    const subjFlows = px.shots.map((s) => s.mainSubjectMeanFlowPx).filter((v): v is number => v !== null);
    const bgFlows = px.shots.map((s) => s.backgroundMeanFlowPx).filter((v): v is number => v !== null);
    meanSubjectFlowPx = subjFlows.length ? Number((subjFlows.reduce((a, b) => a + b, 0) / subjFlows.length).toFixed(4)) : null;
    meanBackgroundFlowPx = bgFlows.length ? Number((bgFlows.reduce((a, b) => a + b, 0) / bgFlows.length).toFixed(4)) : null;

    for (const s of px.shots) {
      if (!s.justifiedHold && s.mainSubjectMeanDiff !== null && s.mainSubjectMeanDiff < 0.45 && (s.mainSubjectMeanFlowPx ?? 0) < 0.05 && (s.backgroundMeanDiff ?? 0) > 1.2) {
        errorCodes.add(QA_ERROR_CODES.BACKGROUND_ONLY_MOTION);
        issues.push({
          code: QA_ERROR_CODES.BACKGROUND_ONLY_MOTION,
          severity: 'P1',
          level: 12,
          shotId: s.shotId,
          message: `Rendered ROI pixels show background moving (diff=${s.backgroundMeanDiff}) while main subject ROI stays frozen (diff=${s.mainSubjectMeanDiff}) in "${s.shotId}".`,
        });
      }
      if (s.textJitterEvents >= 3) {
        errorCodes.add(QA_ERROR_CODES.TEXT_CAMERA_JITTER);
        issues.push({
          code: QA_ERROR_CODES.TEXT_CAMERA_JITTER,
          severity: 'P1',
          level: 12,
          shotId: s.shotId,
          message: `Rendered text ROI jittered ${s.textJitterEvents} times during moving camera in "${s.shotId}".`,
        });
      }
    }

    if (px.loopContinuity.length > 0) {
      loopSeamMaxJumpRatio = Math.max(...px.loopContinuity.map((l) => l.seamJumpRatio));
      for (const lp of px.loopContinuity) {
        if (lp.seamJumpRatio > 4.2 && lp.meanSeamDelta > 2.5) {
          errorCodes.add(QA_ERROR_CODES.LOOP_SEAM_JUMP);
          issues.push({
            code: QA_ERROR_CODES.LOOP_SEAM_JUMP,
            severity: 'P1',
            level: 12,
            message: `Rendered loop "${lp.id}" showed seam discontinuity (ratio=${lp.seamJumpRatio}x).`,
          });
        }
      }
    }
  }

  // Deduplicate by code+shotId
  const seen = new Set<string>();
  const uniqueIssues = issues.filter((iss) => {
    const k = `${iss.code}:${iss.shotId ?? ''}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const status: UnifiedQaStatus = uniqueIssues.some((i) => i.severity === 'P0' || i.severity === 'P1')
    ? 'FAIL'
    : uniqueIssues.length > 0
      ? 'PASS_WITH_WARNINGS'
      : 'PASS';

  return {
    schemaVersion: '1.0',
    briefId: timeline.briefId,
    status,
    errorCodes: [...errorCodes],
    issues: uniqueIssues,
    metrics: {
      totalShots: l3.metrics.shotCameraSummaries.length,
      movingCameraShots: l3.metrics.movingCameraShots,
      cameraMotionCoveragePct: l3.metrics.cameraMotionCoveragePct,
      maxCameraStepPx: l3.metrics.maxCameraStepPx,
      maxCameraZoomRange: l3.metrics.maxCameraZoomRange,
      maxCameraJitterScore,
      maxUnintendedStaticDwellSec: Number(maxUnintendedStaticDwellSec.toFixed(2)),
      staticSubjectViolations,
      pixelAnalysisExecuted: Boolean(options.pixelReport),
      videoDurationSec: options.pixelReport ? options.pixelReport.durationSec : null,
      meanSubjectFlowPx,
      meanBackgroundFlowPx,
      loopSeamMaxJumpRatio,
    },
    ...(options.pixelReport ? { pixelAnalysis: options.pixelReport } : {}),
  };
}

export type VoDeadAirEntry = {
  shotId: string;
  shotDurationSec: number;
  lastSpokenEndSec: number | null;
  trailingGapSec: number;
  intentionalHoldReason: string | null;
  flaggedDeadAir: boolean;
};

/**
 * Authoritative VO-stem dead-air detector: uses aligned word endMs timestamps from
 * VoManifest (never master audio RMS, which includes BGM/ambience).
 */
export function detectVoDeadAir(
  timeline: CompiledTimeline,
  voManifest?: { utterances: Array<{ shotId: string; words: Array<{ endMs: number }> }> },
  maxUnjustifiedGapSec = 1.6,
): VoDeadAirEntry[] {
  const byShot = new Map((voManifest?.utterances ?? []).map((u) => [u.shotId, u]));
  const fps = timeline.fps || 30;
  return timeline.shots.map((shot) => {
    const shotDurationSec = Number((shot.localDurationFrames / fps).toFixed(2));
    const utt = byShot.get(shot.id);
    const maxWordMs = utt?.words?.length ? Math.max(...utt.words.map((w) => w.endMs)) : null;
    const lastSpokenEndSec = maxWordMs !== null ? Number((maxWordMs / 1000).toFixed(2)) : null;
    const trailingGapSec =
      lastSpokenEndSec !== null ? Number(Math.max(0, shotDurationSec - lastSpokenEndSec).toFixed(2)) : 0;
    const reason =
      shot.motionScene?.intentionalHoldReason?.trim() ||
      shot.editing?.intentionalHoldReason?.trim() ||
      null;
    return {
      shotId: shot.id,
      shotDurationSec,
      lastSpokenEndSec,
      trailingGapSec,
      intentionalHoldReason: reason,
      flaggedDeadAir: lastSpokenEndSec !== null && trailingGapSec > maxUnjustifiedGapSec && !reason,
    };
  });
}

export function runRenderedMotionQa(input: {
  timeline: CompiledTimeline;
  videoPath: string;
  outDir: string;
  rootDir?: string;
  ffmpegExe?: string;
  pythonExe?: string;
  sampleFps?: number;
}): {
  report: RenderedMotionQaReport;
  manifestPath: string;
  pixelReportPath: string;
  qaReportPath: string;
  trajectoryPath: string;
} {
  const root = input.rootDir ?? process.cwd();
  const outDir = path.resolve(input.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const manifest = extractMotionAnalysisManifest(input.timeline, { sampleFps: input.sampleFps ?? 6 });
  const manifestPath = path.join(outDir, 'motion-analysis-manifest.json');
  const trajectoryPath = path.join(outDir, 'camera-trajectories.json');
  const pixelReportPath = path.join(outDir, 'optical-flow-roi-report.json');
  const qaReportPath = path.join(outDir, 'rendered-motion-qa.json');

  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  fs.writeFileSync(
    trajectoryPath,
    `${JSON.stringify(
      {
        briefId: manifest.briefId,
        fps: manifest.fps,
        width: manifest.width,
        height: manifest.height,
        shots: manifest.shots,
        points: manifest.frames.map((f) => ({
          globalFrame: f.globalFrame,
          shotId: f.shotId,
          ...f.camera,
        })),
      },
      null,
      2,
    )}\n`,
    'utf8',
  );

  const pythonExe = input.pythonExe
    ?? (fs.existsSync(path.join(root, '.venv-audio/Scripts/python.exe'))
      ? path.join(root, '.venv-audio/Scripts/python.exe')
      : 'python');
  const ffmpegExe = input.ffmpegExe ?? 'ffmpeg';
  const pyScript = path.join(root, 'scripts/qa/analyze_rendered_motion.py');

  execFileSync(
    pythonExe,
    [pyScript, manifestPath, path.resolve(input.videoPath), ffmpegExe, pixelReportPath],
    { encoding: 'utf8', windowsHide: true },
  );

  const pixelReport = JSON.parse(fs.readFileSync(pixelReportPath, 'utf8')) as PythonVideoMotionReport;
  const report = auditTimelineMotionQuality(input.timeline, {
    requireActiveCamera: true,
    pixelReport,
  });

  fs.writeFileSync(qaReportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  return {
    report,
    manifestPath,
    pixelReportPath,
    qaReportPath,
    trajectoryPath,
  };
}
