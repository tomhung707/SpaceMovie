import type { VoUtterance } from '../../../contracts/audio.schema.ts';
import type { ShotEditingSpec } from '../../../contracts/brief.schema.ts';
import type { Storyboard } from '../../../contracts/storyboard.schema.ts';
import type { CompiledTimeline } from '../../../contracts/timeline.schema.ts';
import { DEFAULT_FPS, durationMsToFrames } from '../../../contracts/timebase.ts';

type Silence = { kind: 'leading' | 'between-words' | 'trailing'; startMs: number; endMs: number };

export function measureVoSilence(
  utterance: Pick<VoUtterance, 'shotId' | 'captions' | 'durationMs'>,
  editing?: Pick<ShotEditingSpec, 'intentionalHoldReason'>,
) {
  const { shotId, durationMs } = utterance;
  const words = utterance.captions.filter(({ text }) => text.trim()).sort((a, b) => a.startMs - b.startMs);
  if (!words.length) throw new Error(`Missing aligned words for shot ${shotId}`);

  const leadingMs = words[0].startMs;
  const gaps: Silence[] = [{ kind: 'leading', startMs: 0, endMs: leadingMs }];
  let speechEndMs = leadingMs;
  for (const { startMs, endMs } of words) {
    if (!(startMs >= 0 && endMs > startMs && endMs <= durationMs)) {
      throw new Error(`Aligned word outside VO bounds in shot ${shotId}`);
    }
    if (startMs > speechEndMs) gaps.push({ kind: 'between-words', startMs: speechEndMs, endMs: startMs });
    speechEndMs = Math.max(speechEndMs, endMs);
  }
  gaps.push({ kind: 'trailing', startMs: speechEndMs, endMs: durationMs });
  const deadAir = editing?.intentionalHoldReason?.trim()
    ? []
    : gaps.filter(({ startMs, endMs }) => endMs - startMs > 1_500);
  return { leadingMs, trailingMs: durationMs - speechEndMs, deadAir };
}

export function validateEditingWindows(editing: ShotEditingSpec, emotionalHold = Boolean(editing.intentionalHoldReason?.trim())) {
  const [tailMin, tailMax] = emotionalHold ? [400, 1_200] : [200, 600];
  const windows = [
    ['leadInMs', editing.leadInMs, 100, 400],
    ['tailOutMs', editing.tailOutMs, tailMin, tailMax],
  ] as const;
  for (const [name, value, min, max] of windows) {
    if (value !== undefined && !(Number.isInteger(value) && value >= min && value <= max)) {
      throw new Error(`${name} must be an integer in ${min}–${max} ms`);
    }
  }
  const prelap = editing.audioPrelapFrames ?? 0;
  if (!(Number.isInteger(prelap) && prelap >= 0 && prelap <= 90)) {
    throw new Error('J-cut audioPrelapFrames must be an integer between 0 and 90');
  }
}

export function fitSpokenShotWindows(storyboard: Storyboard): Storyboard {
  const carryEnds = new Map<string, number>();
  let cursor = 0;
  const shots = storyboard.shots.map((shot, index) => {
    const start = cursor - shot.transitionIn.overlapFrames;
    const carryEnd = carryEnds.get(shot.id);
    const nextOverlap = storyboard.shots[index + 1]?.transitionIn.overlapFrames ?? 0;
    let durationFrames = carryEnd === undefined
      ? shot.durationFrames
      : Math.max(shot.durationFrames, carryEnd - start + nextOverlap);
    if (durationFrames > shot.durationFrames && durationFrames > (shot.durationConstraints?.maxFrames ?? Infinity)) {
      throw new Error(`Carried VO exceeds the maximum duration of shot ${shot.id}`);
    }
    const target = shot.editing?.voiceCarryToShotIds?.at(-1);
    if (shot.voSourceStartMs !== undefined && shot.voSourceEndMs !== undefined) {
      const prelap = shot.editing?.audioPrelapFrames ?? 0;
      const voiceStart = Math.max(0, start + shot.padStartFrames - prelap);
      const voiceFrames = durationMsToFrames(shot.voSourceEndMs - shot.voSourceStartMs);
      const voiceEnd = voiceStart + voiceFrames;
      const holdEnd = voiceEnd + shot.padEndFrames;
      if (target) {
        carryEnds.set(target, Math.max(carryEnds.get(target) ?? 0, holdEnd));
      } else if (voiceEnd > start + durationFrames) {
        // Real VO can exceed a pre-production visual cap. Preserve the line and its exit hold.
        durationFrames = holdEnd - start + nextOverlap;
      }
    }
    cursor = start + durationFrames;
    return durationFrames === shot.durationFrames ? shot : { ...shot, durationFrames };
  });
  return { ...storyboard, shots };
}

export function validateSmartEditTimeline(storyboard: Pick<Storyboard, 'shots'>, timeline: CompiledTimeline) {
  if (timeline.fps !== DEFAULT_FPS) throw new Error('Smart editing requires a 30 fps timeline');
  const { shots, voSpans, totalFrames } = timeline;
  const spanByShot = new Map(voSpans.map((span) => [span.shotId, span]));
  let cursor = 0;
  for (const [i, shot] of shots.entries()) {
    const start = cursor - shot.transitionIn.overlapFrames;
    const end = start + shot.localDurationFrames;
    if (![start, end].every(Number.isSafeInteger) || shot.globalStartFrame !== start || shot.globalEndFrame !== end) {
      throw new Error(`Shot ${shot.id} drifts from the integer frame timebase`);
    }
    cursor = end;

    const source = storyboard.shots[i];
    if (source?.id !== shot.id) throw new Error(`Storyboard does not match timeline at shot ${shot.id}`);
    const span = spanByShot.get(shot.id);
    if (!span || !source.editing) continue;
    const editing = source.editing;
    validateEditingWindows(editing);
    const prelap = editing.audioPrelapFrames ?? 0;
    if (span.globalStartFrame !== Math.max(0, start + source.padStartFrames - prelap) ||
        !Number.isSafeInteger(span.globalStartFrame) || !Number.isSafeInteger(span.globalEndFrame) ||
        span.globalEndFrame - span.globalStartFrame !== span.durationFrames) {
      throw new Error(`VO span drifts from the integer frame timebase in shot ${shot.id}`);
    }
    if (span.sourceStartMs !== undefined && span.sourceEndMs !== undefined &&
        span.durationFrames !== durationMsToFrames(span.sourceEndMs - span.sourceStartMs)) {
      throw new Error(`VO trim exceeds its timeline span in shot ${shot.id}`);
    }
    const targets = editing.voiceCarryToShotIds ?? [];
    if (targets.length === 0 && span.sourceEndMs !== undefined && span.globalEndFrame > end) {
      throw new Error(`VO exceeds its visual shot ${shot.id} without an L-cut`);
    }
    for (const [offset, targetId] of targets.entries()) {
      const target = shots[i + offset + 1];
      if (target?.id !== targetId || span.globalEndFrame <= target.globalStartFrame) {
        throw new Error(`L-cut from shot ${shot.id} does not reach the following shot ${targetId}`);
      }
      if (offset === targets.length - 1 && span.globalEndFrame > target.globalEndFrame) {
        throw new Error(`L-cut from shot ${shot.id} exceeds its final receiving shot ${targetId}`);
      }
    }
  }
  if (cursor !== totalFrames || shots.length !== storyboard.shots.length) {
    throw new Error('Timeline length drifts from the storyboard');
  }
}
