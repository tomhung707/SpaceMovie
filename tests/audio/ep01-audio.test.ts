import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import type { RemotionCaption } from '../../contracts/audio.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { resolveManifestShots } from '../../scripts/audio/manifest.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { stabilizeCaptions } from '../../src/audio/subtitles/stabilize.ts';
import { loadAudioRegistry, restorePronunciation, tomhungVoiceProfile } from '../../src/audio/tts/voices.ts';

test('Episode 01 manifest resolves each TomHưng shot using its authored emotion and pause', async () => {
  const project = path.join(root, 'projects/tomhung-ep01-last-guest');
  const [briefJson, settingsJson, registry] = await Promise.all([
    fs.readFile(path.join(project, 'brief.json'), 'utf8'),
    fs.readFile(path.join(project, 'speech-settings.json'), 'utf8'),
    loadAudioRegistry(root),
  ]);
  const brief = BriefSchema.parse(JSON.parse(briefJson));
  const settings = JSON.parse(settingsJson);
  const shots = resolveManifestShots(brief, registry, settings);
  assert.equal(shots.length, 22);
  assert.ok(shots.every(({ shot }) => !shot.silent));
  const emotions = new Set();
  for (const { shot, voiceId, voice, emotion } of shots) {
    assert.equal(voice.options.pauseAfterMs, settings[shot.id].pauseAfterMs, shot.id);
    if (voiceId !== 'voice-tomhung') {
      assert.equal(emotion, undefined, shot.id);
      continue;
    }
    assert.ok(emotion, shot.id);
    assert.equal(emotion, settings[shot.id].emotion, shot.id);
    const profile = tomhungVoiceProfile.emotions[emotion];
    assert.equal(voice.input.voiceId, 'Xuân Vĩnh');
    assert.equal(voice.options.speed, profile.speed, shot.id);
    assert.deepEqual(voice.options.punctuationPauses, profile.punctuationPauses, shot.id);
    assert.deepEqual(voice.options.pronunciationMap, { TomHưng: 'Tôm Hưng' }, shot.id);
    emotions.add(emotion);
  }
  assert.deepEqual(emotions, new Set(['surprised', 'normal', 'worried', 'determined', 'relieved']));

  const { voice, voiceId } = shots.find(({ shot }) => shot.id === 's05')!;
  assert.equal(voiceId, 'voice-tomhung');
  assert.match(voice.pronunciation.spoken, /Tôm Hưng/u);
  const name = [
    token('Cháu', 0, 120, 0.6), token(' là', 120, 200, 0.6),
    token(' Tôm', 200, 220, 0.1), token(' Hưng.', 220, 360, 0.3),
  ];
  const restored = stabilizeCaptions(restorePronunciation(name, voice.pronunciation.replacements.slice(0, 1)));
  assert.equal(restored.captions.map((entry) => entry.text).join(''), 'Cháu là TomHưng.');
  assert.equal(restored.captions.at(-1)!.endMs, 360);
});

function token(text: string, startMs: number, endMs: number, confidence: number | null): RemotionCaption {
  return { text, startMs, endMs, timestampMs: startMs, confidence };
}

test('adjacent low-confidence syllables and short spikes become one phrase on aligned timings', () => {
  const tokens = [
    token('Khoan!', 0, 200, 0.9),
    token(' Ngoài', 300, 315, 0.9),
    token(' hiên', 320, 410, 0.14),
    token(' có', 410, 555, 0.08),
    token(' người.', 555, 800, 0.8),
    token(' Thật à?', 1_150, 1_600, null),
  ];
  const expected = [
    tokens[0], token(' Ngoài hiên có', 300, 555, 0.08), tokens[4], tokens[5],
  ];
  assert.deepEqual(stabilizeCaptions(tokens), { captions: expected, fallbackCount: 1 });
  assert.deepEqual(stabilizeCaptions(tokens), { captions: expected, fallbackCount: 1 });
  assert.equal(expected.map((entry) => entry.text).join(''), tokens.map((entry) => entry.text).join(''));
});

test('fallback borrows an aligned neighbor without crossing punctuation or a pause', () => {
  const tokens = [
    token('Chờ', 0, 170, 0.9),
    token(' đã!', 170, 175, 0.5),
    token(' Khoan', 175, 205, 0.15),
    token(' nào.', 205, 430, 0.8),
    token(' Ừ.', 800, 819, 0.1),
  ];
  assert.deepEqual(stabilizeCaptions(tokens), {
    captions: [token('Chờ đã!', 0, 175, 0.5), ...tokens.slice(2)],
    fallbackCount: 1,
  });
});
