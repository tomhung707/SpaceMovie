import type { CameraDirectorPreset, CameraDirectorSpec, MotionVec2 } from '../../../contracts/motion.schema.ts';
import type { CameraPreset } from '../../../contracts/brief.schema.ts';
import type { CameraState } from './camera.ts';
import { clamp, clampCameraZoom, easingProgress, lerp, logSpaceLerp, overshootSettle, segmentProgress, smootherstep } from './math.ts';

// Pan vectors are world-space offsets from the selected framing target.
const framing: Record<CameraDirectorPreset, {
  zoom: readonly [number, number]; pan: readonly [number, number]; startPan?: number; rotation?: number;
}> = {
  'slow-push-in': { zoom: [1, 1.16], pan: [12, -18] },
  'dramatic-push-in': { zoom: [.94, 1.55], pan: [20, -42] },
  'pullback-reveal': { zoom: [1.32, 1], pan: [-30, 25] },
  'extreme-scale-pullback': { zoom: [4.5, .92], pan: [-42, 55] },
  'horizontal-pan': { zoom: [1.06, 1.06], pan: [190, 0], startPan: -.5 },
  'vertical-pan': { zoom: [1.06, 1.06], pan: [0, 190], startPan: -.5 },
  'subject-tracking': { zoom: [1.04, 1.13], pan: [28, -14] },
  'object-follow': { zoom: [1.1, 1.16], pan: [-36, 18] },
  'macro-reveal': { zoom: [1.1, 2.3], pan: [24, -34] },
  'parallax-orbit-2d': { zoom: [1.03, 1.15], pan: [110, 57], rotation: 6 },
  'parallax-drift': { zoom: [1.01, 1.07], pan: [58, 34], startPan: -.5 },
  'zoom-through': { zoom: [.86, 3.2], pan: [22, -30] },
  'match-position': { zoom: [1.08, 1], pan: [94, -35], startPan: -1 },
  'focus-shift': { zoom: [1.06, 1.19], pan: [100, -36] },
  'camera-hold': { zoom: [1, 1], pan: [0, 0] },
  'camera-settle': { zoom: [1.23, 1.08], pan: [58, -35], startPan: -1, rotation: 4 },
};

export function evaluateCameraDirector(
  spec: CameraDirectorSpec, frame: number, durationFrames: number, origin: MotionVec2,
  resolveTarget: (id: string, sampleFrame: number) => MotionVec2 | undefined = () => undefined,
): CameraState {
  const { preset, amplitude, directorMode = 'standard' } = spec;
  const hold = preset === 'camera-hold';
  const recipe = framing[preset];
  const span = Math.max(1, durationFrames - 1);
  const activeFrame = clamp(frame, spec.startRatio * span, spec.endRatio * span);
  const time = segmentProgress(activeFrame, spec.startRatio * span, spec.endRatio * span);
  const settle = spec.settleRatio;
  const tail = settle > 0 ? segmentProgress(time, 1 - settle, 1) : 0;
  // The Hermite tail preserves the incoming velocity and eases it to zero.
  const travel = tail > 0 ? 1 - settle + settle * (tail + tail ** 2 - tail ** 3) : time;
  const overshoot = spec.settleOvershoot ?? (directorMode === 'controlled-overshoot-settle' ? .12 : 0);
  const eased = overshoot > 0 && !hold ? overshootSettle(time, overshoot, settle || .24)
    : directorMode === 'log-scale-journey' ? smootherstep(travel)
      : easingProgress(travel, spec.easing === 'monotone' ? 'smoothstep' : spec.easing);
  const first = (spec.targetObjectId && resolveTarget(spec.targetObjectId, hold ? spec.startRatio * span : activeFrame)) || origin;
  const second = spec.secondaryTargetObjectId && resolveTarget(spec.secondaryTargetObjectId, activeFrame);
  const shift = !hold && (preset === 'focus-shift' || preset === 'match-position') && second;
  const target = shift ? { x: lerp(first.x, second.x, clamp(eased)), y: lerp(first.y, second.y, clamp(eased)) } : first;
  const panX = (spec.panX ?? (shift ? 0 : recipe.pan[0])) * amplitude;
  const panY = (spec.panY ?? (shift ? 0 : recipe.pan[1])) * amplitude;
  const startPan = recipe.startPan ?? 0;
  const phase = startPan < 0 ? lerp(startPan, startPan === -1 ? 0 : .5, eased) : eased;
  const orbit = preset === 'parallax-orbit-2d';
  const orbitAngle = (eased - .5) * Math.PI;
  const rotation = (spec.rotationDeg ?? recipe.rotation ?? 0) * amplitude;
  const dolly = directorMode === 'dolly-in' || directorMode === 'dolly-out';
  const dollyRatio = Math.max(1.18, recipe.zoom[1] / recipe.zoom[0], recipe.zoom[0] / recipe.zoom[1]) ** amplitude;
  const zoomRatio = dolly ? directorMode === 'dolly-in' ? dollyRatio : 1 / dollyRatio
    : (recipe.zoom[1] / recipe.zoom[0]) ** amplitude;
  const zoomFrom = clampCameraZoom(spec.fromZoom ?? (dolly && spec.toZoom !== undefined ? spec.toZoom / zoomRatio : recipe.zoom[0]), 'log');
  const zoomTo = clampCameraZoom(spec.toZoom ?? zoomFrom * zoomRatio, 'log');
  return {
    x: target.x + panX * (hold ? 1 : orbit ? Math.sin(orbitAngle) : phase),
    y: target.y + panY * (hold ? 1 : orbit ? Math.cos(orbitAngle) : phase),
    zoom: clampCameraZoom(hold ? spec.fromZoom ?? spec.toZoom ?? 1 : logSpaceLerp(zoomFrom, zoomTo, eased), 'log'),
    rotationDeg: rotation * (hold ? 1 : preset === 'camera-settle' ? 1 - eased : orbit ? Math.sin(orbitAngle) : eased),
  };
}

export function motivatedCamera(camera: CameraPreset | 'follow', targetObjectId?: string): CameraDirectorSpec | undefined {
  const presets: Partial<Record<CameraPreset | 'follow', CameraDirectorPreset>> = {
    push: 'slow-push-in', pull: 'pullback-reveal', 'pan-left': 'horizontal-pan',
    'pan-right': 'horizontal-pan', follow: 'subject-tracking', tracking: 'subject-tracking',
  };
  const preset = presets[camera];
  if (!preset) return undefined;
  return {
    preset, intent: preset === 'subject-tracking' ? 'follow' : 'reveal',
    targetObjectId: preset === 'subject-tracking' ? targetObjectId : undefined,
    panX: camera === 'pan-left' ? -160 : camera === 'pan-right' ? 160 : undefined,
    amplitude: .75, easing: 'smoothstep', startRatio: 0, endRatio: 1, settleRatio: .12,
  };
}
