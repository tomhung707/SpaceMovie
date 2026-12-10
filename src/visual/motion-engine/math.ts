// ORIGINAL-INTERNAL TypeScript. Algorithmic inspiration: lemomo-ai/lemo-opuscar
// (MIT), core/lib.js (monotone spline, spring, noise) and film.js (wobble).
import type { MotionEasing, MotionVec2, ScalarKeyframe, SpringParams, Vec2Keyframe } from '../../../contracts/motion.schema.ts';

export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const segmentProgress = (frame: number, start: number, end: number) =>
  end > start ? clamp((frame - start) / (end - start)) : Number(frame >= end);
export const smoothstep = (t: number) => t * t * (3 - 2 * t);
export const smootherstep = (t: number) => t ** 3 * (10 - 15 * t + 6 * t * t);

// Join the outbound and return legs at rest, with zero acceleration at the join.
export function overshootSettle(t: number, overshoot: number, settleRatio = .24): number {
  const peak = 1 - settleRatio;
  return t <= peak ? (1 + overshoot) * smootherstep(t / peak)
    : 1 + overshoot * (1 - smootherstep((t - peak) / settleRatio));
}

export function clampCameraZoom(zoom: number, space: 'log' | 'linear'): number {
  return space === 'log' ? clamp(zoom, 1e-16, 1e6) : clamp(zoom, .05, 100);
}
export const easeInCubic = (t: number) => t ** 3;
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
export const easeInOutCubic = (t: number) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
export const backOut = (t: number, overshoot = 1.70158) =>
  1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;

export function orderedKeys<T extends { frame: number }>(keys: readonly T[]): T[] {
  return [...new Map(keys.map((key) => [key.frame, key])).values()].sort((a, b) => a.frame - b.frame);
}

export function keyInterval<T extends { frame: number }>(keys: readonly T[], frame: number): [T, T] {
  if (frame <= keys[0].frame) return [keys[0], keys[0]];
  const next = keys.findIndex((key) => key.frame >= frame);
  return next === -1 ? [keys[keys.length - 1], keys[keys.length - 1]] : [keys[next - 1], keys[next]];
}

// Shape-preserving Hermite spline with the Fritsch–Carlson slope limiter.
export function monotoneSpline(keys: Array<[number, number]>): (frame: number) => number {
  const points = orderedKeys(keys.map(([frame, value]) => ({ frame, value })));
  if (points.length < 2) return () => points[0]?.value ?? 0;
  const slopes = points.slice(1).map((point, i) =>
    (point.value - points[i].value) / (point.frame - points[i].frame));
  const tangent = points.map((_, i) =>
    i === 0 ? slopes[0] : i === slopes.length ? slopes[i - 1]
      : slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2);
  slopes.forEach((slope, i) => {
    if (slope === 0) {
      tangent[i] = tangent[i + 1] = 0;
      return;
    }
    const norm = Math.hypot(tangent[i] / slope, tangent[i + 1] / slope);
    if (norm > 3) {
      tangent[i] *= 3 / norm;
      tangent[i + 1] *= 3 / norm;
    }
  });
  return (frame) => {
    const [a, b] = keyInterval(points, frame);
    if (a === b) return a.value;
    const i = points.indexOf(a);
    const span = b.frame - a.frame;
    const t = segmentProgress(frame, a.frame, b.frame);
    const value = lerp(a.value, b.value, smoothstep(t))
      + span * t * (1 - t) * ((1 - t) * tangent[i] - t * tangent[i + 1]);
    return clamp(value, Math.min(a.value, b.value), Math.max(a.value, b.value));
  };
}

// Unit-step response with zero initial velocity. Rates are in inverse seconds.
export function dampedSpring(dt: number, omega = 15, damping = 7.5): number {
  if (dt <= 0) return 0;
  const discriminant = omega ** 2 - damping ** 2;
  if (Math.abs(discriminant) < 1e-8) return 1 - Math.exp(-damping * dt) * (1 + damping * dt);
  const beta = Math.sqrt(Math.abs(discriminant));
  if (discriminant > 0) {
    return 1 - Math.exp(-damping * dt) * (Math.cos(beta * dt) + damping / beta * Math.sin(beta * dt));
  }
  const slow = Math.exp(-(omega ** 2) / (damping + beta) * dt);
  const fast = Math.exp((-damping - beta) * dt);
  return 1 - ((1 + damping / beta) * slow + (1 - damping / beta) * fast) / 2;
}

export function decayingWobble(dt: number, omega = 15, damping = 7.5): number {
  return dt > 0 ? Math.sin(omega * dt) * Math.exp(-damping * dt) : 0;
}

export function anticipationFollowThrough(
  frame: number, triggerFrame: number, antFrames: number, settleFrames: number, omega = 15, damping = 7.5,
): number {
  const delta = frame - triggerFrame;
  if (delta < 0) return antFrames > 0 && delta > -antFrames ? -.32 * Math.sin(Math.PI * (delta + antFrames) / antFrames) : 0;
  if (settleFrames <= 0 || delta >= settleFrames) return 0;
  const t = delta / settleFrames;
  return (1 - smoothstep(t)) * decayingWobble(t, omega, damping);
}

export function logSpaceLerp(z0: number, z1: number, t: number): number {
  if (t === 0) return z0;
  if (t === 1) return z1;
  return z0 > 0 && z1 > 0 ? Math.exp(lerp(Math.log(z0), Math.log(z1), t)) : lerp(z0, z1, t);
}

export function cubicBezierVec2(p0: MotionVec2, c1: MotionVec2, c2: MotionVec2, p1: MotionVec2, t: number): MotionVec2 {
  const u = 1 - t;
  const coordinate = (axis: 'x' | 'y') =>
    u ** 3 * p0[axis] + 3 * u ** 2 * t * c1[axis] + 3 * u * t ** 2 * c2[axis] + t ** 3 * p1[axis];
  return { x: coordinate('x'), y: coordinate('y') };
}

export function easingProgress(t: number, easing: MotionEasing, spring?: SpringParams, overshoot?: number): number {
  if (t <= 0 || t >= 1) return clamp(t);
  switch (easing) {
    case 'smoothstep': return smoothstep(t);
    case 'ease-in': return easeInCubic(t);
    case 'ease-out': return easeOutCubic(t);
    case 'ease-in-out': return easeInOutCubic(t);
    case 'back-out': return backOut(t, overshoot);
    case 'spring':
      return dampedSpring(t, spring?.omega, spring?.damping)
        + smoothstep(t) * (1 - dampedSpring(1, spring?.omega, spring?.damping));
    case 'wobble': return t + decayingWobble(t, spring?.omega, spring?.damping) * (1 - t);
    default: return t;
  }
}

export function evaluateScalarTrack(
  keys: readonly ScalarKeyframe[] | undefined, frame: number, fallbackValue: number, defaultEasing: MotionEasing = 'linear',
): number {
  if (!keys?.length) return fallbackValue;
  const ordered = orderedKeys(keys);
  const [a, b] = keyInterval(ordered, frame);
  const easing = b.easing ?? defaultEasing;
  if (a === b) return a.value;
  if (easing === 'monotone') return monotoneSpline(ordered.map((k) => [k.frame, k.value]))(frame);
  const t = easingProgress(segmentProgress(frame, a.frame, b.frame), easing, b.spring, b.backOvershoot);
  return easing === 'log-zoom' ? logSpaceLerp(a.value, b.value, t) : lerp(a.value, b.value, t);
}

export function evaluatePathTrack(
  keys: readonly Vec2Keyframe[] | undefined, frame: number, fallbackPos: MotionVec2, defaultEasing: MotionEasing = 'linear',
): MotionVec2 {
  if (!keys?.length) return fallbackPos;
  const ordered = orderedKeys(keys);
  const [a, b] = keyInterval(ordered, frame);
  const easing = b.easing ?? defaultEasing;
  if (a === b) return { x: a.x, y: a.y };
  const t = easingProgress(segmentProgress(frame, a.frame, b.frame), easing, b.spring);
  if (b.control1 || b.control2) return cubicBezierVec2(a, b.control1 ?? a, b.control2 ?? b, b, t);
  if (easing === 'monotone') {
    return {
      x: monotoneSpline(ordered.map((k) => [k.frame, k.x]))(frame),
      y: monotoneSpline(ordered.map((k) => [k.frame, k.y]))(frame),
    };
  }
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    const mixed = Math.imul(state ^ (state >>> 15), state | 1);
    const scrambled = mixed ^ (mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61));
    return ((scrambled ^ (scrambled >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededValueNoise(x: number, seed = 0): number {
  const cell = Math.floor(x);
  const at = (i: number) => mulberry32(Math.imul(i, 0x9e3779b1) ^ seed)();
  return lerp(at(cell), at(cell + 1), smoothstep(x - cell));
}
