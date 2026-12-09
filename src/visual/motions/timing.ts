import { clamp, ease } from '../rigs/geometry.ts';

export const phaseProgress = (frame: number, start: number, end: number) =>
  clamp((frame - start) / Math.max(1, end - start), 0, 1);

export function gestureTiming(duration: number, fps: number) {
  const end = duration - 1;
  const action = Math.min(Math.round(fps * 0.32), Math.round(end * 0.15));
  const hold = Math.min(Math.round(fps * 1.5), Math.round(end * 0.55));
  const settle = Math.max(hold, Math.round(end * 0.7));
  return { action, hold, settle, end };
}

export function gestureWeights(frame: number, duration: number, fps: number) {
  const { action, hold, settle, end } = gestureTiming(duration, fps);
  if (end === 0) return { anticipation: 0, amount: 0 };
  const anticipation = frame < action ? Math.sin(Math.PI * phaseProgress(frame, 0, action)) : 0;
  const amount = (frame >= hold ? 1 : ease(phaseProgress(frame, action, hold))) *
    (1 - ease(phaseProgress(frame, settle, end)));
  return { anticipation, amount };
}

export function walkTiming(duration: number, fps: number) {
  const first = Math.max(2, Math.round(fps * 0.5));
  const interval = Math.max(4, Math.round(fps));
  const last = first + interval * Math.floor((duration - 1 - first) / interval);
  return { first, interval, last };
}
