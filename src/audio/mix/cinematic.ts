import { createHash } from 'node:crypto';
import type { AudioTrackName, SpatialHint } from '../../../contracts/audio.schema.ts';
import type { CompiledTimeline, ContinuousAudioSpan } from '../../../contracts/timeline.schema.ts';
import type { AudioMixPresetConfig } from './audio-presets.ts';
import { computeDuckingGain } from './ducking.ts';
import { breathPocketFilter, buildRhythmicAudioAdjustments, type BreathPocket } from './rhythmic-schedule.ts';
import {
  masterSampleRate, publicAudioPath, reverbPresets, resolveReverbPreset, type CinematicAudioRegistry, type ReverbPreset,
} from './sound-library.ts';

export { masterSampleRate, publicAudioPath } from './sound-library.ts';

export const cinematicTracks = ['narration', 'dialogue', 'foley', 'ambience', 'score', 'cinematicSfx'] as const;
export const voiceTracks = new Set<AudioTrackName>(['narration', 'dialogue']);

export type MixClip = {
  filename: string;
  start: number;
  end: number;
  gain: number;
  sourceStart?: number;
  loop?: boolean;
  fadeIn?: number;
  fadeOut?: number;
  reverse?: boolean;
  lowpassHz?: number;
  trimStart?: number;
  spatial?: Pick<SpatialHint, 'pan' | 'distance'>;
  reverb?: { preset: ReverbPreset; dryLength: number };
};

function continuity(spans: ContinuousAudioSpan[]) {
  const merged: ContinuousAudioSpan[] = [];
  for (const span of [...spans].sort((a, b) => a.globalStartFrame - b.globalStartFrame)) {
    const prior = merged.at(-1);
    if (prior && prior.assetId === span.assetId && prior.volume === span.volume && prior.globalEndFrame >= span.globalStartFrame) {
      if (span.globalEndFrame >= prior.globalEndFrame) {
        prior.globalEndFrame = span.globalEndFrame;
        prior.fadeOutFrames = span.fadeOutFrames;
      }
    } else {
      merged.push({ ...span });
    }
  }
  return merged;
}

export function buildCinematicPlan(timeline: CompiledTimeline, registry: CinematicAudioRegistry, publicDir: string) {
  const samplesPerFrame = masterSampleRate / timeline.fps;
  if (!Number.isInteger(samplesPerFrame) || samplesPerFrame <= 0) {
    throw new Error(`Timeline fps must divide the ${masterSampleRate} Hz sample rate: ${timeline.fps}`);
  }
  const totalSamples = timeline.totalFrames * samplesPerFrame;
  const rhythmic = buildRhythmicAudioAdjustments(timeline, registry, publicDir);
  const samples = (frames: number) => frames * samplesPerFrame;
  const tracks: Record<AudioTrackName, MixClip[]> = {
    narration: [], dialogue: [], foley: [], ambience: [], score: [], cinematicSfx: [],
  };
  const shots = new Map(timeline.shots.map((shot) => [shot.id, shot]));
  const effects = new Map(registry.sfx.map((asset) => [asset.id, asset]));
  const nextTake = new Map<string, number>();
  const loops = new Set<string>();
  const sfxTakes = [];
  const spokenShots = new Set(timeline.voSpans.map(({ shotId }) => shotId));
  const scoreSilences = timeline.timingSource === 'aligned-vo'
    ? timeline.shots.filter((shot) => !spokenShots.has(shot.id) && shot.audioCues?.ambience && !shot.audioCues.scoreMood)
    : [];

  for (const vo of timeline.voSpans) {
    if (vo.track && !voiceTracks.has(vo.track)) throw new Error(`Invalid VO track on shot ${vo.shotId}: ${vo.track}`);
    const track = vo.track === 'dialogue' ? 'dialogue' : 'narration';
    const start = samples(vo.globalStartFrame);
    const sourceStart = (vo.sourceStartMs ?? 0) * (masterSampleRate / 1_000);
    const sourceLength = vo.sourceEndMs === undefined ? Infinity : vo.sourceEndMs * (masterSampleRate / 1_000) - sourceStart;
    if (sourceLength <= 0) throw new Error(`Invalid VO trim bounds on shot ${vo.shotId}`);
    const end = Math.min(totalSamples, samples(vo.globalEndFrame), start + samples(vo.durationFrames), start + sourceLength);
    tracks[track].push({ filename: publicAudioPath(publicDir, vo.audioPath), start, end, gain: 1,
      ...(vo.sourceStartMs !== undefined ? { sourceStart } : {}),
    });
  }
  for (const cue of timeline.sfxCues) {
    if (cue.track && cue.track !== 'foley' && cue.track !== 'cinematicSfx') throw new Error(`Invalid SFX track on ${cue.id}: ${cue.track}`);
    const isContact = cue.source === 'motion-contact';
    const shot = shots.get(cue.shotId);
    const surface = shot?.audioCues?.surface;
    const surfaceAsset = isContact && cue.sfxAssetId === 'footstep' && surface
      ? effects.get('footstep-' + surface)
      : undefined;
    const family = surfaceAsset ?? effects.get(cue.sfxAssetId);
    if (!family) throw new Error('Unregistered SFX: ' + cue.sfxAssetId);
    if (isContact && !shot?.contactEvents.some((contact) => contact.type === cue.type && contact.localFrame === cue.localFrame)) {
      throw new Error(`Motion SFX ${cue.id} has no matching shot contact`);
    }
    let asset = family;
    if (family.variantIds?.length) {
      const key = JSON.stringify([timeline.briefId, cue.shotId, shot?.seed ?? 0, family.id]);
      const count = 1 + family.variantIds.length;
      const index = nextTake.get(key) ?? createHash('sha256').update(key).digest().readUInt32LE() % count;
      const takeId = index === 0 ? family.id : family.variantIds[index - 1];
      const take = effects.get(takeId);
      if (!take) throw new Error('Unregistered SFX variant: ' + takeId);
      asset = take;
      nextTake.set(key, (index + 1) % count);
    }
    const track = isContact ? 'foley' : cue.track ?? (family.category === 'foley' ? 'foley' : 'cinematicSfx');
    const start = samples(cue.globalFrame);
    const assetLength = Math.ceil(asset.durationMs * masterSampleRate / 1_000);
    const length = asset.id === cue.sfxAssetId ? samples(cue.durationFrames) : assetLength;
    const preset = resolveReverbPreset(cue.spatial?.environment, asset.reverbPreset ?? family.reverbPreset);
    const dryLength = Math.min(totalSamples - start, preset ? Math.min(length, assetLength) : length);
    const tail = preset ? (reverbPresets[preset].delays.at(-1) ?? 0) * masterSampleRate / 1_000 : 0;
    const end = Math.min(totalSamples, start + dryLength + tail);
    sfxTakes.push({ cueId: cue.id, assetId: asset.id, track });
    tracks[track].push({
      filename: publicAudioPath(publicDir, asset.path),
      start, end,
      gain: cue.volume,
      fadeOut: Math.min(144, dryLength),
      spatial: cue.spatial ?? asset.spatialDefault ?? family.spatialDefault,
      ...(preset ? { reverb: { preset, dryLength } } : {}),
    });
  }

  for (const cue of rhythmic?.semanticCues ?? []) {
    tracks.cinematicSfx.push(cue.clip);
    sfxTakes.push({ cueId: cue.id, assetId: cue.assetId, track: 'cinematicSfx' });
  }

  for (const track of ['ambience', 'score'] as const) {
    const assets = new Map((track === 'ambience' ? registry.ambience : registry.bgm).map((asset) => [asset.id, asset]));
    const spans = continuity((track === 'ambience' ? timeline.ambienceSpans : timeline.scoreSpans) ?? []);
    let phaseStart = 0;
    for (const [index, span] of spans.entries()) {
      if (span.track !== track) throw new Error(`Unexpected ${span.track} span in ${track}: ${span.id}`);
      const asset = assets.get(span.assetId);
      if (!asset) throw new Error(`Unregistered ${track}: ${span.assetId}`);
      const filename = publicAudioPath(publicDir, asset.path);
      const loop = asset.loopable ?? asset.id === 'calm-pulse-bgm';
      if (asset.loopable) loops.add(filename);
      const prior = spans[index - 1];
      const next = spans[index + 1];
      let startFrame = span.globalStartFrame;
      const continuesPhase = prior?.assetId === span.assetId && prior.globalEndFrame >= startFrame;
      if (!continuesPhase) phaseStart = samples(startFrame);
      const atTransition = next && next.globalStartFrame <= span.globalEndFrame;
      const overlap = atTransition ? Math.min(span.fadeOutFrames, next.fadeInFrames) : 0;
      let requestedEnd = atTransition
        ? Math.max(span.globalEndFrame, Math.min(next.globalEndFrame, next.globalStartFrame + overlap))
        : span.globalEndFrame + (track === 'score' ? span.fadeOutFrames : 0);
      if (track === 'score') {
        // A shot with authored ambience and no score can carry a dramatic music break.
        for (const silence of scoreSilences) {
          if (span.globalStartFrame < silence.globalStartFrame) {
            requestedEnd = Math.min(requestedEnd, silence.globalStartFrame);
            break;
          }
          startFrame = Math.max(startFrame, silence.globalEndFrame);
        }
      }
      const start = samples(startFrame);
      const sourceStart = start - phaseStart;
      const sourceSamples = Math.round(asset.durationMs * masterSampleRate / 1_000);
      const clipEnd = Math.min(samples(requestedEnd), totalSamples, loop ? Infinity : start + sourceSamples - sourceStart);
      if (clipEnd <= start) continue;
      const length = clipEnd - start;
      tracks[track].push({
        filename, start, end: clipEnd, gain: span.volume,
        sourceStart: loop ? sourceStart % sourceSamples : sourceStart,
        loop,
        fadeIn: Math.min(samples(span.fadeInFrames), Math.floor(length / 2)),
        fadeOut: Math.min(samples(span.fadeOutFrames), Math.floor(length / 2)),
      });
    }
  }

  return { tracks, loops: [...loops], totalSamples, samplesPerFrame, sfxTakes, rhythmic };
}

export function buildTrackGraph(clips: MixClip[], start: number, end: number) {
  const inputs = ['-f', 'lavfi', '-i', `anullsrc=r=${masterSampleRate}:cl=stereo`];
  const filters: string[] = [`[0:a]atrim=end_sample=${end - start}[silence]`];
  const labels = ['[silence]'];
  for (const [i, clip] of clips.entries()) {
    if (clip.loop) inputs.push('-stream_loop', '-1');
    inputs.push('-i', clip.filename);
    const length = clip.end - clip.start;
    const trimStart = clip.trimStart ?? 0;
    const dryLength = clip.reverb?.dryLength ?? length + trimStart;
    const sourceStart = clip.sourceStart ?? 0;
    const chain = [
      `aformat=sample_fmts=fltp:sample_rates=${masterSampleRate}:channel_layouts=stereo`,
      `atrim=start_sample=${sourceStart}:end_sample=${sourceStart + dryLength}`,
      'asetpts=PTS-STARTPTS',
    ];
    if (clip.reverse) chain.push('areverse', 'asetpts=PTS-STARTPTS');
    if (clip.lowpassHz !== undefined) chain.push('lowpass=f=' + clip.lowpassHz);
    let gain = clip.gain;
    if (clip.spatial) {
      const { pan, distance } = clip.spatial;
      const left = Math.sqrt(1 - Math.max(0, pan));
      const right = Math.sqrt(1 + Math.min(0, pan));
      chain.push(`pan=stereo|c0=${left}*c0|c1=${right}*c1`);
      gain /= 1 + 0.26 * Math.max(0, distance - 1);
      if (distance > 1) chain.push(`lowpass=f=${Math.round(16500 / (1 + 0.78 * (distance - 1)))}`);
    }
    if (gain !== 1) chain.push(`volume=${gain}`);
    if (clip.fadeIn) chain.push(`afade=t=in:ss=0:ns=${clip.fadeIn}:curve=qsin`);
    if (clip.fadeOut) chain.push(`afade=t=out:ss=${dryLength - clip.fadeOut}:ns=${clip.fadeOut}:curve=qsin`);
    if (trimStart) chain.push('atrim=start_sample=' + trimStart, 'asetpts=PTS-STARTPTS');
    if (clip.reverb) {
      const { delays, decay } = reverbPresets[clip.reverb.preset];
      chain.push(`aecho=1:1:${delays.join('|')}:${decay.join('|')}`, `atrim=end_sample=${length}`);
    }
    if (clip.start > start) chain.push(`adelay=${clip.start - start}S:all=1`);
    const label = `[clip${i}]`;
    filters.push(`[${i + 1}:a]${chain.join(',')}${label}`);
    labels.push(label);
  }
  filters.push(`${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0:dropout_transition=0[mix]`);
  return { inputs, graph: filters.join(';\n') };
}

export function duckingKeyframes(timeline: Pick<CompiledTimeline, 'totalFrames' | 'ducking' | 'voSpans'>) {
  const { ducking, totalFrames, voSpans } = timeline;
  const gains = new Float32Array(totalFrames + 1).fill(1);
  if (ducking.baseGain === 0) return gains;
  for (const span of voSpans) {
    const first = Math.max(0, span.globalStartFrame - ducking.attackFrames);
    const last = Math.min(totalFrames, span.globalEndFrame + ducking.releaseFrames);
    for (let frame = first; frame <= last; frame++) {
      const gain = computeDuckingGain(frame, [span], ducking) / ducking.baseGain;
      gains[frame] = Math.min(gains[frame], gain);
    }
  }
  return gains;
}

export function buildDuckedMasterGraph(
  orderedStems: string[],
  envelope: string,
  exportStems = false,
  pockets?: readonly BreathPocket[],
  mixPreset?: AudioMixPresetConfig,
  duckConfig?: CompiledTimeline['ducking'],
) {
  const inputs = orderedStems.flatMap((filename) => ['-i', filename]);
  inputs.push('-f', 'f32le', '-ar', String(masterSampleRate), '-ac', '1', '-i', envelope);
  const voice = cinematicTracks.flatMap((track, i) => voiceTracks.has(track) ? [`[${i}:a]`] : []);
  const foley = cinematicTracks.indexOf('foley');
  const sfx = cinematicTracks.indexOf('cinematicSfx');
  const sum = (labels: string[]) => `${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0:dropout_transition=0`;

  // Legacy / Original Soft exact path preserves existing tests byte-for-byte
  if (!mixPreset || mixPreset.id === 'original-soft') {
    const effects = (['ambience', 'score'] as const).map((track) => `[${cinematicTracks.indexOf(track)}:a]`);
    const sfxInput = exportStems ? '[sfxDry]' : '[' + sfx + ':a]';
    const foleyInput = exportStems ? '[foleyDry]' : '[' + foley + ':a]';
    if (!pockets) effects.push(sfxInput);
    return {
      inputs,
      graph: [
        ...(exportStems ? [
          `[${foley}:a]asplit=2[foleyDry][foleyStem]`,
          `[${sfx}:a]asplit=2[sfxDry][sfxStem]`,
          `${sum(['[foleyStem]', '[sfxStem]'])}[sfx]`,
        ] : []),
        '[' + orderedStems.length + ':a]asplit=2[bedGain][foleyGain]',
        '[bedGain]aeval=0.70*val(0),pan=stereo|c0=c0|c1=c0' +
          (pockets ? ',asplit=2[envelope][sfxEnvelope]' : '[envelope]'),
        // Half the attenuation in dB preserves contact transients under VO. The fixed
        // trim leaves headroom when dialogue drops away, and an authored zero still mutes.
        '[foleyGain]aeval=0.58*sqrt(val(0)),pan=stereo|c0=c0|c1=c0[contactEnvelope]',
        foleyInput + '[contactEnvelope]amultiply[contacts]',
        sum(effects) + (pockets?.length ? ',' + breathPocketFilter(pockets) : '') + '[effects]',
        '[effects][envelope]amultiply[ducked]',
        `${sum(voice)}${exportStems ? ',asplit=2[voice][dialogue]' : '[voice]'}`,
        ...(pockets ? [
          sfxInput + '[sfxEnvelope]amultiply[cinematicFx]',
          sum(['[contacts]', '[cinematicFx]']) + (exportStems ? ',asplit=2[fx][sfxPostDuck]' : '[fx]'),
          ...(exportStems ? ['[ducked]asplit=2[underscoreMix][underscore]'] : []),
        ] : []),
        sum(pockets ? [exportStems ? '[underscoreMix]' : '[ducked]', '[fx]'] : ['[ducked]', '[contacts]']) +
          (exportStems ? ',asplit=2[bed][background]' : '[bed]'),
        `${sum(['[voice]', '[bed]'])}[mix]`,
      ].join(';\n'),
    };
  }

  // Cinematic Balanced / Energetic bus graph: shaped BGM EQ+comp, tuned bedScale, independent gentle SFX duck
  const ambIdx = cinematicTracks.indexOf('ambience');
  const scoreIdx = cinematicTracks.indexOf('score');
  const sfxRaw = exportStems ? '[sfxDry]' : `[${sfx}:a]`;
  const foleyInput = exportStems ? '[foleyDry]' : `[${foley}:a]`;
  const bedRatio = duckConfig && duckConfig.baseGain > 0 ? Math.min(0.95, duckConfig.duckedGain / duckConfig.baseGain) : 0.45;
  const sfxFloor = mixPreset.sfxDuckFloorGain;
  const envSplit = `[${orderedStems.length}:a]asplit=3[bedGain][foleyGain][sfxRawEnv]`;
  const scoreChain = mixPreset.bgmEqFilter
    ? `[${scoreIdx}:a]${mixPreset.bgmEqFilter}[scoreBus]`
    : `[${scoreIdx}:a]acopy[scoreBus]`;
  const sfxChain = mixPreset.sfxFilter
    ? `${sfxRaw}${mixPreset.sfxFilter}[sfxShaped]`
    : `${sfxRaw}acopy[sfxShaped]`;
  const sfxEnvExpr = `if(lte(val(0),${bedRatio}),${sfxFloor},${sfxFloor}+(1-${sfxFloor})*min(1,max(0,(val(0)-${bedRatio})/(1-${bedRatio}))))`;

  return {
    inputs,
    graph: [
      ...(exportStems ? [
        `[${foley}:a]asplit=2[foleyDry][foleyStem]`,
        `[${sfx}:a]asplit=2[sfxDry][sfxStem]`,
        `${sum(['[foleyStem]', '[sfxStem]'])}[sfx]`,
      ] : []),
      envSplit,
      scoreChain,
      sfxChain,
      `[bedGain]aeval=${mixPreset.bedScale}*val(0),pan=stereo|c0=c0|c1=c0[envelope]`,
      `[foleyGain]aeval=0.72*sqrt(val(0)),pan=stereo|c0=c0|c1=c0[contactEnvelope]`,
      `[sfxRawEnv]aeval='${sfxEnvExpr}',pan=stereo|c0=c0|c1=c0[sfxEnvelope]`,
      `${foleyInput}[contactEnvelope]amultiply[contacts]`,
      `${sum([`[${ambIdx}:a]`, '[scoreBus]'])}${pockets?.length ? ',' + breathPocketFilter(pockets) : ''}[effects]`,
      `[effects][envelope]amultiply[ducked]`,
      `${sum(voice)}${exportStems ? ',asplit=2[voice][dialogue]' : '[voice]'}`,
      `[sfxShaped][sfxEnvelope]amultiply[cinematicFx]`,
      `${sum(['[contacts]', '[cinematicFx]'])}${exportStems ? ',asplit=2[fx][sfxPostDuck]' : '[fx]'}`,
      ...(exportStems ? ['[ducked]asplit=2[underscoreMix][underscore]'] : []),
      `${sum([exportStems ? '[underscoreMix]' : '[ducked]', '[fx]'])}${exportStems ? ',asplit=2[bed][background]' : '[bed]'}`,
      `${sum(['[voice]', '[bed]'])}[mix]`,
    ].join(';\n'),
  };
}
