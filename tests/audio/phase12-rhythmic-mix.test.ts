import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { inspectWav } from '../../src/audio/audio-qa.ts';
import {
  buildPhase12RhythmicSchedule, phase12Samples, PHASE12_MIN_HEADROOM_DB, PHASE12_SAMPLE_RATE,
  PHASE12_SFX_GAIN_CAP_DB, PHASE12_UNDERSCORE, type Phase12TimingMap,
} from '../../src/audio/phase12-rhythmic-events.ts';

const timingUrl = new URL('../../out/phase12/shared-benchmark-pack/vo-timing-map.json', import.meta.url);
const knownCuts = [0, 165, 415, 661, 855, 1138, 1379];
const fixture: Phase12TimingMap = {
  fps: 30, totalFrames: 1379, totalDurationSec: 45.967,
  shots: ['s01_hook', 's02_sunlight', 's03_nearest_star', 's04_milky_way', 's05_expansion', 's06_payoff']
    .map((shotId, i) => ({
      shotId, startFrame: knownCuts[i], endFrame: knownCuts[i + 1], localDurationFrames: knownCuts[i + 1] - knownCuts[i],
      voOffsetMs: 0,
      utterances: [{
        audioPath: `audio/vo/${String(i).repeat(64)}.wav`,
        durationMs: [5370, 8340, 8290, 6370, 9530, 7890][i],
        words: [{ endMs: [5240, 8080, 8020, 6220, 9220, 7540][i] }],
      }],
    })),
};
const timing: Phase12TimingMap = existsSync(timingUrl) ? JSON.parse(readFileSync(timingUrl, 'utf8')) : fixture;
const schedule = buildPhase12RhythmicSchedule(timing);
const seconds = (sample: number) => sample / PHASE12_SAMPLE_RATE;
const eventTime = (id: string) => {
  const event = schedule.events.find((entry) => entry.id === id);
  assert.ok(event, id);
  return seconds(event.startSample);
};

test('the rhythmic schedule deterministically follows the benchmark cuts and preserves aligned VO', () => {
  assert.deepEqual(buildPhase12RhythmicSchedule(structuredClone(timing)), schedule);
  assert.equal(schedule.totalSamples, 2_206_400);
  assert.deepEqual(schedule.voice.map((clip) => clip.startSample), knownCuts.slice(0, -1).map((frame) => frame * 1600));
  assert.deepEqual(schedule.voice.map((clip) => clip.audioPath), timing.shots.map((shot) => shot.utterances[0].audioPath));
  assert.deepEqual(schedule.voice.map((clip) => clip.trimmedTailSamples), [0, 320, 4320, 0, 4640, 0]);
  for (const [i, clip] of schedule.voice.entries()) {
    const lastWordEnd = Math.max(...timing.shots[i].utterances[0].words.map((word) => word.endMs));
    assert.ok(clip.startSample + phase12Samples(lastWordEnd) <= clip.endSample - clip.tailFadeSamples);
    assert.ok(clip.endSample <= knownCuts[i + 1] * 1600);
  }
  const invalid = structuredClone(timing);
  invalid.shots[1].utterances[0].words.push({ endMs: 8340 });
  assert.throws(() => buildPhase12RhythmicSchedule(invalid), /aligned words exceed its shot/);
});

test('J-cut and L-cut cross the intended edits and the cue rhythm matches the six-shot brief', () => {
  const cuts = schedule.events.filter((event) => event.edit);
  assert.deepEqual(cuts.map((event) => [event.edit, event.shotId, event.cutSample]), [
    ['J-cut', 's02_sunlight', 165 * 1600], ['L-cut', 's03_nearest_star', 415 * 1600],
  ]);
  assert.deepEqual(cuts.map((event) => event.cutSample - event.startSample), [phase12Samples(250), phase12Samples(230)]);
  assert.ok(cuts.every((event) => event.startSample < event.cutSample && event.endSample > event.cutSample));
  assert.equal(cuts[0].reverse, true);
  assert.deepEqual(['photon-departure', 'photon-mid-flight', 'photon-earth-impact'].map(eventTime), [7, 9.2, 11.6]);
  assert.deepEqual(['star-arrival', 'expansion-bloom', 'payoff-bloom', 'payoff-resonance'].map(eventTime),
    [18.5, 28.55, 38, 38]);
  const ticks = schedule.events.filter((event) => event.id.startsWith('stretch-tick-'));
  assert.equal(ticks.length, 3);
  assert.ok(ticks[2].startSample - ticks[1].startSample > ticks[1].startSample - ticks[0].startSample);
});

test('two deep pockets end on cuts and exclude SFX tails while allowing narration', () => {
  assert.deepEqual(schedule.silencePockets.map((pocket) =>
    [Number(seconds(pocket.startSample).toFixed(3)), Number(seconds(pocket.endSample).toFixed(3)), pocket.depthDb]),
  [[27.75, 28.5, -24], [37.3, 37.933, -30]]);
  for (const pocket of schedule.silencePockets) {
    assert.ok(pocket.attackMs > 0 && pocket.releaseMs > 0);
    assert.ok(schedule.events.every((event) => event.endSample <= pocket.startSample || event.startSample >= pocket.endSample));
    assert.ok(schedule.voice.some((clip) => clip.startSample < pocket.startSample && clip.endSample > pocket.startSample));
  }
});

test('the schedule uses only registered WAV layers and all cues respect the SFX cap', () => {
  const registry = AudioRegistrySchema.parse(JSON.parse(
    readFileSync(new URL('../../assets/audio.registry.json', import.meta.url), 'utf8'),
  ));
  assert.ok(PHASE12_SFX_GAIN_CAP_DB <= -PHASE12_MIN_HEADROOM_DB);
  assert.ok(schedule.events.every((event) => Number.isFinite(event.gainDb) && event.gainDb <= PHASE12_SFX_GAIN_CAP_DB));
  assert.ok(schedule.events.every((event) => !event.assetId.includes('whoosh')));
  for (const event of schedule.events) {
    assert.ok(registry.sfx.some((asset) => asset.id === event.assetId && asset.path.endsWith('.wav') &&
      asset.durationMs >= event.durationMs), event.assetId);
  }
  assert.ok(registry.bgm.some((asset) => asset.id === PHASE12_UNDERSCORE.music.assetId && asset.loopable && asset.path.endsWith('.wav')));
  assert.ok(registry.ambience.some((asset) => asset.id === PHASE12_UNDERSCORE.ambience.assetId && asset.loopable && asset.path.endsWith('.wav')));
});

const wavUrl = new URL('../../out/phase12/C-hybrid/master-audio-c.wav', import.meta.url);
test('the rendered master, when present, is an unclipped sample-exact stereo PCM16 WAV', {
  skip: !existsSync(wavUrl) && 'Phase 12 artifacts have not been generated',
}, async () => {
  const wav = await inspectWav(fileURLToPath(wavUrl));
  assert.deepEqual([wav.sampleRate, wav.channels, wav.bitsPerSample, wav.frames], [48_000, 2, 16, 2_206_400]);
  assert.equal(wav.clippedSamples, 0);
  assert.equal(wav.silent, false);
  assert.equal(Number((wav.durationMs / 1000).toFixed(3)), 45.967);
  const report = JSON.parse(readFileSync(new URL('audio-events-c.json', wavUrl), 'utf8'));
  assert.equal(report.totalSamples, wav.frames);
  assert.deepEqual(report.events, schedule.events);
  assert.ok(report.silencePockets.every((pocket: { sfxSilent: boolean }) => pocket.sfxSilent));
  assert.ok(report.headroomDb.combined >= PHASE12_MIN_HEADROOM_DB);
  for (const medium of ['pcm', 'aac']) {
    assert.ok(Math.abs(report.metrics[medium].integratedLufs - (-14)) <= 0.25);
    assert.ok(report.metrics[medium].truePeakDbtp <= -1);
  }
});
