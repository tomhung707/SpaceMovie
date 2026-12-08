import { BriefSchema, type Brief } from '../../contracts/brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import type { Storyboard } from '../../contracts/storyboard.schema.ts';
import { DEFAULT_FPS } from '../../contracts/timebase.ts';
import {
  validateProjectAssets,
  type AssetValidationReport,
} from '../../contracts/validate.ts';
import { buildStoryboard } from '../compiler/storyboard-builder.ts';
import { LlmBriefInputSchema, type LlmBriefInput } from './prompt-schema.ts';

export type GeneratedBriefResult = {
  brief: Brief;
  storyboard: Storyboard;
  assetReport: AssetValidationReport;
  estimatedDurationSec: number;
  totalOverlapFrames: number;
};

function tokenizeWords(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

function buildSyntheticWordTimings(words: string[], durationFrames: number) {
  if (words.length === 0) return [];
  const totalWeight = words.reduce((s, w) => s + Math.max(2, w.length), 0);
  const timings: Array<{ text: string; startFrame: number; endFrame: number }> = [];
  let cursor = 0;

  for (let i = 0; i < words.length; i++) {
    const remainingWords = words.length - i;
    const isLast = i === words.length - 1;
    const rawSpan = Math.round(
      (Math.max(2, words[i].length) / totalWeight) * durationFrames,
    );
    const maxAllowedEnd = durationFrames - (remainingWords - 1);
    const endFrame = isLast
      ? durationFrames
      : Math.max(cursor + 1, Math.min(maxAllowedEnd, cursor + Math.max(2, rawSpan)));
    timings.push({
      text: words[i],
      startFrame: cursor,
      endFrame,
    });
    cursor = endFrame;
  }

  return timings;
}

/**
 * Generates a validated Brief (v2.0, timingSource="synthetic") and Storyboard
 * from a standardized ChatGPT / Gemini JSON input targeting vertical ~60s shorts.
 */
export function generateProductionBrief(
  rawInput: unknown,
  options: {
    visualRegistry: VisualRegistry;
    audioRegistry: AudioRegistry;
  },
): GeneratedBriefResult {
  const input: LlmBriefInput = LlmBriefInputSchema.parse(rawInput);
  const fps = DEFAULT_FPS;
  const targetTotalFrames = Math.round(input.targetDurationSec * fps);

  const sceneWords = input.scenes.map((s) => tokenizeWords(s.narration));
  const totalOverlapFrames = input.scenes.reduce(
    (sum, s, i) => sum + (i === 0 ? 0 : s.transitionIn.overlapFrames),
    0,
  );
  const rawFrameBudget = targetTotalFrames + totalOverlapFrames;

  const weights = input.scenes.map((s, i) =>
    s.targetSec
      ? s.targetSec * fps
      : Math.max(45, Math.round((sceneWords[i].length / input.speakingRateWps) * fps)),
  );
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let allocated = 0;
  const durations = weights.map((w, i) => {
    const minFrames = Math.max(45, sceneWords[i].length + 2);
    if (i === weights.length - 1) {
      return Math.max(minFrames, rawFrameBudget - allocated);
    }
    const scaled = Math.max(minFrames, Math.round((w / totalWeight) * rawFrameBudget));
    allocated += scaled;
    return scaled;
  });

  // Ensure every transition overlap is strictly shorter than adjacent shots.
  const shots = input.scenes.map((scene, i) => {
    const durationFrames = durations[i];
    const transitionIn =
      i === 0
        ? { type: 'cut' as const, overlapFrames: 0 }
        : {
            type: scene.transitionIn.type,
            overlapFrames: Math.min(
              scene.transitionIn.overlapFrames,
              Math.max(0, Math.min(durations[i - 1], durationFrames) - 1),
            ),
          };

    const events = scene.sfxHints.map((hint) => ({
      type: hint.type,
      frame: Math.min(
        durationFrames - 1,
        Math.max(0, Math.round(hint.atProgress * (durationFrames - 1))),
      ),
      ...(hint.volume !== undefined ? { volume: hint.volume } : {}),
    }));

    return {
      id: scene.id ?? `s${String(i + 1).padStart(2, '0')}`,
      durationFrames,
      background: scene.background,
      character: scene.character,
      motion: scene.motion,
      expression: scene.expression,
      camera: scene.camera,
      transitionIn,
      dialogueText: scene.narration,
      caption: buildSyntheticWordTimings(sceneWords[i], durationFrames),
      events,
    };
  });

  const brief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: input.id,
    title: input.title,
    width: 1080,
    height: 1920,
    fps: 30,
    seed: input.seed,
    style: input.style,
    timingSource: 'synthetic',
    caption: input.captionStyle,
    shots,
  });

  const storyboard = buildStoryboard(brief);
  const assetReport = validateProjectAssets(
    brief,
    options.visualRegistry,
    options.audioRegistry,
  );

  const actualOverlap = shots.reduce(
    (sum, s, i) => sum + (i === 0 ? 0 : s.transitionIn.overlapFrames),
    0,
  );
  const netFrames =
    shots.reduce((sum, s) => sum + (s.durationFrames ?? 0), 0) - actualOverlap;

  return {
    brief,
    storyboard,
    assetReport,
    estimatedDurationSec: Number((netFrames / fps).toFixed(2)),
    totalOverlapFrames: actualOverlap,
  };
}
