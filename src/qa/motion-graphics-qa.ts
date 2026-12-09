import type { Brief } from '../../contracts/brief.schema.ts';
import type { KineticTextCue, MotionSceneSpec, MotionTimelineSpec } from '../../contracts/motion.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import type { QaCheckResult } from './qa-runner.ts';
import {
  computePlannedCueDwell,
  QA_ERROR_CODES,
  requiredVietnameseDwellSec,
  vietnameseWordCount,
} from './unified-qa.ts';

export { requiredVietnameseDwellSec, vietnameseWordCount };

export type MotionGraphicsQaReport = {
  schemaVersion: '1.0';
  rubric: 'motion-graphics-v1';
  briefId: string;
  overallStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  checks: QaCheckResult[];
  errorCodes: string[];
  summary: {
    persistentObjects: number;
    totalTextCues: number;
    continuousTransitions: number;
    totalBeats: number;
    maxCameraZoom: number;
    minCameraZoom: number;
  };
};

const PLACEHOLDER_REGEX =
  /\b(?:TODO|TBD|FIXME|LOREM|DEBUG|PLACEHOLDER|XXX|NaN|undefined)\b|\[INSERT/i;

export function collectMotionCueStrings(scene: MotionSceneSpec): string[] {
  const out: string[] = [];
  if (scene.notToScaleLabel) out.push(scene.notToScaleLabel);
  for (const cue of scene.textCues) {
    out.push(cue.text);
    if (cue.subtext) out.push(cue.subtext);
    if (cue.metric?.unit) out.push(cue.metric.unit);
    if (cue.metric?.suffix) out.push(cue.metric.suffix);
  }
  for (const obj of scene.objects) {
    if (obj.label) out.push(obj.label);
    if (obj.metadata?.scaleLabel) out.push(obj.metadata.scaleLabel);
    if (obj.metadata?.rulerLabel) out.push(obj.metadata.rulerLabel);
  }
  return out;
}

export function collectMotionClaimIds(
  scene: MotionSceneSpec | undefined,
  legacyClaimIds?: string[],
): string[] {
  const ids = new Set<string>(legacyClaimIds ?? []);
  if (scene) {
    for (const id of scene.claimIds ?? []) ids.add(id);
    for (const cue of scene.textCues) {
      for (const id of cue.claimIds ?? []) ids.add(id);
    }
  }
  return [...ids];
}

export function runMotionGraphicsQa(input: {
  brief: Brief;
  timeline: CompiledTimeline;
}): MotionGraphicsQaReport {
  const checks: QaCheckResult[] = [];
  const motionTimeline: MotionTimelineSpec | undefined = input.timeline.motionTimeline;
  const sharedIds = new Set((motionTimeline?.sharedObjects ?? []).map((o) => o.id));
  const isPortrait = input.timeline.width < input.timeline.height;

  const continuityErrors: string[] = [];
  const cameraErrors: string[] = [];
  const cameraWarns: string[] = [];
  const typoErrors: string[] = [];
  const typoWarns: string[] = [];
  const beatErrors: string[] = [];
  const beatWarns: string[] = [];
  const errorCodes = new Set<string>();

  let totalTextCues = 0;
  let continuousTransitions = 0;
  let totalBeats = 0;
  let minZoom = Infinity;
  let maxZoom = 0;

  for (const shot of input.timeline.shots) {
    const ms = shot.motionScene;
    if (!ms) continue;

    const sceneObjIds = new Set<string>(sharedIds);
    const parentMap = new Map<string, string>();
    for (const obj of motionTimeline?.sharedObjects ?? []) {
      if (obj.parentId) parentMap.set(obj.id, obj.parentId);
    }
    for (const obj of ms.objects) {
      sceneObjIds.add(obj.id);
      if (obj.parentId) parentMap.set(obj.id, obj.parentId);
    }

    // Parent cycle check
    for (const startId of parentMap.keys()) {
      const visited = new Set<string>();
      let cur: string | undefined = startId;
      while (cur) {
        if (visited.has(cur)) {
          continuityErrors.push(`Shot ${shot.id}: cyclic parentId reference involving "${cur}".`);
          break;
        }
        visited.add(cur);
        const nextParent = parentMap.get(cur);
        if (nextParent && !sceneObjIds.has(nextParent)) {
          continuityErrors.push(`Shot ${shot.id}: object "${cur}" references missing parentId "${nextParent}".`);
          break;
        }
        cur = nextParent;
      }
    }

    for (const obj of ms.objects) {
      if (obj.orbit?.centerObjectId && !sceneObjIds.has(obj.orbit.centerObjectId)) {
        continuityErrors.push(
          `Shot ${shot.id}: object "${obj.id}" orbit.centerObjectId "${obj.orbit.centerObjectId}" does not exist.`,
        );
      }
      if (obj.targetObjectId && !sceneObjIds.has(obj.targetObjectId)) {
        continuityErrors.push(
          `Shot ${shot.id}: object "${obj.id}" targetObjectId "${obj.targetObjectId}" does not exist.`,
        );
      }
      for (const ps of obj.probeStates ?? []) {
        if (ps.lookAtObjectId && !sceneObjIds.has(ps.lookAtObjectId)) {
          continuityErrors.push(
            `Shot ${shot.id}: probe "${obj.id}" lookAtObjectId "${ps.lookAtObjectId}" does not exist.`,
          );
        }
      }
    }

    // Camera track monotonic frames, valid targetObjectId, and zoom range
    let prevCamFrame = -1;
    let directionChanges = 0;
    let prevDelta = 0;
    for (const kf of ms.cameraTrack) {
      if (kf.frame <= prevCamFrame) {
        cameraErrors.push(`Shot ${shot.id}: cameraTrack frame ${kf.frame} is not strictly increasing.`);
      }
      if (kf.targetObjectId && !sceneObjIds.has(kf.targetObjectId)) {
        cameraErrors.push(
          `Shot ${shot.id}: camera targetObjectId "${kf.targetObjectId}" missing from scene objects.`,
        );
      }
      minZoom = Math.min(minZoom, kf.zoom);
      maxZoom = Math.max(maxZoom, kf.zoom);
      if (prevCamFrame >= 0 && ms.cameraTrack.length >= 2) {
        const prevKf = ms.cameraTrack[ms.cameraTrack.indexOf(kf) - 1];
        const dz = kf.zoom - prevKf.zoom;
        if (dz !== 0) {
          if (prevDelta !== 0 && Math.sign(dz) !== Math.sign(prevDelta)) {
            directionChanges++;
          }
          prevDelta = dz;
        }
      }
      prevCamFrame = kf.frame;
    }
    if (directionChanges >= 4 && ms.objects.length <= 1 && ms.beats.length <= 1) {
      cameraWarns.push(
        `Shot ${shot.id}: repeated zoom oscillation without distinct objects or narrative beats.`,
      );
    }

    // Continuous transition references
    if (ms.transition && ms.transition.type !== 'none') {
      continuousTransitions++;
      for (const pid of ms.transition.persistObjectIds ?? []) {
        if (!sceneObjIds.has(pid)) {
          continuityErrors.push(
            `Shot ${shot.id}: transition.persistObjectIds references unknown object "${pid}".`,
          );
        }
      }
      if (ms.transition.portalObjectId && !sceneObjIds.has(ms.transition.portalObjectId)) {
        continuityErrors.push(
          `Shot ${shot.id}: transition.portalObjectId "${ms.transition.portalObjectId}" does not exist.`,
        );
      }
    }

    // Typography bounds & Vietnamese dwell check
    const overlapFrames = shot.transitionIn?.overlapFrames ?? ms.transition?.overlapFrames ?? 0;
    for (const cue of ms.textCues) {
      totalTextCues++;
      validateCue(
        shot.id,
        shot.localDurationFrames,
        input.timeline.fps,
        isPortrait,
        input.timeline.width,
        input.timeline.height,
        overlapFrames,
        cue,
        sceneObjIds,
        typoErrors,
        typoWarns,
        errorCodes,
      );
    }

    // Narrative beats inside longer shots
    totalBeats += ms.beats.length;
    const shotDurationSec = frameToMs(shot.localDurationFrames, input.timeline.fps) / 1000;
    if (shotDurationSec > 3.5 && ms.beats.length < 2 && ms.textCues.length < 2 && ms.cameraTrack.length < 2) {
      beatWarns.push(
        `Shot ${shot.id} (${shotDurationSec.toFixed(1)}s) has <2 beats/cues/camera keyframes; verify no static hold.`,
      );
    }
    for (const b of ms.beats) {
      if (b.endFrame <= b.startFrame) {
        beatErrors.push(`Shot ${shot.id}: beat "${b.id}" has endFrame <= startFrame.`);
      }
      if (b.focusObjectId && !sceneObjIds.has(b.focusObjectId)) {
        beatErrors.push(`Shot ${shot.id}: beat "${b.id}" focusObjectId "${b.focusObjectId}" does not exist.`);
      }
    }
  }

  // Also check global shared object parent references
  for (const obj of motionTimeline?.sharedObjects ?? []) {
    if (obj.parentId && !sharedIds.has(obj.parentId)) {
      continuityErrors.push(`Shared object "${obj.id}" references missing parentId "${obj.parentId}".`);
    }
  }

  checks.push({
    id: 'persistent-object-continuity',
    label: 'Persistent Scene Graph & Object Identity Continuity',
    status: continuityErrors.length > 0 ? 'fail' : 'pass',
    details:
      continuityErrors.length > 0
        ? continuityErrors
        : [`Verified ${sharedIds.size} persistent shared objects and acyclic hierarchy across ${input.timeline.shots.length} shots.`],
  });

  checks.push({
    id: 'camera-and-transitions',
    label: 'CameraTrack Continuity & Continuous Transitions',
    status: cameraErrors.length > 0 ? 'fail' : cameraWarns.length > 0 ? 'warn' : 'pass',
    details:
      cameraErrors.length > 0
        ? cameraErrors
        : cameraWarns.length > 0
          ? cameraWarns
          : [`Camera tracks validated across ${continuousTransitions} continuous transitions (zoom range ${minZoom === Infinity ? '1.00' : minZoom.toFixed(2)}x..${maxZoom === 0 ? '1.00' : maxZoom.toFixed(2)}x).`],
  });

  checks.push({
    id: 'motion-typography-and-vietnamese-dwell',
    label: 'Kinetic Typography Safe Zone & Vietnamese Dwell Planning',
    status: typoErrors.length > 0 ? 'fail' : typoWarns.length > 0 ? 'warn' : 'pass',
    details:
      typoErrors.length > 0
        ? typoErrors
        : typoWarns.length > 0
          ? typoWarns
          : [`All ${totalTextCues} kinetic text cues fit target safe zone and Vietnamese dwell thresholds.`],
  });

  checks.push({
    id: 'motion-beats-and-narrative',
    label: 'Multi-Beat Scene Choreography & Visual Pacing',
    status: beatErrors.length > 0 ? 'fail' : beatWarns.length > 0 ? 'warn' : 'pass',
    details:
      beatErrors.length > 0
        ? beatErrors
        : beatWarns.length > 0
          ? beatWarns
          : [`Verified ${totalBeats} declarative motion beats driving continuous visual storytelling.`],
  });

  const overallStatus: MotionGraphicsQaReport['overallStatus'] = checks.some((c) => c.status === 'fail')
    ? 'FAIL'
    : checks.some((c) => c.status === 'warn')
      ? 'PASS_WITH_WARNINGS'
      : 'PASS';

  return {
    schemaVersion: '1.0',
    rubric: 'motion-graphics-v1',
    briefId: input.brief.id,
    overallStatus,
    checks,
    errorCodes: [...errorCodes],
    summary: {
      persistentObjects: sharedIds.size,
      totalTextCues,
      continuousTransitions,
      totalBeats,
      minCameraZoom: minZoom === Infinity ? 1 : Number(minZoom.toFixed(3)),
      maxCameraZoom: maxZoom === 0 ? 1 : Number(maxZoom.toFixed(3)),
    },
  };
}

function validateCue(
  shotId: string,
  shotFrames: number,
  fps: number,
  isPortrait: boolean,
  width: number,
  height: number,
  transitionOverlapFrames: number,
  cue: KineticTextCue,
  sceneObjIds: Set<string>,
  errors: string[],
  warns: string[],
  errorCodes: Set<string>,
) {
  if (cue.endFrame <= cue.startFrame) {
    errorCodes.add(QA_ERROR_CODES.TEXT_DWELL_TOO_SHORT);
    errors.push(`Shot ${shotId}: cue "${cue.id}" has endFrame (${cue.endFrame}) <= startFrame (${cue.startFrame}).`);
  }
  if (cue.anchorObjectId && !sceneObjIds.has(cue.anchorObjectId)) {
    errorCodes.add(QA_ERROR_CODES.MISSING_OBJECT_REF);
    errors.push(`Shot ${shotId}: cue "${cue.id}" references missing anchorObjectId "${cue.anchorObjectId}".`);
  }
  if (PLACEHOLDER_REGEX.test(cue.text) || (cue.subtext && PLACEHOLDER_REGEX.test(cue.subtext))) {
    errors.push(`Shot ${shotId}: cue "${cue.id}" contains placeholder/debug text.`);
  }
  if (cue.space === 'screen') {
    if (isPortrait) {
      if (cue.x < 40 || cue.x > width - 80 || cue.y < 100 || cue.y > 1420) {
        warns.push(
          `Shot ${shotId}: screen cue "${cue.id}" (${cue.x}, ${cue.y}) sits near/outside mobile 9:16 safe bounds (y<=1420) — clamped at render time.`,
        );
      }
    } else if (cue.x < 40 || cue.x > width - 40 || cue.y < 60 || cue.y > height - 100) {
      warns.push(`Shot ${shotId}: landscape cue "${cue.id}" (${cue.x}, ${cue.y}) sits near viewport edge.`);
    }
  }
  const dwell = computePlannedCueDwell({
    startFrame: cue.startFrame,
    endFrame: cue.endFrame,
    shotFrames,
    fps,
    transitionOverlapFrames,
    mainText: cue.text,
    subtext: cue.subtext,
    role: cue.role,
    animation: cue.animation,
    noReadCheck: cue.noReadCheck,
  });
  if (!dwell.exemptReason) {
    if (dwell.rawSpanSec + 0.05 < dwell.requiredSec || dwell.effectiveReadableSec + 0.05 < dwell.requiredSec) {
      errorCodes.add(QA_ERROR_CODES.TEXT_DWELL_TOO_SHORT);
      errors.push(
        `[${QA_ERROR_CODES.TEXT_DWELL_TOO_SHORT}] Shot ${shotId}: cue "${cue.id}" ("${cue.text}"${cue.subtext ? ` + "${cue.subtext}"` : ''}) raw=${dwell.rawSpanSec.toFixed(2)}s, effective=${dwell.effectiveReadableSec.toFixed(2)}s (< ${dwell.requiredSec.toFixed(2)}s required Vietnamese reading time).`,
      );
    }
  }
}
