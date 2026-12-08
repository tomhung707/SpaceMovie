export const DEFAULT_FPS = 30;

export type Timebase = {
  fps: number;
};

/**
 * Convert milliseconds to a non-negative integer frame index at `fps`.
 */
export function msToFrame(ms: number, fps: number = DEFAULT_FPS): number {
  return Math.max(0, Math.round((ms / 1000) * fps));
}

/**
 * Convert an audio duration in milliseconds to an authoritative frame count (>= 1).
 * Uses ceil so audio is never clipped short on the timeline.
 */
export function durationMsToFrames(ms: number, fps: number = DEFAULT_FPS): number {
  return Math.max(1, Math.ceil((ms / 1000) * fps));
}

/**
 * Convert a frame index or count to milliseconds at `fps`.
 */
export function frameToMs(frame: number, fps: number = DEFAULT_FPS): number {
  return Math.round((frame / fps) * 1000);
}

/**
 * Clamp a frame index into [0, durationFrames - 1].
 */
export function clampFrame(frame: number, durationFrames: number): number {
  if (durationFrames <= 1) return 0;
  return Math.max(0, Math.min(durationFrames - 1, Math.floor(frame)));
}
