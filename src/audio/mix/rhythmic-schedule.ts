import { RhythmicAudioPlanSchema } from '../../../contracts/audio.schema.ts';
import type { CompiledTimeline } from '../../../contracts/timeline.schema.ts';
import type { MixClip } from './cinematic.ts';
import { masterSampleRate, publicAudioPath, type CinematicAudioRegistry } from './sound-library.ts';

const msToSamples = (ms: number) => Math.round(ms * masterSampleRate / 1_000);
const dbToGain = (db: number) => 10 ** (db / 20);

export type BreathPocket = {
  id: string;
  startSample: number;
  endSample: number;
  attackSamples: number;
  releaseSamples: number;
  depthDb: number;
};

export function buildRhythmicAudioAdjustments(
  timeline: Pick<CompiledTimeline, 'fps' | 'totalFrames' | 'shots' | 'rhythmicAudio'>,
  registry: CinematicAudioRegistry,
  publicDir: string,
) {
  if (!timeline.rhythmicAudio) return undefined;
  const plan = RhythmicAudioPlanSchema.parse(timeline.rhythmicAudio);
  const samples = (frame: number) => Math.round(frame * masterSampleRate / timeline.fps);
  const totalSamples = samples(timeline.totalFrames);
  const cuts = new Map(timeline.shots.map((shot) => [shot.id, samples(shot.globalStartFrame)]));
  function cutFor(shotId: string, id: string) {
    const cut = cuts.get(shotId);
    if (cut === undefined) throw new Error('Rhythmic audio ' + id + ' references unknown shot ' + shotId);
    return cut;
  }

  const breathPockets: BreathPocket[] = plan.breathPockets.map((pocket) => {
    const endSample = cutFor(pocket.beforeShotId, pocket.id);
    if (!endSample) throw new Error('Breath pocket ' + pocket.id + ' has no audio before its cut');
    return {
      id: pocket.id, startSample: endSample - msToSamples(pocket.durationMs), endSample,
      attackSamples: msToSamples(pocket.attackMs), releaseSamples: msToSamples(pocket.releaseMs), depthDb: pocket.depthDb,
    };
  });

  const assets = new Map(registry.sfx.map((asset) => [asset.id, asset]));
  const semanticCues = plan.semanticCues.map((cue) => {
    const cutSample = cutFor(cue.shotId, cue.id);
    const cueStart = cutSample + msToSamples(cue.offsetMs);
    const requestedEnd = cueStart + msToSamples(cue.durationMs);
    const asset = assets.get(cue.assetId);
    if (!asset) throw new Error('Unregistered semantic SFX: ' + cue.assetId);
    const start = Math.max(0, cueStart);
    const end = Math.min(totalSamples, requestedEnd, cueStart + msToSamples(asset.durationMs));
    if (end <= start) throw new Error('Semantic cue ' + cue.id + ' has no playable audio inside the timeline');
    const pocket = breathPockets.find(({ startSample, endSample }) => start < endSample && requestedEnd > startSample);
    if (pocket) throw new Error('Semantic cue ' + cue.id + ' overlaps breath pocket ' + pocket.id);

    const gainDb = Math.min(cue.gainDb, plan.maxSfxGainDb);
    const fadeIn = msToSamples(cue.fadeInMs ?? 0);
    const fadeOut = msToSamples(cue.fadeOutMs ?? 0);
    const dryLength = end - cueStart;
    const fadeScale = fadeIn + fadeOut > dryLength ? dryLength / (fadeIn + fadeOut) : 1;
    const clip: MixClip = {
      filename: publicAudioPath(publicDir, asset.path), start, end, gain: dbToGain(gainDb),
      fadeIn: Math.floor(fadeIn * fadeScale), fadeOut: Math.floor(fadeOut * fadeScale),
      reverse: cue.reverse, lowpassHz: cue.lowpassHz, trimStart: start - cueStart,
    };
    return { id: cue.id, assetId: cue.assetId, cutSample, gainDb, clip };
  });
  return { masteringPreset: plan.masteringPreset, minVoHeadroomDb: plan.minVoHeadroomDb, breathPockets, semanticCues };
}

export function breathPocketFilter(pockets: readonly BreathPocket[]) {
  // Sustain the floor until the cut. Overlapping pockets use the strongest attenuation.
  const envelopes = pockets.map(({ startSample, endSample, attackSamples, releaseSamples, depthDb }) => {
    const floor = dbToGain(depthDb);
    const ramp = (start: number, length: number) => '(0.5-0.5*cos(PI*(n-(' + start + '))/' + length + '))';
    return 'if(lt(n,' + startSample + '),if(lt(n,' + (startSample - attackSamples) + '),1,1-' +
      (1 - floor) + '*' + ramp(startSample - attackSamples, attackSamples) + '),if(lt(n,' + endSample + '),' +
      floor + ',if(lt(n,' + (endSample + releaseSamples) + '),' + floor + '+' +
      (1 - floor) + '*' + ramp(endSample, releaseSamples) + ',1)))';
  });
  const envelope = envelopes.reduce((a, b) => 'min(' + a + ',' + b + ')');
  return "aeval='val(ch)*" + envelope + "':c=stereo";
}
