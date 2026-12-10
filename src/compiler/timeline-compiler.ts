import type { DuckingConfig, SfxCue } from '../../contracts/audio.schema.ts';
import { DEFAULT_PRODUCTION_VISIBILITY_POLICY } from '../../contracts/visibility.ts';
import type { MotionEventMarker } from '../../contracts/motion.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import { mapMotionEventMarkersToSfx } from '../audio/motion-sfx-mapper.ts';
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
  type ContinuousAudioSpan,
  type VoSpan,
} from '../../contracts/timeline.schema.ts';
import type { MotionContactExtractor } from '../../contracts/visual.types.ts';
import {
  resolveSceneRecipe,
  SCENE_RECIPES,
  type SceneRecipeId,
} from '../visual/motion-engine/scene-recipes.ts';

export type MotionSfxMapper = (
  markers: MotionEventMarker[],
  options: { fps: number; audioRegistry: AudioRegistry },
) => Array<{
  type: string;
  frame: number;
  volume?: number;
  pan?: number;
}>;

export type CompileTimelineOptions = {
  contactExtractor: MotionContactExtractor;
  visualRegistry: VisualRegistry;
  audioRegistry: AudioRegistry;
  duckingConfig?: DuckingConfig;
  motionSfxMapper?: MotionSfxMapper;
};

const DEFAULT_DUCKING: DuckingConfig = {
  baseGain: 0.65,
  duckedGain: 0.20,
  attackFrames: 3,
  releaseFrames: 6,
};

function mergeContactEvents(
  motionContacts: ContactEvent[],
  manualEvents: Storyboard['shots'][number]['manualEvents'],
  cinematicSfx: NonNullable<Storyboard['shots'][number]['audioCues']>['cinematicSfx'],
  durationFrames: number,
): Array<{
  type: string;
  localFrame: number;
  volume?: number;
  pan?: number;
  distance?: number;
  source: 'motion-contact' | 'manual-brief';
  track?: 'foley' | 'cinematicSfx';
}> {
  const seen = new Set<string>();
  const merged: Array<{
    type: string;
    localFrame: number;
    volume?: number;
    pan?: number;
    distance?: number;
    source: 'motion-contact' | 'manual-brief';
    track?: 'foley' | 'cinematicSfx';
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

  for (const csfx of cinematicSfx ?? []) {
    if (csfx.frame < 0 || csfx.frame >= durationFrames) {
      throw new Error(`Cinematic SFX "${csfx.id}" at frame ${csfx.frame} is outside shot duration ${durationFrames}`);
    }
    const key = `${csfx.id}@${csfx.frame}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push({
        type: csfx.id,
        localFrame: csfx.frame,
        volume: csfx.volume,
        pan: csfx.pan,
        distance: csfx.distance,
        source: 'manual-brief',
        track: 'cinematicSfx',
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
        track: 'foley',
      });
    }
  }

  merged.sort((a, b) => a.localFrame - b.localFrame);
  return merged;
}

function buildContinuousSpans(
  shots: CompiledShot[],
  track: 'ambience' | 'score',
  assets: Map<string, { id: string }>,
  rhythmicUnderscore = false,
): ContinuousAudioSpan[] {
  const spans: ContinuousAudioSpan[] = [];
  let activeId: string | null = null;
  let activeStart = 0;
  let activeEnd = 0;
  let activeChapter: string | undefined;

  const flush = () => {
    if (!activeId) return;
    const defaultVol = rhythmicUnderscore
      ? (track === 'ambience' ? 0.025 : 0.055)
      : (track === 'ambience' ? 0.35 : 0.42);
    spans.push({
      id: `${track}-${spans.length + 1}-${activeId}`,
      assetId: activeId,
      track,
      ...(activeChapter ? { chapterId: activeChapter } : {}),
      globalStartFrame: activeStart,
      globalEndFrame: activeEnd,
      volume: defaultVol,
      fadeInFrames: 15,
      fadeOutFrames: 15,
    });
    activeId = null;
  };

  for (const shot of shots) {
    const assetId = track === 'ambience' ? shot.audioCues?.ambience : shot.audioCues?.scoreMood;
    if (!assetId) {
      flush();
      continue;
    }
    if (!assets.has(assetId)) {
      throw new Error(
        `${track === 'ambience' ? 'Ambience' : 'Score/BGM'} asset "${assetId}" missing from audio registry (shot "${shot.id}").`,
      );
    }
    if (activeId === assetId) {
      activeEnd = Math.max(activeEnd, shot.globalEndFrame);
    } else {
      flush();
      activeId = assetId;
      activeStart = shot.globalStartFrame;
      activeEnd = shot.globalEndFrame;
      activeChapter = shot.chapterId;
    }
  }
  flush();
  return spans;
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
  const bgMap = new Map(visualRegistry.backgrounds.map((b) => [b.id, b]));
  const bgmMap = new Map(audioRegistry.bgm.map((b) => [b.id, b]));
  const ambienceMap = new Map(
    [...(audioRegistry.ambience ?? []), ...audioRegistry.bgm].map((a) => [a.id, a]),
  );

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
    track?: 'foley' | 'cinematicSfx';
    pan?: number;
    distance?: number;
    environment?: string;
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

    if (!visualRegistry.characters.some((c) => c.id === shot.character)) {
      throw new Error(`Character "${shot.character}" missing from visual registry`);
    }
    const bgEntry = bgMap.get(shot.background);
    if (!bgEntry) {
      throw new Error(`Background "${shot.background}" missing from visual registry`);
    }
    if (!visualRegistry.motions.some((m) => m.id === shot.motion)) {
      throw new Error(`Motion "${shot.motion}" missing from visual registry`);
    }
    if (!visualRegistry.expressions.some((e) => e.id === shot.expression)) {
      throw new Error(`Expression "${shot.expression}" missing from visual registry`);
    }

    for (const c of shot.characters ?? []) {
      if (!visualRegistry.characters.some((ch) => ch.id === c.id)) {
        throw new Error(`Extra character "${c.id}" missing from visual registry (shot "${shot.id}")`);
      }
      if (!visualRegistry.motions.some((m) => m.id === c.motion)) {
        throw new Error(`Extra character motion "${c.motion}" missing from visual registry`);
      }
    }
    for (const p of shot.props ?? []) {
      if (!visualRegistry.props.some((pr) => pr.id === p.id)) {
        throw new Error(`Prop "${p.id}" missing from visual registry (shot "${shot.id}")`);
      }
    }

    const expandedMotionScene = (() => {
      const ms = shot.motionScene;
      if (!ms?.recipeId || !Object.hasOwn(SCENE_RECIPES, ms.recipeId)) return ms;
      const overrides = Object.fromEntries(
        Object.entries(ms).filter(([, v]) => v !== undefined && (!Array.isArray(v) || v.length > 0)),
      );
      return {
        objects: [],
        cameraTrack: [],
        textCues: [],
        beats: [],
        motionEvents: [],
        ...resolveSceneRecipe(ms.recipeId as SceneRecipeId, ms.recipeParams, overrides, {
          width: sb.width,
          height: sb.height,
          durationFrames: shot.durationFrames,
          fps: sb.fps,
        }),
      };
    })();

    const resolvedSurface = shot.audioCues?.surface ?? bgEntry.surfaceType;
    const motionContacts = contactExtractor({
      motion: shot.motion,
      durationFrames: shot.durationFrames,
      fps: sb.fps,
      seed: shotSeed,
      ...(resolvedSurface ? { surface: resolvedSurface } : {}),
      ...(shot.interaction
        ? {
            interaction: {
              targetPropId: shot.interaction.targetPropId,
              action: shot.interaction.action,
            },
          }
        : {}),
      ...(expandedMotionScene ? { motionScene: expandedMotionScene } : {}),
      ...(sb.motionTimeline ? { motionTimeline: sb.motionTimeline } : {}),
      shotGlobalStartFrame: globalStartFrame,
    });

    const sfxMapper = options.motionSfxMapper ?? mapMotionEventMarkersToSfx;
    const motionSfxEvents =
      expandedMotionScene?.motionEvents?.length
        ? sfxMapper(expandedMotionScene.motionEvents, {
            fps: sb.fps,
            audioRegistry,
          })
        : [];

    const motionCinematicSfx = motionSfxEvents.map((m) => ({
      id: m.type,
      frame: m.frame,
      volume: m.volume ?? 0.65,
      ...(m.pan !== undefined ? { pan: m.pan } : {}),
    }));

    const mergedEvents = mergeContactEvents(
      motionContacts,
      shot.manualEvents,
      [...(shot.audioCues?.cinematicSfx ?? []), ...motionCinematicSfx],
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
        track: ev.track,
        pan: ev.pan ?? sfxAsset.spatialDefault?.pan,
        distance: ev.distance ?? sfxAsset.spatialDefault?.distance,
        environment: shot.background,
      });
    }

    const prelap = shot.editing?.audioPrelapFrames ?? 0;
    const isJOrLCut = Boolean(prelap > 0 || shot.editing?.voiceCarryToShotIds?.length);
    const captions: CompiledCaptionToken[] = [];

    if (!isJOrLCut) {
      for (const cap of shot.captions) {
        const startFrame = Math.min(shot.durationFrames - 1, msToFrame(cap.startMs, sb.fps));
        const endFrame = Math.min(
          shot.durationFrames,
          Math.max(startFrame + 1, msToFrame(cap.endMs, sb.fps)),
        );
        captions.push({
          ...cap,
          startFrame,
          endFrame,
          globalStartFrame: globalStartFrame + startFrame,
          globalEndFrame: globalStartFrame + endFrame,
        });
      }
    }

    if (shot.voPath) {
      const voStart = Math.max(0, globalStartFrame + shot.padStartFrames - prelap);
      const hasTrimBounds =
        shot.voSourceStartMs !== undefined && shot.voSourceEndMs !== undefined;
      const trimmedFrames = hasTrimBounds
        ? Math.max(1, durationMsToFrames(shot.voSourceEndMs! - shot.voSourceStartMs!, sb.fps))
        : Math.max(1, shot.durationFrames - shot.padStartFrames - shot.padEndFrames);
      voSpans.push({
        shotId: shot.id,
        audioPath: shot.voPath,
        globalStartFrame: voStart,
        globalEndFrame: voStart + trimmedFrames,
        durationFrames: trimmedFrames,
        ...(shot.voSourceStartMs !== undefined ? { sourceStartMs: shot.voSourceStartMs } : {}),
        ...(shot.voSourceEndMs !== undefined ? { sourceEndMs: shot.voSourceEndMs } : {}),
        ...(shot.speakerId ? { speakerId: shot.speakerId } : {}),
        track: shot.role === 'dialogue' ? 'dialogue' : 'narration',
      });
    }

    compiledShots.push({
      id: shot.id,
      index: i,
      ...(shot.chapterId ? { chapterId: shot.chapterId } : {}),
      ...(shot.chapterTitle ? { chapterTitle: shot.chapterTitle } : {}),
      ...(shot.sceneId ? { sceneId: shot.sceneId } : {}),
      ...(shot.narrativePurpose ? { narrativePurpose: shot.narrativePurpose } : {}),
      localDurationFrames: shot.durationFrames,
      globalStartFrame,
      globalEndFrame,
      transitionIn: shot.transitionIn,
      background: shot.background,
      character: shot.character,
      motion: shot.motion,
      expression: shot.expression,
      ...(shot.characters ? { characters: shot.characters } : {}),
      ...(shot.props ? { props: shot.props } : {}),
      ...(shot.interaction ? { interaction: shot.interaction } : {}),
      ...(shot.lighting ? { lighting: shot.lighting } : {}),
      ...(shot.vfx ? { vfx: shot.vfx } : {}),
      ...(shot.audioCues ? { audioCues: shot.audioCues } : {}),
      ...(shot.entryState ? { entryState: shot.entryState } : {}),
      ...(shot.exitState ? { exitState: shot.exitState } : {}),
      camera: shot.camera,
      ...(shot.editing ? { editing: shot.editing } : {}),
      ...(shot.cosmicScene ? { cosmicScene: shot.cosmicScene } : {}),
      ...(expandedMotionScene ? { motionScene: expandedMotionScene } : {}),
      seed: shotSeed,
      captions,
      contactEvents,
    });

    cursorFrame = globalEndFrame;
  }

  const totalFrames = cursorFrame;

  // Clamp VO spans to timeline totalFrames and route J-cut / L-cut captions to covering shots.
  for (const span of voSpans) {
    if (span.globalEndFrame > totalFrames) {
      span.globalEndFrame = totalFrames;
      span.durationFrames = Math.max(1, span.globalEndFrame - span.globalStartFrame);
    }
  }

  for (let i = 0; i < sb.shots.length; i++) {
    const shot = sb.shots[i];
    const prelap = shot.editing?.audioPrelapFrames ?? 0;
    const isJOrLCut = Boolean(prelap > 0 || shot.editing?.voiceCarryToShotIds?.length);
    if (!isJOrLCut || shot.captions.length === 0) continue;

    const ownerShot = compiledShots[i];
    const voAnchorFrame = Math.max(0, ownerShot.globalStartFrame + shot.padStartFrames - prelap);
    const padMs = frameToMs(shot.padStartFrames, sb.fps);
    for (const cap of shot.captions) {
      const relStartMs = Math.max(0, cap.startMs - padMs);
      const relEndMs = Math.max(relStartMs + 1, cap.endMs - padMs);
      const absStart = Math.min(totalFrames - 1, voAnchorFrame + msToFrame(relStartMs, sb.fps));
      const absEnd = Math.min(totalFrames, Math.max(absStart + 1, voAnchorFrame + msToFrame(relEndMs, sb.fps)));
      const midFrame = Math.floor((absStart + absEnd) / 2);
      const targetShot =
        compiledShots.find((cs) => midFrame >= cs.globalStartFrame && midFrame < cs.globalEndFrame) ??
        ownerShot;
      const clampedGlobalStart = Math.max(
        targetShot.globalStartFrame,
        Math.min(targetShot.globalEndFrame - 1, absStart),
      );
      const clampedGlobalEnd = Math.min(
        targetShot.globalEndFrame,
        Math.max(clampedGlobalStart + 1, absEnd),
      );
      const localStart = clampedGlobalStart - targetShot.globalStartFrame;
      const localEnd = clampedGlobalEnd - targetShot.globalStartFrame;
      const shotOffsetMs = frameToMs(targetShot.globalStartFrame, sb.fps);
      const tokenStartMs = Math.max(0, frameToMs(clampedGlobalStart, sb.fps) - shotOffsetMs);
      const tokenEndMs = Math.max(tokenStartMs + 1, frameToMs(clampedGlobalEnd, sb.fps) - shotOffsetMs);
      targetShot.captions.push({
        ...cap,
        startMs: tokenStartMs,
        endMs: tokenEndMs,
        timestampMs: cap.timestampMs !== null ? tokenStartMs : null,
        startFrame: localStart,
        endFrame: localEnd,
        globalStartFrame: clampedGlobalStart,
        globalEndFrame: clampedGlobalEnd,
      });
    }
  }
  for (const cs of compiledShots) {
    if (cs.captions.length > 1) {
      cs.captions.sort((a, b) => a.globalStartFrame - b.globalStartFrame);
    }
  }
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
    ...(entry.track ? { track: entry.track } : {}),
    ...(entry.pan !== undefined || entry.distance !== undefined
      ? {
          spatial: {
            pan: entry.pan ?? 0,
            distance: entry.distance ?? 1,
            ...(entry.environment ? { environment: entry.environment } : {}),
          },
        }
      : {}),
  }));

  const hasRhythmic = Boolean(sb.rhythmicAudio);
  const ambienceSpans = buildContinuousSpans(compiledShots, 'ambience', ambienceMap, hasRhythmic);
  const scoreSpans = buildContinuousSpans(compiledShots, 'score', bgmMap, hasRhythmic);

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
    ...(sb.captionMode ? { captionMode: sb.captionMode } : {}),
    ...(sb.qualityProfile ? { qualityProfile: sb.qualityProfile } : {}),
    ...(sb.showProgressBar !== undefined ? { showProgressBar: sb.showProgressBar } : {}),
    ...(sb.showTitleBanner !== undefined ? { showTitleBanner: sb.showTitleBanner } : {}),
    visibilityPolicy:
      sb.visibilityPolicy ?? sb.motionTimeline?.visibilityPolicy ?? DEFAULT_PRODUCTION_VISIBILITY_POLICY,
    ...(sb.motionTimeline ? { motionTimeline: sb.motionTimeline } : {}),
    ...(sb.rhythmicAudio ? { rhythmicAudio: sb.rhythmicAudio } : {}),
    shots: compiledShots,
    voSpans,
    sfxCues,
    ...(ambienceSpans.length > 0 ? { ambienceSpans } : {}),
    ...(scoreSpans.length > 0 ? { scoreSpans } : {}),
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
