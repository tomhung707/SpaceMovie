import { DEFAULT_FPS } from '../../../contracts/timebase.ts';
import type { PoseState } from '../../../contracts/visual.types.ts';
import { clamp, ease, limitPose, rig, solveLeg } from '../rigs/geometry.ts';
import { gestureTiming, gestureWeights, phaseProgress, walkTiming } from './timing.ts';

function walk(frame: number, duration: number, fps: number) {
  const { first, interval, last } = walkTiming(duration, fps);
  const startX = -210;
  if (last < first) return { x: 0, y: 0, left: { x: 0, lift: 0 }, right: { x: 0, lift: 0 }, swing: 0 };

  const stepCount = (last - first) / interval + 1;
  const stride = Math.min(100, 378 / stepCount);
  const settleEnd = Math.min(duration - 1, last + Math.round(interval / 2));
  const settle = phaseProgress(frame, last, settleEnd);
  const root = Math.min(frame, last) / interval + (settle - settle * settle / 2) *
    (settleEnd - last) / interval;
  const x = startX + stride * root;

  function foot(offset: number) {
    const landing = first + offset * interval;
    const period = interval * 2;
    const previous = landing + period * Math.floor((frame - landing) / period);
    const next = previous + period;
    const anchor = (contact: number) => contact < first ? startX : startX + stride * (contact / interval + 0.43);
    const swingStart = Math.max(0, next - interval + 1);
    const swing = next <= last ? phaseProgress(frame, swingStart, next) : 0;
    return {
      x: anchor(previous) + (anchor(next) - anchor(previous)) * ease(swing) - x,
      lift: 38 * 4 * swing * (1 - swing),
    };
  }

  const rhythm = Math.cos(Math.PI * (frame - first) / interval);
  const swing = 25 * rhythm * ease(phaseProgress(frame, 0, first)) * (1 - ease(settle));
  return { x, y: -5 * (1 - rhythm * rhythm) * (1 - ease(settle)), left: foot(0), right: foot(1), swing };
}

/** Evaluates a complete pose without relying on evaluation order or wall time. */
export function pose(
  motion: string,
  frame: number,
  durationFrames = 120,
  fps = DEFAULT_FPS,
  seed = 42,
): PoseState {
  const f = clamp(frame, 0, durationFrames - 1);
  const breath = Math.sin((f / fps * 0.75 + (seed % 97) / 97) * 2 * Math.PI);
  const { anticipation, amount } = gestureWeights(f, durationFrames, fps);
  const { action, hold } = gestureTiming(durationFrames, fps);
  let x = 0;
  let y = 0;
  let head = 0;
  let leftArm = 19;
  let rightArm = -19;
  let air = 0;
  let left = { x: 0, lift: 0 };
  let right = left;

  switch (motion) {
    case 'walk': {
      const step = walk(f, durationFrames, fps);
      ({ x, y, left, right } = step);
      head = -4 + step.swing * 0.14;
      leftArm += step.swing;
      rightArm -= step.swing;
      break;
    }
    case 'think':
      y = anticipation * 6;
      head = -17 * amount + anticipation * 5;
      rightArm -= 139 * amount;
      leftArm += 12 * amount;
      break;
    case 'talk':
      head = amount * (7 + breath * 8) - anticipation * 8;
      rightArm -= 75 * amount;
      leftArm += amount * (30 + 24 * breath);
      break;
    case 'celebrate': {
      const jump = phaseProgress(f, action, hold);
      air = f < hold ? 52 * 4 * jump * (1 - jump) : 0;
      const compression = f >= hold && hold > action ? 1 - phaseProgress(f, hold, hold + fps * 0.12) : 0;
      y = 16 * anticipation + 9 * compression - air;
      leftArm += 137 * amount - 30 * anticipation;
      rightArm -= 142 * amount - 30 * anticipation;
      head = -8 * amount;
      break;
    }
    default:
      y = 3 * breath * amount;
      head = 3 * breath * amount;
      leftArm += 4 * breath * amount;
      rightArm -= 4 * breath * amount;
  }

  const reach = rig.hip.upper + rig.hip.lower - 2;
  const maxHeight = Math.min(
    Math.sqrt(reach ** 2 - left.x ** 2) + left.lift,
    Math.sqrt(reach ** 2 - right.x ** 2) + right.lift,
  );
  const height = Math.min(maxHeight, rig.floorY - rig.centerY - rig.hip.y - y - air);
  y = rig.floorY - rig.centerY - rig.hip.y - height - air;
  const leftLeg = solveLeg(left.x, height - left.lift);
  const rightLeg = solveLeg(right.x, height - right.lift);
  return limitPose({
    x, y, head, leftArm, rightArm,
    leftLeg: leftLeg.thigh, rightLeg: rightLeg.thigh,
    leftKnee: leftLeg.knee, rightKnee: rightLeg.knee,
  });
}

export function cameraScale(camera: string, frame: number, frames: number): number {
  const progress = phaseProgress(frame, 0, frames - 1);
  if (camera === 'push') return 1 + 0.075 * progress;
  if (camera === 'pull') return 1.075 - 0.075 * progress;
  return 1;
}

export function cameraTransform(camera: string, frame: number, frames: number, _seed = 42) {
  const progress = phaseProgress(frame, 0, frames - 1);
  let translateX = 0;
  if (camera === 'pan-left') translateX = 40 * (0.5 - progress);
  if (camera === 'pan-right') translateX = -40 * (0.5 - progress);
  return { scale: cameraScale(camera, frame, frames), translateX, translateY: 0 };
}
