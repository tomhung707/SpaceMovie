import { noise2D } from '@remotion/noise';
import { DEFAULT_FPS } from '../../../contracts/timebase.ts';
import type { PoseState } from '../../../contracts/visual.types.ts';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Pure deterministic pose evaluator as a function of local frame.
 */
export function pose(
  motion: string,
  frame: number,
  durationFrames: number = 120,
  fps: number = DEFAULT_FPS,
): PoseState {
  const t = frame / fps;
  const w = Math.sin(t * TAU);
  const breath = Math.sin(t * TAU * 0.7);
  const base: PoseState = {
    x: 0,
    y: breath * 3,
    head: 0,
    leftArm: 15,
    rightArm: -15,
    leftLeg: 3,
    rightLeg: -3,
    leftKnee: 0,
    rightKnee: 0,
  };

  if (motion === 'walk') {
    const progress = clamp(frame / Math.max(1, durationFrames - 1), 0, 1);
    return {
      ...base,
      x: -260 + 520 * progress,
      y: -Math.abs(w) * 12,
      leftArm: 35 * w,
      rightArm: -35 * w,
      leftLeg: -27 * w,
      rightLeg: 27 * w,
      leftKnee: Math.max(0, w) * 30,
      rightKnee: Math.max(0, -w) * 30,
    };
  }

  if (motion === 'think') {
    return {
      ...base,
      head: -12 + breath * 2,
      rightArm: -142,
      leftArm: 23,
    };
  }

  if (motion === 'celebrate') {
    const rise = clamp((frame - 15) / fps, 0, 1);
    return {
      ...base,
      y: -Math.max(0, Math.sin(rise * Math.PI)) * 36,
      leftArm: 15 + 145 * rise,
      rightArm: -15 - 145 * rise,
      head: breath * 4,
    };
  }

  return base;
}

export type CameraTransform = {
  scale: number;
  translateX: number;
  translateY: number;
};

/**
 * Pure deterministic camera transform.
 */
export function cameraScale(
  camera: string,
  frame: number,
  frames: number,
): number {
  const progress = Math.min(1, frame / Math.max(1, frames - 1));
  if (camera === 'push') return 1 + 0.075 * progress;
  if (camera === 'pull') return 1.075 - 0.075 * progress;
  return 1;
}

export function cameraTransform(
  camera: string,
  frame: number,
  frames: number,
  seed: number = 42,
): CameraTransform {
  const progress = Math.min(1, frame / Math.max(1, frames - 1));
  const scale = cameraScale(camera, frame, frames);
  let translateX = 0;
  if (camera === 'pan-left') translateX = 40 * (0.5 - progress);
  if (camera === 'pan-right') translateX = -40 * (0.5 - progress);
  const driftY = noise2D(`cam-${seed}`, frame * 0.01, 0) * 0; // 0 by default until enabled per style
  return { scale, translateX, translateY: driftY };
}
