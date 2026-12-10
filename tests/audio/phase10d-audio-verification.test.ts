import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { auditLevel6Audio, buildLevel6AudioAuditInput, inspectWav } from '../../src/audio/audio-qa.ts';
import { hash, root } from '../../src/audio/local-runtime.ts';
import { duckingKeyframes, masterSampleRate as rate } from '../../src/audio/mix/cinematic.ts';
import { mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';

const assetLibrary = CinematicAudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const samplesPerFrame = rate / 30;
const utteranceText = 'ESA: 3 cm.';
const spokenText = 'ê ét a: 3 xen ti mét.';
const whoosh = 'cinematic-threshold-whoosh';

function tone(filename: string, hz: number, amplitude: number, durationMs = 3000, onsetMs = 0, endMs = durationMs) {
  const frames = durationMs * rate / 1000;
  const wav = Buffer.alloc(44 + frames * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  for (let i = onsetMs * rate / 1000; i < endMs * rate / 1000; i++) {
    const value = Math.round(amplitude * 32_767 * Math.sin(2 * Math.PI * hz * i / rate));
    wav.writeInt16LE(value, 44 + i * 4);
    wav.writeInt16LE(value, 46 + i * 4);
  }
  return fs.writeFile(filename, wav);
}

function makeTimeline(ambienceId: string, scoreId: string) {
  const cue = (assetId: string, localFrame: number, source: 'manual-brief' | 'motion-contact') => ({
    id: assetId, type: assetId, sfxAssetId: assetId, shotId: 'shot', localFrame, globalFrame: localFrame,
    durationFrames: 6, volume: 0.2, source,
  });
  return CompiledTimelineSchema.parse({
    schemaVersion: '2.0', briefId: 'audio-test', title: 'Audio test', width: 1920, height: 1080,
    fps: 30, totalFrames: 90, totalDurationMs: 3000, style: 'test', timingSource: 'aligned-vo',
    captionStyle: { fontFamily: 'Arial', fontSize: 58, color: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 4 },
    shots: [{
      id: 'shot', index: 0, localDurationFrames: 90, globalStartFrame: 0, globalEndFrame: 90,
      transitionIn: { type: 'cut', overlapFrames: 0 }, background: 'room', character: 'host', motion: 'present',
      expression: 'neutral', camera: 'static', seed: 42, captions: [],
      contactEvents: [{ type: 'footstep', localFrame: 35, intensity: 0.2 }],
      motionScene: { motionEvents: [18, 28].map((frame) => ({ frame, type: 'portal-transition' })) },
    }],
    voSpans: [
      { shotId: 'shot', track: 'narration', audioPath: 'voice.wav', globalStartFrame: 6, globalEndFrame: 66, durationFrames: 60 },
      { shotId: 'shot', track: 'dialogue', audioPath: 'voice.wav', globalStartFrame: 66, globalEndFrame: 90, durationFrames: 24 },
    ],
    sfxCues: [cue(whoosh, 18, 'manual-brief'), cue('footstep', 35, 'motion-contact')],
    ambienceSpans: [{ id: 'ambience', assetId: ambienceId, track: 'ambience', globalStartFrame: 0, globalEndFrame: 90, fadeInFrames: 0, fadeOutFrames: 0 }],
    scoreSpans: [{ id: 'score', assetId: scoreId, track: 'score', globalStartFrame: 0, globalEndFrame: 90, fadeInFrames: 0, fadeOutFrames: 0 }],
    ducking: { baseGain: 1, duckedGain: 0.25, attackFrames: 3, releaseFrames: 6 },
  });
}

function makeManifest(normalizedText: string) {
  return VoManifestSchema.parse({
    schemaVersion: '2.0', briefId: 'audio-test', timingSource: 'aligned-vo', audioHash: 'a'.repeat(64),
    utterances: [{
      shotId: 'shot', text: utteranceText, normalizedText, voiceId: 'narrator-vi-explainer',
      pronunciationMap: { ESA: 'ê ét a', cm: 'xen ti mét' }, model: 'fixture', paramsHash: 'b'.repeat(64),
      audioPath: 'voice.wav', durationMs: 2000, sampleRate: rate, timingSource: 'aligned-vo',
      captions: ['ESA:', ' 3', ' cm.'].map((text, i) => ({ text, startMs: 100 + 400 * i, endMs: 400 + 400 * i, timestampMs: null, confidence: 0.99 })),
    }],
  });
}

function floatSamples(filename: string) {
  return execFileSync('ffmpeg', ['-v', 'error', '-i', filename, '-f', 'f32le', '-c:a', 'pcm_f32le', '-'], { maxBuffer: 2 * 1024 * 1024 });
}

test('Phase 10D mix publishes common-origin stems and supports a complete Level 6 audit', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'audio-10d-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const stemsDir = path.join(dir, 'stems');
  const masterPath = path.join(dir, 'master.wav');
  const repeatMixPath = path.join(dir, 'repeat.wav');
  const ambience = { ...assetLibrary.ambience[0], path: 'ambience.wav', durationMs: 3000, loopable: false };
  const score = { ...assetLibrary.bgm.find(({ id }) => id !== 'calm-pulse-bgm')!, path: 'score.wav', durationMs: 3000, loopable: false };
  const registry = {
    ...assetLibrary, ambience: [ambience], bgm: [score],
    sfx: [whoosh, 'footstep'].map((id) => ({
      ...assetLibrary.sfx.find((asset) => asset.id === id)!, path: id + '.wav', variantIds: undefined,
    })),
  };
  const timeline = makeTimeline(ambience.id, score.id);
  await Promise.all([
    tone(path.join(dir, 'voice.wav'), 997, 0.18, 2000, 100, 1800),
    tone(path.join(dir, 'ambience.wav'), 241, 0.007), tone(path.join(dir, 'score.wav'), 673, 0.007),
    tone(path.join(dir, 'footstep.wav'), 463, 0.02), tone(path.join(dir, whoosh + '.wav'), 557, 0.02),
  ]);
  const mix = { timeline, registry, publicDir: dir };
  await mixCinematic({ ...mix, output: masterPath, stemsDir });
  await mixCinematic({ ...mix, output: repeatMixPath });
  assert.equal(hash(await fs.readFile(masterPath)), hash(await fs.readFile(repeatMixPath)));

  const sampleCounts = await Promise.all(['dialogue', 'background', 'sfx', 'ambience', 'bgm'].map(async (name) => {
    const wav = await inspectWav(path.join(stemsDir, `${name}.wav`));
    assert.equal(wav.sampleRate, rate, name);
    assert.equal(wav.channels, 2, name);
    return wav.frames;
  }));
  assert.deepEqual(sampleCounts, Array(5).fill(timeline.totalFrames * samplesPerFrame));

  const [voice, background, narration, dialogue, foley, fx, ambiencePcm, scorePcm, sfx] =
    ['dialogue', 'background', 'narration', 'dialogue-track', 'foley', 'cinematicSfx', 'ambience', 'bgm', 'sfx']
      .map((name) => floatSamples(path.join(stemsDir, `${name}.wav`)));
  const gains = duckingKeyframes(timeline);
  const sample = (pcm: Buffer, i: number) => pcm.readFloatLE(i * 4);
  for (let i = 0; i < voice.length / 4; i += 137) {
    const frame = Math.floor(i / 2 / samplesPerFrame);
    const fraction = (Math.floor(i / 2) % samplesPerFrame) / samplesPerFrame;
    const gain = gains[frame] + (gains[frame + 1] - gains[frame]) * fraction;
    const expectedBed = 0.70 * gain * (sample(ambiencePcm, i) + sample(scorePcm, i) + sample(fx, i))
      + 0.58 * Math.sqrt(gain) * sample(foley, i);
    assert.ok(Math.abs(sample(background, i) - expectedBed) < 1e-8, `bed sample ${i}`);
    assert.equal(sample(voice, i), Math.fround(sample(narration, i) + sample(dialogue, i)));
    assert.equal(sample(sfx, i), Math.fround(sample(foley, i) + sample(fx, i)));
  }
  const speechStart = (6 * samplesPerFrame + rate / 10) * 8;
  assert.ok(voice.subarray(0, speechStart).every((byte) => byte === 0));
  assert.ok(voice.subarray(speechStart, speechStart + 64).some((byte) => byte !== 0));

  const options = { ...mix, masterPath, repeatMixPath, stemsDir, manifest: makeManifest(utteranceText) };
  const input = buildLevel6AudioAuditInput(options);
  assert.equal(input.pronunciationFixtures?.[0].spoken, spokenText);
  assert.deepEqual(input.motion?.expected.map(({ globalFrame }) => globalFrame).sort((a, b) => a - b), [18, 35]);
  const result = await auditLevel6Audio(input);
  assert.equal(result.status, 'pass', JSON.stringify(result.issues));
  assert.deepEqual(result.unverifiedChecks, []);
  assert.ok(result.minimumHeadroomDb! >= 12);
  assert.deepEqual(result.speechTiming, [{
    shotId: 'shot', speechOnsetMs: 100, speechEndMs: 1800, trailingSilenceMs: 200, lowConfidenceTokens: [],
  }]);

  await t.test('flags a masked mix and a mismatching repeat', async () => {
    const bad = await auditLevel6Audio({ ...input, repeatMixPath: input.backgroundStemPath, backgroundStemPath: input.voiceStemPath });
    assert.deepEqual(bad.issues.map(({ code }) => code).sort(), ['MIX_SIGNATURE_MISMATCH', 'NARRATION_MASKING']);
  });

  await t.test('flags corrupted pronunciation, captions, and desynced marker and contact cues', async () => {
    const manifest = makeManifest('ESA: 3 ki lô mét.');
    manifest.utterances[0].captions[0].confidence = 0.1;
    manifest.utterances[0].captions[2].text = ' km.';
    const badTimeline = structuredClone(timeline);
    badTimeline.sfxCues[0].globalFrame += 3;
    badTimeline.sfxCues[1].volume = 0;
    const bad = await auditLevel6Audio(buildLevel6AudioAuditInput({ ...options, manifest, timeline: badTimeline }));
    assert.equal(bad.issues.filter(({ code }) => code === 'GESTURE_SFX_DESYNC').length, 2);
    assert.ok(bad.issues.some(({ code, subject }) => code === 'PRONUNCIATION_FIXTURE' && subject === 'shot'));
    assert.deepEqual(bad.speechTiming[0].lowConfidenceTokens.map(({ text }) => text), ['ESA:']);
    assert.ok(bad.unverifiedChecks.includes('ALIGNMENT_FALLBACK'));
  });

  await t.test('lists checks with absent evidence explicitly', async () => {
    const incomplete = await auditLevel6Audio(buildLevel6AudioAuditInput({ masterPath }));
    assert.ok(incomplete.unverifiedChecks.includes('MASKING_UNVERIFIED'));
    assert.ok(incomplete.unverifiedChecks.includes('MIX_REPRODUCIBILITY_UNVERIFIED'));
    assert.ok(incomplete.unverifiedChecks.includes('PRONUNCIATION_UNVERIFIED'));
    assert.ok(incomplete.unverifiedChecks.includes('SFX_SYNC_UNVERIFIED'));
    assert.ok(incomplete.unverifiedChecks.includes('SPEECH_TIMING_UNVERIFIED'));
  });
});
