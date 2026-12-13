import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { nativeStemProfileMatches } from '../../src/production/native-stem-cache.ts';
import { masterSampleRate } from '../../src/audio/mix/sound-library.ts';

function stereoWav(frames: number) {
  const wav = Buffer.alloc(44 + frames * 4);
  wav.write('RIFF');
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(masterSampleRate, 24);
  wav.writeUInt32LE(masterSampleRate * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(frames * 4, 40);
  return wav;
}

test('Native donor cache accepts a full export and requires valid WAVs for the requested profile', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'native-stem-cache-'));
  t.after(() => {
    for (const entry of fs.readdirSync(directory)) fs.unlinkSync(path.join(directory, entry));
    fs.rmdirSync(directory);
  });
  const timeline = { fps: 30 as const, totalFrames: 1, rhythmicAudio: {
    masteringPreset: 'shorts-14lufs' as const, audioMixPreset: 'cinematic-balanced' as const,
    autoSoundDirection: true, breathPockets: [], semanticCues: [],
    maxSfxGainDb: -8, minVoHeadroomDb: 5,
  }};
  const frameCount = masterSampleRate / timeline.fps;
  const write = (name: string, content = stereoWav(frameCount)) =>
    fs.writeFileSync(path.join(directory, name + '.wav'), content);
  const donor = ['dialogue', 'ambience', 'bgm', 'background', 'sfx', 'underscore', 'sfx-post-duck'];
  donor.forEach((name) => write(name));
  assert.equal(nativeStemProfileMatches(directory, timeline, true), true);
  assert.equal(nativeStemProfileMatches(directory, timeline, false), false);

  for (const name of ['narration', 'dialogue-track', 'foley', 'score', 'cinematicSfx']) write(name);
  assert.equal(nativeStemProfileMatches(directory, timeline, true), true);
  assert.equal(nativeStemProfileMatches(directory, timeline, false), true);

  fs.unlinkSync(path.join(directory, 'bgm.wav'));
  for (const mode of [false, true]) assert.equal(nativeStemProfileMatches(directory, timeline, mode), false);
  for (const invalid of [Buffer.alloc(0), Buffer.from('not a WAV'), stereoWav(1)]) {
    write('bgm', invalid);
    for (const mode of [false, true]) assert.equal(nativeStemProfileMatches(directory, timeline, mode), false);
  }
  write('bgm');
  assert.equal(nativeStemProfileMatches(directory, timeline, true), true);
});
