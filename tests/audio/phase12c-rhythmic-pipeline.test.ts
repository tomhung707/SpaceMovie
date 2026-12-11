import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { RhythmicAudioPlanSchema } from '../../contracts/audio.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { auditLevel6Audio, buildLevel6AudioAuditInput } from '../../src/audio/audio-qa.ts';
import { root, temporaryAudioDir } from '../../src/audio/local-runtime.ts';
import { buildCinematicPlan, buildTrackGraph } from '../../src/audio/mix/cinematic.ts';
import { ffmpeg, loudnessPreset, loudnessTarget, verifyLoudness } from '../../src/audio/mix/ffmpeg.ts';
import { measureVoHeadroom } from '../../src/audio/mix/master-qc.ts';
import { mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { buildRhythmicAudioAdjustments } from '../../src/audio/mix/rhythmic-schedule.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { decodeWav } from '../../src/audio/mix/wav.ts';

const rawRegistry = JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8'));
const registry = CinematicAudioRegistrySchema.parse(rawRegistry);
const publicDir = path.join(root, 'public');
const cut = 72_000;
const pocket = { id: 'pause', beforeShotId: 'reveal', durationMs: 300, depthDb: -30, attackMs: 100, releaseMs: 200 };
const cue = { id: 'lead', shotId: 'reveal', assetId: 'reveal-sting', durationMs: 200, gainDb: -14 } as const;

function timeline(rhythmicAudio?: unknown) {
  return CompiledTimelineSchema.parse({
    schemaVersion: '2.0', briefId: 'rhythmic-test', title: 'Rhythmic test',
    width: 1080, height: 1920, fps: 30, totalFrames: 90, totalDurationMs: 3000, style: 'stickman-original-v1',
    timingSource: 'aligned-vo', rhythmicAudio,
    captionStyle: { fontFamily: 'Arial', fontSize: 68, color: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 4 },
    shots: ['opening', 'reveal'].map((id, index) => ({
      id, index, globalStartFrame: 45 * index, globalEndFrame: 45 * (index + 1), localDurationFrames: 45,
      transitionIn: { type: 'cut', overlapFrames: 0 }, background: 'room', character: 'minh', motion: 'walk',
      expression: 'neutral', camera: 'static', seed: 42, captions: [], contactEvents: [],
    })),
    voSpans: [], sfxCues: [], ducking: { baseGain: 1, duckedGain: 1 },
  });
}

test('loudness presets preserve the cinematic default and define the Shorts target', () => {
  assert.deepEqual(loudnessPreset(), loudnessPreset('cinematic-16lufs'));
  assert.deepEqual(loudnessTarget, { integrated: -16, truePeak: -1, tolerance: 1 });
  assert.deepEqual(loudnessPreset('shorts-14lufs'), {
    target: { integrated: -14, truePeak: -1.5, tolerance: 1 }, lra: 7,
  });
});

test('semantic J-cuts and L-cuts use exact samples and cap gain without inserting cues', () => {
  const data = timeline({
    semanticCues: [
      { ...cue, offsetMs: -51.25, edit: 'J-cut', reverse: true, lowpassHz: 800, fadeInMs: 8, fadeOutMs: 30 },
      { ...cue, id: 'linger', shotId: 'opening', offsetMs: 1_482.5, edit: 'L-cut', gainDb: -36 },
      { ...cue, id: 'after-cut', offsetMs: 17.5 },
    ],
  });
  const mix = buildCinematicPlan(data, registry, publicDir);
  assert.deepEqual(mix.tracks.cinematicSfx.map(({ start, end }) => [start, end]), [
    [cut - 2460, cut + 7140], [cut - 840, cut + 8760], [cut + 840, cut + 10_440],
  ]);
  assert.deepEqual(mix.rhythmic?.semanticCues.map(({ gainDb }) => gainDb), [-24, -36, -24]);
  assert.equal(mix.tracks.cinematicSfx[0].gain, 10 ** (-24 / 20));
  const graph = buildTrackGraph(mix.tracks.cinematicSfx, 0, mix.totalSamples).graph;
  assert.match(graph, /areverse,asetpts=PTS-STARTPTS,lowpass=f=800/u);
  assert.match(graph, /afade=t=in:ss=0:ns=384:curve=qsin,afade=t=out:ss=8160:ns=1440/u);
  assert.match(graph, /adelay=69540S:all=1/u);
  assert.deepEqual(mix.sfxTakes.map(({ assetId }) => assetId), Array(3).fill('reveal-sting'));
  assert.equal(buildCinematicPlan(timeline({}), registry, publicDir).tracks.cinematicSfx.length, 0);
  assert.equal(buildCinematicPlan(timeline(), registry, publicDir).rhythmic, undefined);
});

test('breath pockets precede the cut, reject intersecting cue windows, and allow touching edges', () => {
  const plan = { breathPockets: [pocket], maxSfxGainDb: -28 };
  const adjust = (offsetMs: number) => buildRhythmicAudioAdjustments(timeline({
    ...plan, semanticCues: [{ ...cue, offsetMs }],
  }), registry, publicDir)!;
  for (const offset of [-500, 0]) {
    const { breathPockets, semanticCues } = adjust(offset);
    assert.deepEqual(breathPockets, [{
      id: 'pause', startSample: cut - 14_400, endSample: cut, depthDb: -30, attackSamples: 4800, releaseSamples: 9600,
    }]);
    assert.equal(semanticCues[0].gainDb, -28);
  }
  for (const offset of [-499.5, -300, -0.5]) assert.throws(() => adjust(offset), /lead overlaps breath pocket pause/u);
  assert.throws(() => buildRhythmicAudioAdjustments(timeline({
    ...plan, semanticCues: [{ ...cue, offsetMs: 0, assetId: 'unregistered' }],
  }), registry, publicDir), /Unregistered semantic SFX/u);
});

test('headroom checks transient peaks within active speech and requires valid VO evidence', () => {
  const stats = { frames: 48_000, sampleRate: 48_000, channels: 2 };
  const signal = (amplitude: number) => ({ stats, rms: () => amplitude, peak: () => amplitude });
  const voice = { ...signal(0.2), rms: (start: number) => start < 24_000 ? 0.2 : 0 };
  const sfx = { ...signal(0.01), peak: (start: number) => start < 24_000 ? 0.01 : 0.9 };
  const stems = { voice, sfx, underscore: signal(0.015), background: signal(0.02) };
  const result = measureVoHeadroom(stems, 14);
  assert.equal(result.activeWindows, 5);
  assert.equal(result.minimumDb, 20);
  assert.ok(result.pass);
  const masked = measureVoHeadroom({ ...stems, sfx: { ...sfx, peak: () => 0.05 } }, 14);
  assert.equal(masked.limitingStem, 'sfx');
  assert.ok(!masked.pass);
  assert.ok(!measureVoHeadroom({ ...stems, voice: signal(0) }, 14).pass);
  assert.ok(!measureVoHeadroom(stems, 14, 48_001).formatPass);
});

test('production mix renders both presets and measures pocket depth on the post-duck beds', async () => {
  const temp = await temporaryAudioDir();
  try {
    const tone = (name: string, hz: number, gain: number) => ffmpeg([
      '-v', 'error', '-f', 'lavfi', '-i', 'aevalsrc=' + gain + '*sin(2*PI*' + hz + '*t):s=48000:d=3',
      '-ac', '2', '-c:a', 'pcm_f32le', path.join(temp, name),
    ]);
    tone('voice.wav', 997, 0.3);
    tone('bed.wav', 113, 0.02);
    const library = {
      ...registry,
      bgm: [{ ...registry.bgm[0], id: 'bed', path: 'bed.wav', durationMs: 3000, loopable: false }],
      ambience: [{ ...registry.ambience[0], id: 'bed', path: 'bed.wav', durationMs: 3000, loopable: false }],
      sfx: registry.sfx.map((asset) => asset.id === cue.assetId ? { ...asset, path: 'bed.wav' } : asset),
    };
    const data = timeline({
      masteringPreset: 'shorts-14lufs', breathPockets: [pocket],
      semanticCues: [{ ...cue, offsetMs: 0, reverse: true, lowpassHz: 1000, fadeInMs: 4, fadeOutMs: 10 }],
    });
    data.voSpans = [{ shotId: 'opening', audioPath: 'voice.wav', globalStartFrame: 0, globalEndFrame: 90, durationFrames: 90 }];
    for (const track of ['ambience', 'score'] as const) {
      const span = {
        id: track, track, assetId: 'bed', globalStartFrame: 0, globalEndFrame: 90, volume: 0.4,
        fadeInFrames: 0, fadeOutFrames: 0,
      };
      if (track === 'score') data.scoreSpans = [span];
      else data.ambienceSpans = [span];
    }
    const output = path.join(temp, 'shorts.wav');
    const encodedOutput = path.join(temp, 'shorts.m4a');
    const stemsDir = path.join(temp, 'stems');
    const mix = await mixCinematic({ timeline: data, registry: library, publicDir: temp, output, encodedOutput, stemsDir });
    assert.ok(mix.qc.pass && mix.headroom?.pass);
    assert.ok(mix.qc.pcm.truePeakDbtp <= -1.5 && mix.qc.aac.truePeakDbtp <= -1.5);
    assert.ok(verifyLoudness(output, 'shorts-14lufs').pass);
    assert.ok(!verifyLoudness(output).pass);

    const readStem = async (name: string) => decodeWav(await fs.readFile(path.join(stemsDir, name)));
    const [bed, voice, sfx] = await Promise.all(['underscore.wav', 'dialogue.wav', 'sfx-post-duck.wav'].map(readStem));
    const ratioDb = (value: number, reference: number) => 20 * Math.log10(value / reference);
    const rms = (stem: typeof bed, startMs: number, endMs: number) => stem.rms(startMs * 48, endMs * 48);
    const level = rms(bed, 700, 1100);
    assert.ok(Math.abs(ratioDb(rms(bed, 1200, 1500), level) + 30) < 0.1);
    assert.ok(rms(bed, 1100, 1200) > rms(bed, 1200, 1500));
    assert.ok(rms(bed, 1500, 1700) > rms(bed, 1200, 1500));
    assert.ok(Math.abs(ratioDb(rms(bed, 1700, 2100), level)) < 0.1);
    assert.ok(Math.abs(ratioDb(rms(voice, 1200, 1500), rms(voice, 700, 1100))) < 0.1);
    assert.equal(sfx.peak(cut - 14_400, cut), 0);
    assert.ok(sfx.peak(cut, cut + 9600) > 0);

    const auditInput = buildLevel6AudioAuditInput({ masterPath: output, timeline: data, stemsDir });
    const audit = await auditLevel6Audio(auditInput);
    assert.ok((audit.minimumHeadroomDb ?? 0) >= 14);
    assert.ok(!audit.issues.some(({ code }) => ['INTEGRATED_LOUDNESS', 'TRUE_PEAK', 'NARRATION_MASKING', 'MASKING_UNVERIFIED'].includes(code)));
    data.rhythmicAudio = RhythmicAudioPlanSchema.parse({ minVoHeadroomDb: 30 });
    const rejected = path.join(temp, 'rejected.wav');
    await assert.rejects(mixCinematic({ timeline: data, registry: library, publicDir: temp, output: rejected }), /VO headroom QC failed/u);
    await assert.rejects(fs.stat(rejected), { code: 'ENOENT' });

    delete data.rhythmicAudio;
    const legacy = path.join(temp, 'legacy.wav');
    const legacyMix = await mixCinematic({ timeline: data, registry: library, publicDir: temp, output: legacy });
    assert.deepEqual(legacyMix.qc.loudnessTarget, loudnessTarget);
    assert.ok(verifyLoudness(legacy).pass);
    assert.ok(!verifyLoudness(legacy, 'shorts-14lufs').pass);
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
});

test('registered audio keeps an explicit commercial-compatible license and named provenance', () => {
  for (const asset of [...rawRegistry.sfx, ...rawRegistry.bgm, ...rawRegistry.ambience]) {
    assert.ok(['ORIGINAL-SYNTH', 'ORIGINAL-INTERNAL', 'CC0-1.0', 'USER-SUPPLIED'].includes(asset.license), asset.id);
    assert.ok(asset.author && asset.source && asset.attribution, asset.id);
    if (asset.license === 'CC0-1.0') assert.ok(asset.licenseUrl && asset.sourceSha256, asset.id);
  }
  for (const voice of rawRegistry.voices) {
    assert.equal(voice.license, 'Apache-2.0', voice.id);
    assert.ok(voice.author && voice.source, voice.id);
  }
});
