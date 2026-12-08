import type { DuckingConfig } from '../../../contracts/audio.schema.ts';
import type { VoSpan } from '../../../contracts/timeline.schema.ts';

/**
 * Pure deterministic volume curve for SFX/BGM ducking against active VO spans.
 */
export function computeDuckingGain(
  globalFrame: number,
  voSpans: VoSpan[],
  config: DuckingConfig,
): number {
  const { baseGain, duckedGain, attackFrames, releaseFrames } = config;
  if (voSpans.length === 0) return baseGain;

  let minGain = baseGain;

  for (const span of voSpans) {
    const attackStart = span.globalStartFrame - attackFrames;
    const releaseEnd = span.globalEndFrame + releaseFrames;

    if (globalFrame >= span.globalStartFrame && globalFrame < span.globalEndFrame) {
      return duckedGain;
    }

    if (attackFrames > 0 && globalFrame >= attackStart && globalFrame < span.globalStartFrame) {
      const t = (globalFrame - attackStart) / attackFrames;
      const g = baseGain + (duckedGain - baseGain) * t;
      minGain = Math.min(minGain, g);
    }

    if (releaseFrames > 0 && globalFrame >= span.globalEndFrame && globalFrame < releaseEnd) {
      const t = (globalFrame - span.globalEndFrame) / releaseFrames;
      const g = duckedGain + (baseGain - duckedGain) * t;
      minGain = Math.min(minGain, g);
    }
  }

  return Math.max(0, Math.min(1, minGain));
}
