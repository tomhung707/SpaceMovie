import path from 'node:path';
import type { AudioTrackName, SpatialHint } from '../../../contracts/audio.schema.ts';
import type { AudioRegistry } from '../../../contracts/registry.schema.ts';
import type { CompiledTimeline, ContinuousAudioSpan } from '../../../contracts/timeline.schema.ts';
import { computeDuckingGain } from './ducking.ts';

export const cinematicTracks = ['narration', 'dialogue', 'foley', 'ambience', 'score', 'cinematicSfx'] as const;
export const voiceTracks = new Set<AudioTrackName>(['narration', 'dialogue']);
export const masterSampleRate = 48_000;

export type MixClip = {
  filename: string;
  start: number;
  end: number;
  gain: number;
  sourceStart?: number;
  loop?: boolean;
  fadeIn?: number;
  fadeOut?: number;
  spatial?: Pick<SpatialHint, 'pan' | 'distance'>;
};

export function publicAudioPath(publicDir: string, relative: string) {
  const filename = path.resolve(publicDir, relative);
  const inside = path.relative(publicDir, filename);
  if (!inside || path.isAbsolute(inside) || inside === '..' || inside.startsWith(`..${path.sep}`)) {
    throw new Error(`Audio path must be inside public/: ${relative}`);
  }
  return filename;
}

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

export function buildCinematicPlan(timeline: CompiledTimeline, registry: AudioRegistry, publicDir: string) {
  const samplesPerFrame = masterSampleRate / timeline.fps;
  const totalSamples = timeline.totalFrames * samplesPerFrame;
  const samples = (frames: number) => frames * samplesPerFrame;
  const tracks: Record<AudioTrackName, MixClip[]> = {
    narration: [], dialogue: [], foley: [], ambience: [], score: [], cinematicSfx: [],
  };
  const shots = new Map(timeline.shots.map((shot) => [shot.id, shot]));
  const effects = new Map(registry.sfx.map((asset) => [asset.id, asset]));
  const loops = new Set<string>();

  for (const vo of timeline.voSpans) {
    if (vo.track && !voiceTracks.has(vo.track)) throw new Error(`Invalid VO track on shot ${vo.shotId}: ${vo.track}`);
    const track = vo.track === 'dialogue' ? 'dialogue' : 'narration';
    const start = samples(vo.globalStartFrame);
    const end = Math.min(samples(vo.globalEndFrame), start + samples(vo.durationFrames));
    tracks[track].push({ filename: publicAudioPath(publicDir, vo.audioPath), start, end, gain: 1 });
  }
  for (const cue of timeline.sfxCues) {
    if (cue.track && cue.track !== 'foley' && cue.track !== 'cinematicSfx') throw new Error(`Invalid SFX track on ${cue.id}: ${cue.track}`);
    const isContact = cue.source === 'motion-contact';
    const shot = shots.get(cue.shotId);
    const surface = shot?.audioCues?.surface;
    const variant = isContact && cue.sfxAssetId === 'footstep' && surface
      ? effects.get('footstep-' + surface)
      : undefined;
    const asset = variant ?? effects.get(cue.sfxAssetId);
    if (!asset) throw new Error('Unregistered SFX: ' + cue.sfxAssetId);
    if (isContact && !shot?.contactEvents.some((contact) => contact.type === cue.type && contact.localFrame === cue.localFrame)) {
      throw new Error(`Motion SFX ${cue.id} has no matching shot contact`);
    }
    const track = isContact ? 'foley' : cue.track ?? (asset.category === 'foley' ? 'foley' : 'cinematicSfx');
    const start = samples(cue.globalFrame);
    const length = variant ? Math.ceil(variant.durationMs * masterSampleRate / 1_000) : samples(cue.durationFrames);
    const end = Math.min(totalSamples, start + length);
    tracks[track].push({
      filename: publicAudioPath(publicDir, asset.path),
      start, end,
      gain: cue.volume,
      fadeOut: Math.min(144, end - start),
      spatial: cue.spatial ?? asset.spatialDefault,
    });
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
      const start = samples(span.globalStartFrame);
      const continuesPhase = prior?.assetId === span.assetId && prior.globalEndFrame >= span.globalStartFrame;
      if (!continuesPhase) phaseStart = start;
      const sourceStart = start - phaseStart;
      const atTransition = next && next.globalStartFrame <= span.globalEndFrame;
      const overlap = atTransition ? Math.min(span.fadeOutFrames, next.fadeInFrames) : 0;
      const requestedEnd = atTransition
        ? Math.max(span.globalEndFrame, Math.min(next.globalEndFrame, next.globalStartFrame + overlap))
        : span.globalEndFrame + (track === 'score' ? span.fadeOutFrames : 0);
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

  return { tracks, loops: [...loops], totalSamples, samplesPerFrame };
}

export function buildTrackGraph(clips: MixClip[], start: number, end: number) {
  const inputs = ['-f', 'lavfi', '-i', `anullsrc=r=${masterSampleRate}:cl=stereo`];
  const filters: string[] = [`[0:a]atrim=end_sample=${end - start}[silence]`];
  const labels = ['[silence]'];
  for (const [i, clip] of clips.entries()) {
    if (clip.loop) inputs.push('-stream_loop', '-1');
    inputs.push('-i', clip.filename);
    const length = clip.end - clip.start;
    const sourceStart = clip.sourceStart ?? 0;
    const chain = [
      `aformat=sample_fmts=fltp:sample_rates=${masterSampleRate}:channel_layouts=stereo`,
      `atrim=start_sample=${sourceStart}:end_sample=${sourceStart + length}`,
      'asetpts=PTS-STARTPTS',
    ];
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
    if (clip.fadeOut) chain.push(`afade=t=out:ss=${length - clip.fadeOut}:ns=${clip.fadeOut}:curve=qsin`);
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

export function buildDuckedMasterGraph(orderedStems: string[], envelope: string) {
  const inputs = orderedStems.flatMap((filename) => ['-i', filename]);
  inputs.push('-f', 'f32le', '-ar', String(masterSampleRate), '-ac', '1', '-i', envelope);
  const voice = cinematicTracks.flatMap((track, i) => voiceTracks.has(track) ? [`[${i}:a]`] : []);
  const foley = cinematicTracks.indexOf('foley');
  const effects = cinematicTracks.flatMap((track, i) => voiceTracks.has(track) || i === foley ? [] : [`[${i}:a]`]);
  return {
    inputs,
    graph: [
      `[${orderedStems.length}:a]asplit=2[bedGain][foleyGain]`,
      '[bedGain]pan=stereo|c0=c0|c1=c0[envelope]',
      // Half the attenuation in dB preserves contact transients under VO. The fixed
      // trim leaves headroom when dialogue drops away, and an authored zero still mutes.
      '[foleyGain]aeval=0.86*sqrt(val(0)),pan=stereo|c0=c0|c1=c0[contactEnvelope]',
      `[${foley}:a][contactEnvelope]amultiply[contacts]`,
      `${effects.join('')}amix=inputs=${effects.length}:duration=first:normalize=0:dropout_transition=0[effects]`,
      '[effects][envelope]amultiply[ducked]',
      `${voice.join('')}[ducked][contacts]amix=inputs=${voice.length + 2}:duration=first:normalize=0:dropout_transition=0[mix]`,
    ].join(';\n'),
  };
}
