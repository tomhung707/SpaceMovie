import type { PoseState } from '../../../contracts/visual.types.ts';

export const rig = {
  centerX: 540,
  centerY: 1080,
  floorY: 1422,
  neck: { x: 0, y: -63 },
  shoulder: { x: 51, y: -32, upper: 78, lower: 65 },
  hip: { x: 21, y: 128, upper: 108, lower: 110 },
};

const degrees = 180 / Math.PI;
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const ease = (value: number) => value * value * (3 - 2 * value);

const limits: Partial<Record<keyof PoseState, readonly [number, number]>> = {
  head: [-26, 26],
  leftArm: [-150, 165], rightArm: [-165, 150],
  leftLeg: [-82, 82], rightLeg: [-82, 82],
  leftKnee: [0, 128], rightKnee: [0, 128],
};

export function limitPose(pose: PoseState): PoseState {
  const result = { ...pose };
  for (const [joint, [min, max]] of Object.entries(limits)) {
    const key = joint as keyof PoseState;
    result[key] = clamp(result[key], min, max);
  }
  return result;
}

// SVG segments point down at zero degrees. The knee bends toward the rear of travel.
export function solveLeg(x: number, y: number) {
  const { upper, lower } = rig.hip;
  const cosine = (x * x + y * y - upper * upper - lower * lower) / (2 * upper * lower);
  const knee = Math.acos(clamp(cosine, -1, 1));
  const thigh = Math.atan2(-x, y) - Math.atan2(lower * Math.sin(knee), upper + lower * Math.cos(knee));
  return { thigh: thigh * degrees, knee: knee * degrees };
}

export function footPosition(pose: PoseState, side: 'left' | 'right') {
  const { x, y, upper, lower } = rig.hip;
  const thigh = (side === 'left' ? pose.leftLeg : pose.rightLeg) / degrees;
  const shin = thigh + (side === 'left' ? pose.leftKnee : pose.rightKnee) / degrees;
  return {
    x: rig.centerX + pose.x + (side === 'left' ? -x : x) - upper * Math.sin(thigh) - lower * Math.sin(shin),
    y: rig.centerY + pose.y + y + upper * Math.cos(thigh) + lower * Math.cos(shin),
  };
}
