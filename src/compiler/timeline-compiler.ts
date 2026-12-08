import type { DuckingConfig, SfxCue } from '../../contracts/audio.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import { StoryboardSchema, type Storyboard } from '../../contracts/storyboard.schema.ts';
import {
  durationMsToFrames,
  frameToMs,
  msToFrame,
} from '../../contracts/timebase.ts';
import {
  CompiledTimelineSchema,
  type CompiledCaptionToken,
  type CompiledShot,
  type CompiledTimeline,
  type ContactEvent,
  type VoSpan,
} from '../../contracts/timeline.schema.ts';
import type { MotionContactExtractor } from '../../contracts/visual.types.ts';

export type CompileTimelineOptions = {
  contactExtractor: MotionContactExtractor;
  visualRegistry: VisualRegistry;
  audioRegistry: AudioRegistry;
  duckingConfig?: DuckingConfig;
};

const DEFAULT_DUCKING: DuckingConfig = {
  baseGain: 0.65,
  duckedGain: 0.25,
  attackFrames: 3,
  releaseFrames: 6,
};

function mergeContactEvents(
  motionContacts: ContactEvent[],
  manualEvents: Storyboard['shots'][number]['manualEvents'],
  durationFrames: number,
): Array<{ type: string; localFrame: number; volume?: number; source: 'motion-contact' | 'manual-brief' }> {
  const seen = new Set<string>();
  const merged: Array<{
    type: string;
    localFrame: number;
    volume?: number;
    source: 'motion-contact' | 'manual-brief';
  }> = [];

  for (const ev of manualEvents) {
    if (ev.frame < 0 || ev.frame >= durationFrames) {
      throw new Error(`Manual event "${ev.type}" at frame ${ev.frame} is outside shot duration ${durationFrames}`);
    }
    const key = `${ev.type}@${ev.frame}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push({
        type: ev.type,
        localFrame: ev.frame,
        volume: ev.volume,
        source: 'manual-brief',
      });
    }
  }

  for (const ev of motionContacts) {
    if (ev.localFrame < 0 || ev.localFrame >= durationFrames) continue;
    const key = `${ev.type}@${ev.localFrame}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push({
        type: ev.type,
        localFrame: ev.localFrame,
        volume: ev.intensity,
        source: 'motion-contact',
      });
    }
  }

  merged.sort((a, b) => a.localFrame - b.localFrame);
  return merged;
}

/**
 * Pure Timeline Compiler: converts a validated Storyboard + MotionContactExtractor
 * + registries into a validated CompiledTimeline with single consistent timebase
 * and validated local + global frame bounds.
 */
export function compileTimeline(
  rawStoryboard: Storyboard,
  options: CompileTimelineOptions,
): CompiledTimeline {
  const sb = StoryboardSchema.parse(rawStoryboard);
  const { contactExtractor, visualRegistry, audioRegistry } = options;
  const ducking = options.duckingConfig ?? DEFAULT_DUCKING;

  const styleExists = visualRegistry.styles.some((s) => s.id === sb.style);
  if (!styleExists) {
    throw new Error(`Style "${sb.style}" is missing from visual registry.`);
  }
  const sfxMap = new Map(audioRegistry.sfx.map((s) => [s.id, s]));

  const compiledShots: CompiledShot[] = [];
  const voSpans: VoSpan[] = [];
  const rawSfxEntries: Array<{
    id: string;
    type: string;
    sfxAssetId: string;
    shotId: string;
    localFrame: number;
    globalFrame: number;
    rawDurationFrames: number;
    volume: number;
    source: 'motion-contact' | 'manual-brief';
  }> = [];

  let cursorFrame = 0;

  for (let i = 0; i < sb.shots.length; i++) {
    const shot = sb.shots[i];
    const prevShot = i > 0 ? compiledShots[i - 1] : null;
    const overlap = shot.transitionIn.overlapFrames;

    if (i === 0 && overlap !== 0) {
      throw new Error(`First shot "${shot.id}" cannot have transitionIn overlapFrames > 0`);
    }
    if (prevShot && overlap >= Math.min(prevShot.localDurationFrames, shot.durationFrames)) {
      throw new Error(
        `Shot "${shot.id}" overlapFrames (${overlap}) must be less than min adjacent durations`,
      );
    }

    const globalStartFrame = i === 0 ? 0 : cursorFrame - overlap;
    const globalEndFrame = globalStartFrame + shot.durationFrames;
    const shotSeed = sb.seed + i * 101;

    // Validate visual asset references
    if (!visualRegistry.characters.some((c) => c.id === shot.character)) {
      throw new Error(`Character "${shot.character}" missing from visual registry`);
    }
    if (!visualRegistry.backgrounds.some((b) => b.id === shot.background)) {
      throw new Error(`Background "${shot.background}" missing from visual registry`);
    }
    if (!visualRegistry.motions.some((m) => m.id === shot.motion)) {
      throw new Error(`Motion "${shot.motion}" missing from visual registry`);
    }
    if (!visualRegistry.expressions.some((e) => e.id === shot.expression)) {
      throw new Error(`Expression "${shot.expression}" missing from visual registry`);
    }

    const motionContacts = contactExtractor({
      motion: shot.motion,
      durationFrames: shot.durationFrames,
      fps: sb.fps,
      seed: shotSeed,
    });

    const mergedEvents = mergeContactEvents(
      motionContacts,
      shot.manualEvents,
      shot.durationFrames,
    );

    const contactEvents: ContactEvent[] = mergedEvents.map((ev) => ({
      type: ev.type,
      localFrame: ev.localFrame,
      intensity: ev.volume ?? 1,
    }));

    for (const [evIdx, ev] of mergedEvents.entries()) {
      const sfxAsset = sfxMap.get(ev.type);
      if (!sfxAsset) {
        throw new Error(`SFX asset "${ev.type}" referenced by shot "${shot.id}" missing from audio registry`);
      }
      const rawDurationFrames = durationMsToFrames(sfxAsset.durationMs, sb.fps);
      rawSfxEntries.push({
        id: `${shot.id}-${ev.type}-${ev.localFrame}-${evIdx}`,
        type: ev.type,
        sfxAssetId: sfxAsset.id,
        shotId: shot.id,
        localFrame: ev.localFrame,
        globalFrame: globalStartFrame + ev.localFrame,
        rawDurationFrames,
        volume: ev.volume ?? sfxAsset.defaultVolume,
        source: ev.source,
      });
    }

    const captions: CompiledCaptionToken[] = shot.captions.map((cap) => {
      const startFrame = Math.min(shot.durationFrames - 1, msToFrame(cap.startMs, sb.fps));
      const endFrame = Math.min(
        shot.durationFrames,
        Math.max(startFrame + 1, msToFrame(cap.endMs, sb.fps)),
      );
      return {
        ...cap,
        startFrame,
        endFrame,
        globalStartFrame: globalStartFrame + startFrame,
        globalEndFrame: globalStartFrame + endFrame,
      };
    });

    if (shot.voPath) {
      const voStart = globalStartFrame + shot.padStartFrames;
      const voDuration = Math.max(
        1,
        shot.durationFrames - shot.padStartFrames - shot.padEndFrames,
      );
      voSpans.push({
        shotId: shot.id,
        audioPath: shot.voPath,
        globalStartFrame: voStart,
        globalEndFrame: voStart + voDuration,
        durationFrames: voDuration,
      });
    }

    compiledShots.push({
      id: shot.id,
      index: i,
      localDurationFrames: shot.durationFrames,
      globalStartFrame,
      globalEndFrame,
      transitionIn: shot.transitionIn,
      background: shot.background,
      character: shot.character,
      motion: shot.motion,
      expression: shot.expression,
      camera: shot.camera,
      seed: shotSeed,
      captions,
      contactEvents,
    });

    cursorFrame = globalEndFrame;
  }

  const totalFrames = cursorFrame;
  const sfxCues: SfxCue[] = rawSfxEntries.map((entry) => ({
    id: entry.id,
    type: entry.type,
    sfxAssetId: entry.sfxAssetId,
    shotId: entry.shotId,
    localFrame: entry.localFrame,
    globalFrame: entry.globalFrame,
    durationFrames: Math.max(1, Math.min(entry.rawDurationFrames, totalFrames - entry.globalFrame)),
    volume: entry.volume,
    source: entry.source,
  }));

  return CompiledTimelineSchema.parse({
    schemaVersion: '2.0',
    briefId: sb.briefId,
    title: sb.title,
    width: sb.width,
    height: sb.height,
    fps: sb.fps,
    totalFrames,
    totalDurationMs: frameToMs(totalFrames, sb.fps),
    style: sb.style,
    timingSource: sb.timingSource,
    captionStyle: sb.captionStyle,
    shots: compiledShots,
    voSpans,
    sfxCues,
    ducking,
  });
}

/**
 * Deterministic lookup of active shot and local frame for a given global frame.
 */
export function activeShotFromTimeline(
  timeline: CompiledTimeline,
  globalFrame: number,
): { shot: CompiledShot; localFrame: number } {
  for (let i = timeline.shots.length - 1; i >= 0; i--) {
    const shot = timeline.shots[i];
    if (globalFrame >= shot.globalStartFrame && globalFrame < shot.globalEndFrame) {
      return {
        shot,
        localFrame: globalFrame - shot.globalStartFrame,
      };
    }
  }
  const fallback = timeline.shots[timeline.shots.length - 1];
  return {
    shot: fallback,
    localFrame: Math.max(0, Math.min(fallback.localDurationFrames - 1, globalFrame - fallback.globalStartFrame)),
  };
}
