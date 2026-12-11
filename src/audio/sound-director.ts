import { createHash } from 'node:crypto';
import type { Brief } from '../../contracts/brief.schema.ts';
import type { AudioMixPreset, SfxCue } from '../../contracts/audio.schema.ts';
import type { AudioRegistry } from '../../contracts/registry.schema.ts';
import type { CompiledShot, CompiledTimeline, ContinuousAudioSpan } from '../../contracts/timeline.schema.ts';
import { AUDIO_MIX_PRESETS } from './mix/audio-presets.ts';

export type SoundCategory =
  | 'foreground'
  | 'character'
  | 'transition'
  | 'scientific'
  | 'ui-typography'
  | 'atmospheric';

export type MusicSection = 'intro' | 'explanation' | 'build-up' | 'tension' | 'climax' | 'resolution';

export interface DirectedAudioEvent {
  id: string;
  shotId: string;
  globalFrame: number;
  timeSec: number;
  category: SoundCategory;
  assetId: string;
  semanticTrigger: string;
  pan: number;
  volume: number;
  source: 'authored' | 'sound-director';
}

export interface MusicSegment {
  shotId: string;
  section: MusicSection;
  assetId: string;
  volume: number;
  startSec: number;
  endSec: number;
}

export interface SoundDirectionResult {
  timeline: CompiledTimeline;
  preset: AudioMixPreset;
  sfxTimeline: DirectedAudioEvent[];
  musicArc: MusicSegment[];
  summary: {
    totalSfxCount: number;
    authoredSfxCount: number;
    directedSfxCount: number;
    byCategory: Record<SoundCategory, number>;
    bgmPresent: boolean;
    bgmAssets: string[];
    ambiencePresent: boolean;
  };
}

function deterministicPick<T>(seedKey: string, options: readonly T[]): T {
  const hash = createHash('sha256').update(seedKey).digest().readUInt32LE(0);
  return options[hash % options.length];
}

function inferMusicMoodForShot(
  shot: CompiledShot,
  briefShot: Brief['shots'][number] | undefined,
  index: number,
  total: number,
  availableBgmIds: Set<string>,
): { section: MusicSection; assetId: string; gainMult: number } {
  const text = `${briefShot?.dialogueText ?? ''} ${briefShot?.narrativePurpose ?? ''} ${shot.id}`.toLowerCase();
  const pickIfRegistered = (preferred: string, fallback = 'cosmic-curiosity-bed') =>
    availableBgmIds.has(preferred) ? preferred : fallback;

  if (index === 0) {
    const useMystery = /bí ẩn|giả thuyết|nếu|hành tinh cổ|tại sao|điều gì/.test(text);
    return {
      section: 'intro',
      assetId: pickIfRegistered(useMystery ? 'cosmic-curiosity-bed' : 'cosmic-curiosity-bed'),
      gainMult: 1.0,
    };
  }
  if (index === total - 1) {
    const useOutro = /vậy nên|bình minh|kết quả|cuối cùng|quá khứ|hôm nay/.test(text);
    return {
      section: 'resolution',
      assetId: pickIfRegistered(useOutro ? 'cosmic-curiosity-bed' : 'cosmic-curiosity-bed'),
      gainMult: 1.06,
    };
  }
  if (index === total - 2 || /va chạm|hố|bóng đổ|nhiễu|nguy|cực đại|loe sáng|climax/.test(text)) {
    return {
      section: index === total - 2 ? 'climax' : 'tension',
      assetId: pickIfRegistered('cosmic-curiosity-bed'),
      gainMult: 1.12,
    };
  }
  if (index >= Math.floor(total / 2)) {
    return {
      section: 'build-up',
      assetId: pickIfRegistered('cosmic-curiosity-bed'),
      gainMult: 1.04,
    };
  }
  return {
    section: 'explanation',
    assetId: pickIfRegistered('cosmic-curiosity-bed'),
    gainMult: 0.94,
  };
}

function panFromX(x: number | undefined, width: number): number {
  if (x === undefined || !Number.isFinite(x)) return 0;
  const normalized = ((x / Math.max(1, width)) - 0.5) * 0.9;
  return Number(Math.max(-0.45, Math.min(0.45, normalized)).toFixed(2));
}

export function applySoundDirection(input: {
  timeline: CompiledTimeline;
  brief?: Brief;
  registry: AudioRegistry;
  preset: AudioMixPreset;
  seed?: number;
  preferredBgmAssetId?: string;
}): SoundDirectionResult {
  const { timeline, brief, registry, preset, preferredBgmAssetId } = input;
  const seed = input.seed ?? brief?.seed ?? 13;
  const presetCfg = AUDIO_MIX_PRESETS[preset];
  const fps = timeline.fps;
  const msToFrames = (ms: number) => Math.max(1, Math.round((ms * fps) / 1000));
  const minGlobalGapFrames = msToFrames(450);
  const whooshCooldownFrames = msToFrames(3000);
  const popCooldownFrames = msToFrames(1200);
  const sfxMap = new Map(registry.sfx.map((s) => [s.id, s]));
  const bgmIds = new Set(registry.bgm.map((b) => b.id));
  const briefShotMap = new Map((brief?.shots ?? []).map((s) => [s.id, s]));

  // Keep original timeline intact when using original-soft baseline without autoSoundDirection
  const baseTimeline: CompiledTimeline = structuredClone(timeline);
  const pockets = baseTimeline.rhythmicAudio?.breathPockets ?? [];
  const pocketRanges = pockets.map((p) => {
    const cutShot = baseTimeline.shots.find((s) => s.id === p.beforeShotId);
    const endFrame = cutShot?.globalStartFrame ?? 0;
    return {
      startFrame: Math.max(0, endFrame - msToFrames(p.durationMs)),
      endFrame: endFrame + msToFrames(p.releaseMs),
    };
  });
  const inPocket = (frame: number) => pocketRanges.some((r) => frame >= r.startFrame && frame <= r.endFrame);

  // 1. Background Music Intelligence & Ambience Continuity
  const musicArc: MusicSegment[] = [];
  let nextScoreSpans = baseTimeline.scoreSpans ?? [];
  let nextAmbienceSpans = baseTimeline.ambienceSpans ?? [];

  if (presetCfg.autoSoundDirection) {
    nextScoreSpans = baseTimeline.shots.map((shot, idx) => {
      const bShot = briefShotMap.get(shot.id);
      const mood = inferMusicMoodForShot(shot, bShot, idx, baseTimeline.shots.length, bgmIds);
      const existingId = shot.audioCues?.scoreMood;
      const chosenId =
        preferredBgmAssetId && bgmIds.has(preferredBgmAssetId)
          ? preferredBgmAssetId
          : existingId && bgmIds.has(existingId)
            ? existingId
            : mood.assetId;
      const vol = Number(Math.min(0.95, presetCfg.scoreGain * mood.gainMult).toFixed(4));
      musicArc.push({
        shotId: shot.id,
        section: mood.section,
        assetId: chosenId,
        volume: vol,
        startSec: Number((shot.globalStartFrame / fps).toFixed(2)),
        endSec: Number((shot.globalEndFrame / fps).toFixed(2)),
      });
      return {
        id: `directed-score-${idx + 1}-${chosenId}`,
        assetId: chosenId,
        track: 'score',
        ...(shot.chapterId ? { chapterId: shot.chapterId } : {}),
        globalStartFrame: shot.globalStartFrame,
        globalEndFrame: shot.globalEndFrame,
        volume: vol,
        fadeInFrames: idx === 0 ? 15 : 8,
        fadeOutFrames: idx === baseTimeline.shots.length - 1 ? 28 : 8,
      } satisfies ContinuousAudioSpan;
    });

    const hasAmbience = nextAmbienceSpans.length > 0;
    if (!hasAmbience && registry.ambience.some((a) => a.id === 'deep-space-bed')) {
      nextAmbienceSpans = [
        {
          id: 'directed-ambience-1-deep-space-bed',
          assetId: 'deep-space-bed',
          track: 'ambience',
          globalStartFrame: 0,
          globalEndFrame: baseTimeline.totalFrames,
          volume: presetCfg.ambienceGain,
          fadeInFrames: 12,
          fadeOutFrames: 24,
        },
      ];
    } else {
      nextAmbienceSpans = nextAmbienceSpans.map((sp) => ({
        ...sp,
        volume: presetCfg.ambienceGain,
      }));
    }
  } else {
    for (const sp of nextScoreSpans) {
      musicArc.push({
        shotId: sp.id,
        section: 'explanation',
        assetId: sp.assetId,
        volume: sp.volume,
        startSec: Number((sp.globalStartFrame / fps).toFixed(2)),
        endSec: Number((sp.globalEndFrame / fps).toFixed(2)),
      });
    }
  }

  // 2. Semantic SFX Collection (authored cues preserved + directed semantic events)
  const authoredEvents: DirectedAudioEvent[] = baseTimeline.sfxCues.map((cue) => ({
    id: cue.id,
    shotId: cue.shotId,
    globalFrame: cue.globalFrame,
    timeSec: Number((cue.globalFrame / fps).toFixed(2)),
    category: cue.source === 'motion-contact' ? 'character' : 'foreground',
    assetId: cue.sfxAssetId,
    semanticTrigger: cue.sfxAssetId.startsWith('tomhung-hook-') ? 'hook:signature-impact' : `authored:${cue.type}`,
    pan: cue.spatial?.pan ?? 0,
    volume: preset === 'original-soft'
      ? cue.volume
      : cue.sfxAssetId.startsWith('tomhung-hook-')
        ? Number(Math.min(0.25, cue.volume * 0.8 * presetCfg.sfxGainScale).toFixed(3))
        : Number(Math.min(0.28, Math.max(0.11, cue.volume * 0.45 * presetCfg.sfxGainScale)).toFixed(3)),
    source: 'authored',
  }));

  if (!presetCfg.autoSoundDirection) {
    const byCat: Record<SoundCategory, number> = {
      foreground: 0,
      character: 0,
      transition: 0,
      scientific: 0,
      'ui-typography': 0,
      atmospheric: 0,
    };
    for (const e of authoredEvents) byCat[e.category]++;
    return {
      timeline: baseTimeline,
      preset,
      sfxTimeline: authoredEvents,
      musicArc,
      summary: {
        totalSfxCount: authoredEvents.length,
        authoredSfxCount: authoredEvents.length,
        directedSfxCount: 0,
        byCategory: byCat,
        bgmPresent: nextScoreSpans.length > 0,
        bgmAssets: [...new Set(nextScoreSpans.map((s) => s.assetId))],
        ambiencePresent: nextAmbienceSpans.length > 0,
      },
    };
  }

  const candidateEvents: Omit<DirectedAudioEvent, 'source'>[] = [];
  const totalShots = baseTimeline.shots.length;

  for (const [shotIdx, shot] of baseTimeline.shots.entries()) {
    const durFrames = shot.localDurationFrames;
    const ms = shot.motionScene;
    const camPreset = ms?.cameraDirector?.preset ?? shot.camera;
    const objs = ms?.objects ?? [];

    // Transition / Camera Sweep (skip shot 0 if already has authored arrival, skip pocket frames)
    if (shotIdx > 0 && !inPocket(shot.globalStartFrame)) {
      const transType = shot.transitionIn?.type ?? 'cut';
      const isZoomOrPan =
        camPreset === 'pullback-reveal' ||
        camPreset === 'slow-push-in' ||
        camPreset === 'macro-reveal' ||
        camPreset === 'horizontal-pan' ||
        camPreset === 'vertical-pan' ||
        camPreset === 'parallax-drift' ||
        transType === 'aperture-clip' ||
        transType === 'camera-zoom';

      if (isZoomOrPan) {
        const assetId = deterministicPick(
          `${seed}:${shot.id}:cam`,
          sfxMap.has('cosmic-sweep-wide') ? (['cosmic-sweep-wide', 'cosmic-whoosh'] as const) : (['cosmic-whoosh'] as const),
        );
        candidateEvents.push({
          id: `dir-cam-${shot.id}`,
          shotId: shot.id,
          globalFrame: shot.globalStartFrame + 2,
          timeSec: Number(((shot.globalStartFrame + 2) / fps).toFixed(2)),
          category: 'transition',
          assetId,
          semanticTrigger: `camera:${camPreset}/transition:${transType}`,
          pan: camPreset === 'horizontal-pan' ? -0.25 : 0,
          volume: Number(Math.min(0.26, 0.13 * presetCfg.sfxGainScale).toFixed(3)),
        });
      }
    }

    // Hook arrival / Riser before Climax or Payoff
    if (shotIdx === 0) {
      candidateEvents.push({
        id: `dir-hook-impact-${shot.id}`,
        shotId: shot.id,
        globalFrame: Math.max(0, shot.globalStartFrame + 4),
        timeSec: Number((Math.max(0, shot.globalStartFrame + 4) / fps).toFixed(2)),
        category: 'atmospheric',
        assetId: sfxMap.has('cosmic-impact-soft') ? 'cosmic-impact-soft' : 'cosmic-whoosh',
        semanticTrigger: 'hook:opening-establish',
        pan: 0,
        volume: Number(Math.min(0.30, 0.16 * presetCfg.sfxGainScale).toFixed(3)),
      });
    } else if (shotIdx === totalShots - 2 && durFrames > 48 && sfxMap.has('cosmic-riser')) {
      const f = shot.globalEndFrame - msToFrames(1600);
      if (f > shot.globalStartFrame + 8 && !inPocket(f)) {
        candidateEvents.push({
          id: `dir-climax-riser-${shot.id}`,
          shotId: shot.id,
          globalFrame: f,
          timeSec: Number((f / fps).toFixed(2)),
          category: 'atmospheric',
          assetId: 'cosmic-riser',
          semanticTrigger: 'narrative:pre-payoff-riser',
          pan: 0,
          volume: Number(Math.min(0.24, 0.12 * presetCfg.sfxGainScale).toFixed(3)),
        });
      }
    } else if (shotIdx === totalShots - 1 && !inPocket(shot.globalStartFrame + 6)) {
      candidateEvents.push({
        id: `dir-payoff-resolve-${shot.id}`,
        shotId: shot.id,
        globalFrame: shot.globalStartFrame + 6,
        timeSec: Number(((shot.globalStartFrame + 6) / fps).toFixed(2)),
        category: 'foreground',
        assetId: sfxMap.has('cosmic-orbit-chime') ? 'cosmic-orbit-chime' : 'success',
        semanticTrigger: 'narrative:payoff-resolution',
        pan: 0,
        volume: Number(Math.min(0.28, 0.15 * presetCfg.sfxGainScale).toFixed(3)),
      });
    }

    // Character Acting SFX (TomHưng object inside motionScene.objects[])
    const tomObj = objs.find((o) => o.kind === 'tomhung-cosmic-v1');
    const tomState = tomObj?.tomhungStates?.[0];
    if (tomObj && tomState) {
      const actFrame = shot.globalStartFrame + Math.min(Math.round(durFrames * 0.28), msToFrames(1200));
      const pan = panFromX(tomObj.position?.x, baseTimeline.width);
      let charAsset = 'tomhung-appear';
      if (tomState.motion === 'surprise' || tomState.emotion === 'surprised') charAsset = 'tomhung-surprise';
      else if (tomState.motion === 'brand-signature' || tomState.motion === 'celebrate') charAsset = 'tomhung-brand-signature';
      else if (tomState.motion === 'fly' || tomState.motion === 'follow-object') charAsset = 'tomhung-flyby';
      else if (tomState.motion === 'point-right' || tomState.motion === 'point-left' || tomState.motion === 'point-up') charAsset = 'tomhung-science-reveal';
      if (sfxMap.has(charAsset)) {
        candidateEvents.push({
          id: `dir-char-${shot.id}`,
          shotId: shot.id,
          globalFrame: actFrame,
          timeSec: Number((actFrame / fps).toFixed(2)),
          category: 'character',
          assetId: charAsset,
          semanticTrigger: `character:${tomState.motion}`,
          pan,
          volume: Number(Math.min(0.26, 0.14 * presetCfg.sfxGainScale).toFixed(3)),
        });
      }
    }

    // Scientific Visualization & Object Events (light rays, orbits, charts, rings, impacts)
    for (const [oIdx, obj] of objs.entries()) {
      if (obj.kind === 'tomhung-cosmic-v1') continue;
      const appearFrame = shot.globalStartFrame + Math.min(durFrames - 8, msToFrames(450 + oIdx * 380));
      const pan = panFromX(obj.position?.x, baseTimeline.width);

      if (obj.kind === 'photon-stream' && sfxMap.has('cosmic-energy-pulse')) {
        candidateEvents.push({
          id: `dir-sci-${shot.id}-${obj.id}`,
          shotId: shot.id,
          globalFrame: appearFrame,
          timeSec: Number((appearFrame / fps).toFixed(2)),
          category: 'scientific',
          assetId: 'cosmic-energy-pulse',
          semanticTrigger: `object:photon-stream:${obj.id}`,
          pan,
          volume: Number(Math.min(0.28, 0.15 * presetCfg.sfxGainScale).toFixed(3)),
        });
      } else if ((obj.kind === 'orbit-ring' || obj.kind === 'galaxy' || obj.kind === 'moon' || obj.kind === 'saturn') && oIdx <= 1) {
        const assetId = deterministicPick(
          `${seed}:${shot.id}:${obj.id}`,
          ['cosmic-orbit-chime', 'cosmic-scale-ping'] as const,
        );
        candidateEvents.push({
          id: `dir-sci-${shot.id}-${obj.id}`,
          shotId: shot.id,
          globalFrame: appearFrame,
          timeSec: Number((appearFrame / fps).toFixed(2)),
          category: 'scientific',
          assetId,
          semanticTrigger: `object:${obj.kind}:${obj.id}`,
          pan,
          volume: Number(Math.min(0.25, 0.13 * presetCfg.sfxGainScale).toFixed(3)),
        });
      } else if ((obj.kind === 'diagram-graph' || obj.kind === 'clock-dial' || obj.kind === 'surface-marker') && sfxMap.has('cosmic-digital-tick')) {
        candidateEvents.push({
          id: `dir-sci-${shot.id}-${obj.id}`,
          shotId: shot.id,
          globalFrame: appearFrame,
          timeSec: Number((appearFrame / fps).toFixed(2)),
          category: 'scientific',
          assetId: 'cosmic-digital-tick',
          semanticTrigger: `measurement:${obj.kind}:${obj.id}`,
          pan,
          volume: Number(Math.min(0.26, 0.14 * presetCfg.sfxGainScale).toFixed(3)),
        });
      }
    }

    // Typography / Metric Cue Accents (distinct from spoken karaoke words — only hero headline/data reveal cues)
    const cues = (ms?.textCues ?? []).filter(({ id }) => !id.startsWith('hook-title-'));
    for (const [cIdx, cue] of cues.entries()) {
      if (cIdx > 1) break;
      const cueFrame = shot.globalStartFrame + (cue.startFrame ?? msToFrames(600)) + 2;
      if (cueFrame >= shot.globalEndFrame - 6) continue;
      const isData = cue.role === 'data-value' || /\d/.test(cue.text);
      const assetId = isData
        ? (sfxMap.has('cosmic-digital-tick') ? 'cosmic-digital-tick' : 'cosmic-scale-ping')
        : 'cosmic-pop';
      candidateEvents.push({
        id: `dir-ui-${shot.id}-${cue.id}`,
        shotId: shot.id,
        globalFrame: cueFrame,
        timeSec: Number((cueFrame / fps).toFixed(2)),
        category: 'ui-typography',
        assetId,
        semanticTrigger: `typography:${cue.role ?? 'callout'}:${cue.text.slice(0, 24)}`,
        pan: panFromX(cue.x, baseTimeline.width),
        volume: Number(Math.min(0.24, 0.12 * presetCfg.sfxGainScale).toFixed(3)),
      });
    }
  }

  // Merge authored + candidate cues deterministically, enforcing cooldowns, non-collision, and zero 3x repeat
  const finalTimelineEvents: DirectedAudioEvent[] = [...authoredEvents];
  let lastAcceptedFrame = -Infinity;
  let lastWhooshFrame = -Infinity;
  let lastPopTickFrame = -Infinity;
  let prevAsset1 = '';
  let prevAsset2 = '';

  const occupiedFrames = authoredEvents.map((e) => e.globalFrame);
  const priorityOrder: Record<SoundCategory, number> = {
    foreground: 0,
    atmospheric: 1,
    scientific: 2,
    character: 3,
    transition: 4,
    'ui-typography': 5,
  };

  candidateEvents.sort(
    (a, b) => a.globalFrame - b.globalFrame || priorityOrder[a.category] - priorityOrder[b.category],
  );

  for (const cand of candidateEvents) {
    if (!sfxMap.has(cand.assetId)) continue;
    if (inPocket(cand.globalFrame)) continue;
    if (occupiedFrames.some((f) => Math.abs(f - cand.globalFrame) < minGlobalGapFrames)) continue;
    if (cand.globalFrame - lastAcceptedFrame < minGlobalGapFrames) continue;

    const isWhoosh = cand.assetId.includes('whoosh') || cand.assetId.includes('sweep');
    const isPopTick = cand.assetId === 'cosmic-pop' || cand.assetId === 'cosmic-digital-tick';
    if (isWhoosh && cand.globalFrame - lastWhooshFrame < whooshCooldownFrames) continue;
    if (isPopTick && cand.globalFrame - lastPopTickFrame < popCooldownFrames) continue;
    if (cand.assetId === prevAsset1 && cand.assetId === prevAsset2) continue;

    finalTimelineEvents.push({ ...cand, source: 'sound-director' });
    occupiedFrames.push(cand.globalFrame);
    lastAcceptedFrame = cand.globalFrame;
    if (isWhoosh) lastWhooshFrame = cand.globalFrame;
    if (isPopTick) lastPopTickFrame = cand.globalFrame;
    prevAsset2 = prevAsset1;
    prevAsset1 = cand.assetId;
  }

  finalTimelineEvents.sort((a, b) => a.globalFrame - b.globalFrame);

  const directedSfxCues: SfxCue[] = finalTimelineEvents.map((ev) => {
    const asset = sfxMap.get(ev.assetId);
    const durFrames = asset ? Math.max(2, Math.round((asset.durationMs * fps) / 1000)) : 12;
    return {
      id: ev.id,
      type: ev.semanticTrigger,
      sfxAssetId: ev.assetId,
      shotId: ev.shotId,
      localFrame: Math.max(
        0,
        ev.globalFrame - (baseTimeline.shots.find((s) => s.id === ev.shotId)?.globalStartFrame ?? 0),
      ),
      globalFrame: ev.globalFrame,
      durationFrames: Math.max(1, Math.min(durFrames, baseTimeline.totalFrames - ev.globalFrame)),
      volume: ev.volume,
      source: ev.source === 'authored' ? 'manual-brief' : 'manual-brief',
      track: 'cinematicSfx',
      spatial: { pan: ev.pan, distance: 1 },
    };
  });

  // Preserve original motion-contact track metadata on originally authored motion cues
  const origMotionCues = new Map(
    baseTimeline.sfxCues.filter((c) => c.source === 'motion-contact').map((c) => [c.id, c]),
  );
  for (const cue of directedSfxCues) {
    const orig = origMotionCues.get(cue.id);
    if (orig) {
      cue.source = 'motion-contact';
      cue.track = orig.track;
    }
  }

  const directedTimeline: CompiledTimeline = {
    ...baseTimeline,
    scoreSpans: nextScoreSpans,
    ambienceSpans: nextAmbienceSpans,
    sfxCues: directedSfxCues,
    ducking: {
      baseGain: presetCfg.ducking.baseGain,
      duckedGain: presetCfg.ducking.duckedGain,
      attackFrames: presetCfg.ducking.attackFrames,
      releaseFrames: presetCfg.ducking.releaseFrames,
    },
    rhythmicAudio: {
      masteringPreset: baseTimeline.rhythmicAudio?.masteringPreset ?? presetCfg.masteringPreset,
      audioMixPreset: preset,
      autoSoundDirection: true,
      maxSfxGainDb: presetCfg.maxSfxGainDb,
      minVoHeadroomDb: presetCfg.minVoHeadroomDb,
      breathPockets: baseTimeline.rhythmicAudio?.breathPockets ?? [],
      semanticCues: baseTimeline.rhythmicAudio?.semanticCues ?? [],
    },
  };

  const byCat: Record<SoundCategory, number> = {
    foreground: 0,
    character: 0,
    transition: 0,
    scientific: 0,
    'ui-typography': 0,
    atmospheric: 0,
  };
  for (const e of finalTimelineEvents) byCat[e.category]++;

  return {
    timeline: directedTimeline,
    preset,
    sfxTimeline: finalTimelineEvents,
    musicArc,
    summary: {
      totalSfxCount: finalTimelineEvents.length,
      authoredSfxCount: authoredEvents.length,
      directedSfxCount: finalTimelineEvents.length - authoredEvents.length,
      byCategory: byCat,
      bgmPresent: nextScoreSpans.length > 0,
      bgmAssets: [...new Set(nextScoreSpans.map((s) => s.assetId))],
      ambiencePresent: nextAmbienceSpans.length > 0,
    },
  };
}
