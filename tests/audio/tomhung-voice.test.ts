import assert from 'node:assert/strict';
import test from 'node:test';
import { root } from '../../src/audio/local-runtime.ts';
import { VIENEU_MODEL, vieneuProvider } from '../../src/audio/tts/vieneu.ts';
import {
  loadAudioRegistry, resolveVoice, restorePronunciation, TOMHUNG_VOICE_ID,
  tomhungEmotionSchema, tomhungVoiceProfile, voiceOptionsSchema,
} from '../../src/audio/tts/voices.ts';

test('TomHưng registry lock agrees with the profile and uses a separate bundled preset', async () => {
  const registry = await loadAudioRegistry(root);
  const voice = registry.voices.find(({ id }) => id === TOMHUNG_VOICE_ID);
  assert.ok(voice);
  assert.deepEqual({
    locked: voice.locked, lockVersion: voice.lockVersion, characterId: voice.characterId,
    role: voice.role, region: voice.region, modelFingerprint: voice.modelFingerprint,
    profilePath: voice.profilePath, license: voice.license, compatibleRigs: voice.compatibleRigs,
    sampleRate: voice.sampleRate, preset: voice.preset,
  }, {
    locked: true, lockVersion: '1.0.0', characterId: 'tomhung-v1',
    role: 'dialogue', region: 'Bắc', modelFingerprint: 'b5daee790bf7f94da74232259b4d8388dd2b80a7',
    profilePath: 'src/audio/tts/tomhung-voice-profile.json', license: 'Apache-2.0',
    compatibleRigs: ['stickman-v1', 'hd2d-sprite-v1'], sampleRate: 48_000, preset: 'Xuân Vĩnh',
  });
  assert.equal(voice.preset, tomhungVoiceProfile.preset);
  assert.equal(voice.modelFingerprint, tomhungVoiceProfile.modelFingerprint);
  const line = 'Xin chào.';
  const resolved = resolveVoice(registry, voice.id, line);
  assert.equal(resolved.role, 'dialogue');
  assert.equal(resolved.input.voiceId, 'Xuân Vĩnh');
  for (const id of ['narrator-vi-cinematic', 'voice-gatekeeper', 'voice-traveler', 'voice-villager']) {
    assert.notEqual(resolveVoice(registry, id, line).input.voiceId, resolved.input.voiceId);
  }
  assert.throws(() => resolveVoice({ ...registry, voices: [{ ...voice, locked: false }] }, voice.id, line), /locked voice profile/u);

  const provider = vieneuProvider('onnx', async () => assert.fail('The worker must not run with a different preset'));
  await assert.rejects(provider.synthesize({
    shotId: 'test', text: line, voiceId: voice.id, model: VIENEU_MODEL, preset: 'Thiện Minh', outPath: '',
  }), /requires the locked voice preset/u);
});

test('TomHưng restores exact written spelling across aligned syllables and punctuation', async () => {
  const registry = await loadAudioRegistry(root);
  const text = 'TomHưng, nghe này — TomHưng!';
  const { pronunciation } = resolveVoice(registry, TOMHUNG_VOICE_ID, text);
  assert.equal(pronunciation.spoken, 'Tôm Hưng, nghe này — Tôm Hưng!');
  const tokens = ['Tôm', ' Hưng,', ' nghe', ' này —', ' Tôm', ' Hưng!'].map((word, index) => ({
    text: word, startMs: index * 100, endMs: index * 100 + 90, timestampMs: index * 100, confidence: 0.8,
  }));
  const captions = restorePronunciation(tokens, pronunciation.replacements);
  assert.equal(captions.map((caption) => caption.text).join(''), text);
  assert.deepEqual(captions.map(({ text, startMs, endMs }) => [text, startMs, endMs]), [
    ['TomHưng,', 0, 190], [' nghe', 200, 290], [' này —', 300, 390], [' TomHưng!', 400, 590],
  ]);
});

test('all five TomHưng emotions use their locked preset with distinct tempo and pauses', async () => {
  const registry = await loadAudioRegistry(root);
  const line = 'TomHưng đây. Khoan, ai vừa mở cửa?';
  const expected = {
    // Speed, comma, sentence, clause, ellipsis and final pause in milliseconds.
    normal: [1.02, 125, 245, 175, 335, 80],
    worried: [0.90, 250, 360, 275, 580, 200],
    surprised: [1.12, 95, 185, 135, 245, 70],
    determined: [0.98, 130, 260, 165, 320, 100],
    relieved: [0.95, 180, 330, 235, 435, 240],
  };
  for (const emotion of tomhungEmotionSchema.options) {
    const { input } = resolveVoice(registry, TOMHUNG_VOICE_ID, line, { emotion });
    assert.ok(input.punctuationPauses);
    const { commaMs, sentenceMs, clauseMs, ellipsisMs } = input.punctuationPauses;
    assert.deepEqual([input.speed, commaMs, sentenceMs, clauseMs, ellipsisMs, input.pauseAfterMs], expected[emotion], emotion);
    assert.equal(input.voiceId, tomhungVoiceProfile.preset);
    assert.equal(input.text, 'Tôm Hưng đây. Khoan, ai vừa mở cửa?');
  }
  assert.deepEqual(resolveVoice(registry, TOMHUNG_VOICE_ID, line), resolveVoice(registry, TOMHUNG_VOICE_ID, line, { emotion: 'normal' }));
  const { input } = resolveVoice(registry, TOMHUNG_VOICE_ID, line, {
    emotion: 'worried', punctuationPauses: { commaMs: 0 },
  });
  assert.equal(input.punctuationPauses?.commaMs, 0);
  assert.equal(input.punctuationPauses?.sentenceMs, 360);
  assert.equal(voiceOptionsSchema.safeParse({ emotion: 'angry' }).success, false);
  assert.throws(() => resolveVoice(registry, 'narrator-vi-cinematic', line, { emotion: 'worried' }), /style is set by the preset voice/u);
});
