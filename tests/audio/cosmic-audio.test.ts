import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { measureLoopSeam } from '../../src/audio/mix/master-qc.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { VIENEU_MODEL, vieneuProvider } from '../../src/audio/tts/vieneu.ts';
import {
  COSMIC_PRONUNCIATION_MAP, EXPLAINER_VOICE_ID, loadAudioRegistry, preparePronunciation,
  resolveVoice, restorePronunciation, speechOptionsSchema,
} from '../../src/audio/tts/voices.ts';

const source = 'scripts/audio/make_cosmic_assets.py';
const rigs = ['cosmic-vector-v1', 'stickman-v1'];
const effectTags = {
  'cosmic-whoosh': ['transition'],
  'cosmic-pop': ['reveal'],
  'cosmic-scale-ping': ['reveal', 'metric'],
  'cosmic-orbit-chime': ['orbit', 'light'],
  'cosmic-impact-soft': ['dramatic-shift'],
};
const raw: unknown = JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8'));
const registry = CinematicAudioRegistrySchema.parse(raw);

test('cosmic assets are registered with original provenance and mixing metadata', () => {
  const { sfx: catalogue } = raw as { sfx: { id: string; tags?: string[] }[] };
  for (const library of [registry, AudioRegistrySchema.parse(raw)]) {
    for (const id of Object.keys(effectTags)) {
      const asset = library.sfx.find((entry) => entry.id === id);
      assert.ok(asset, id);
      assert.deepEqual(asset.spatialDefault, { pan: 0, distance: 1 }, id);
      assert.ok(asset.defaultVolume > 0 && asset.defaultVolume <= 1, id);
      assert.ok(asset.notes, id);
    }
    const ambience = library.ambience.find(({ id }) => id === 'deep-space-bed');
    assert.equal(ambience?.trackRole, 'ambience');
    assert.equal(ambience.loopable, true);
    const score = library.bgm.find(({ id }) => id === 'cosmic-curiosity-bed');
    assert.equal(score?.trackRole, 'score');
    assert.equal(score.loopable, true);
    assert.equal(score.bpm, 96);
    assert.equal(score.mood, 'curious');
  }
  for (const [id, tags] of Object.entries(effectTags)) {
    const registeredTags = catalogue.find((entry) => entry.id === id)?.tags;
    assert.ok(tags.every((tag) => registeredTags?.includes(tag)), id);
  }
});

const assetGroups = [
  { group: 'sfx', ids: Object.keys(effectTags) },
  { group: 'ambience', ids: ['deep-space-bed'] },
  { group: 'bgm', ids: ['cosmic-curiosity-bed'] },
] as const;

for (const { group, ids } of assetGroups) {
  for (const id of ids) {
    test(`${id} is a 48 kHz stereo PCM16 WAV with the registered duration and peak headroom`, async () => {
      const asset = registry[group].find((entry) => entry.id === id);
      assert.ok(asset, id);
      assert.equal(asset.path, `${group}/${id}.wav`);
      assert.equal(asset.source, source);
      assert.equal(asset.license, 'ORIGINAL-INTERNAL');
      assert.equal(asset.preview, `public/${asset.path}`);
      assert.deepEqual(asset.compatibleRigs, rigs);
      const filename = path.join(root, asset.preview);
      const wav = await fs.readFile(filename);
      assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
      assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
      assert.equal(wav.readUInt32LE(16), 16);
      assert.equal(wav.readUInt16LE(20), 1);
      assert.equal(wav.readUInt16LE(22), 2);
      assert.equal(wav.readUInt32LE(24), 48_000);
      assert.equal(wav.readUInt16LE(34), 16);
      assert.equal(wav.toString('ascii', 36, 40), 'data');
      const payloadSize = wav.readUInt32LE(40);
      assert.equal(payloadSize, wav.length - 44);
      assert.equal(payloadSize % 4, 0);
      assert.ok(Math.abs(payloadSize / 192 - asset.durationMs) <= 5);

      let peak = 0;
      for (let offset = 44; offset < wav.length; offset += 2) {
        peak = Math.max(peak, Math.abs(wav.readInt16LE(offset)));
      }
      const dbfs = 20 * Math.log10(peak / 32_768);
      assert.ok(peak > 0 && dbfs <= -1.0, `${dbfs.toFixed(2)} dBFS`);
      if (group !== 'sfx') {
        const seam = await measureLoopSeam(filename);
        assert.ok(seam.pass, JSON.stringify(seam.channels));
        assert.deepEqual(seam.channels.map(({ jumpLsb }) => jumpLsb), [0, 0]);
      }
    });
  }
}

test('narrator-vi-explainer keeps the bundled VieNeu preset at natural speed with short pauses', async () => {
  const voices = await loadAudioRegistry(root);
  const entry = voices.voices.find(({ id }) => id === EXPLAINER_VOICE_ID);
  assert.ok(entry);
  assert.equal(entry.provider, 'vieneu-v3-turbo');
  assert.equal(entry.language, 'vi');
  assert.equal(entry.sampleRate, 48_000);
  assert.equal(entry.license, 'Apache-2.0');
  const voice = resolveVoice(voices, entry.id, 'NASA dùng AU.');
  assert.equal(voice.role, 'narrator');
  assert.equal(voice.input.voiceId, 'Thiện Minh');
  assert.equal(voice.input.text, 'Na-sa dùng đơn vị thiên văn.');
  const speed = voice.options.speed;
  assert.ok(speed !== undefined && speed >= 0.95 && speed <= 1.02);
  assert.deepEqual(voice.input.punctuationPauses, { commaMs: 120, clauseMs: 175, sentenceMs: 250, ellipsisMs: 320 });
  assert.equal(voice.input.pauseAfterMs, undefined);
  assert.equal(resolveVoice(voices, entry.id, 'NASA dùng AU.', {
    pronunciationMap: { nasa: 'Na sa' },
  }).input.text, 'Na sa dùng đơn vị thiên văn.');
  assert.equal(resolveVoice(voices, 'narrator-vi-cinematic', 'NASA dùng AU.').input.text, 'NASA dùng AU.');
});

test('astronomy terms expand for speech and restore written units within their aligned caption ranges', () => {
  const written = '“NASA,” NOAA, LIGO và ISS: 1 AU là 149,6 triệu km; 29,78 km/s.';
  const { pronunciationMap } = speechOptionsSchema.parse({ pronunciationMap: COSMIC_PRONUNCIATION_MAP });
  const { spoken, replacements } = preparePronunciation(written, pronunciationMap);
  const alignedPieces = [
    '“Na', '-sa,”', ' Nô', '-a,', ' Lai-gô', ' và', ' Trạm', ' Vũ', ' trụ', ' Quốc', ' tế:', ' 1',
    ' đơn', ' vị', ' thiên', ' văn', ' là', ' 149,6', ' triệu', ' ki', ' lô', ' mét;', ' 29,78',
    ' ki', ' lô', ' mét', ' trên', ' giây.',
  ];
  assert.equal(spoken, alignedPieces.join(''));
  const aligned = alignedPieces.map((text, index) => ({
    text, startMs: index * 100, endMs: index * 100 + 90, timestampMs: index * 100,
    confidence: index === 1 ? 0.8 : 0.95,
  }));
  const restored = restorePronunciation(aligned, replacements);
  assert.equal(restored.map(({ text }) => text).join(''), written);
  assert.deepEqual(restored[0], {
    text: '“NASA,”', startMs: 0, endMs: 190, timestampMs: 0, confidence: 0.8,
  });
  assert.deepEqual(restored.at(-1), {
    text: ' km/s.', startMs: 2300, endMs: 2790, timestampMs: 2300, confidence: 0.95,
  });
  assert.equal(preparePronunciation('NASA2, dặmkm và Au.', pronunciationMap).spoken,
    'NASA2, dặmkm và đơn vị thiên văn.');
  assert.equal(speechOptionsSchema.safeParse({ pronunciationMap: { 'km//s': 'ki lô mét trên giây' } }).success, false);
  assert.equal(speechOptionsSchema.safeParse({ pronunciationMap: { km: 'km/s' } }).success, false);
});

test('CO2 restores to one caption while black hole terms keep their word timings', async () => {
  const written = 'Chân trời sự kiện, CO2 và lực thủy triều.';
  const voices = await loadAudioRegistry(root);
  const { input, pronunciation } = resolveVoice(voices, EXPLAINER_VOICE_ID, written.replace(' CO2', '  CO2').normalize('NFD'));
  const alignedPieces = ['Chân', ' trời', ' sự', ' kiện,', ' xê', ' ô', ' hai', ' và', ' lực', ' thủy', ' triều.'];
  assert.equal(input.text, alignedPieces.join(''));

  const aligned = alignedPieces.map((text, index) => ({
    text, startMs: index * 100, endMs: index * 100 + 90, timestampMs: index * 100,
    confidence: index === 5 ? 0.8 : 0.95,
  }));
  const restored = restorePronunciation(aligned, pronunciation.replacements);
  assert.equal(restored.map(({ text }) => text).join(''), written);
  assert.deepEqual(restored, [
    ...aligned.slice(0, 4),
    { text: ' CO2', startMs: 400, endMs: 690, timestampMs: 400, confidence: 0.8 },
    ...aligned.slice(7),
  ]);
  assert.equal(preparePronunciation('CO20, XCO2, CO2x và co2.', COSMIC_PRONUNCIATION_MAP).spoken,
    'CO20, XCO2, CO2x và xê ô hai.');
});

test('VieNeu receives explainer delivery defaults and shot overrides with an explicit manifest preset', async () => {
  const received = new Error('Speech worker input verified');
  const provider = vieneuProvider('onnx', async (input) => {
    assert.ok('audioPath' in input && typeof input.audioPath === 'string');
    const { audioPath, ...speech } = input;
    assert.equal(path.basename(audioPath), 'voice.wav');
    assert.deepEqual(speech, {
      voiceId: 'Thiện Minh', text: 'Hôm nay, Na-sa dùng đơn vị thiên văn.',
      punctuationPauses: { clauseMs: 175, commaMs: 150, ellipsisMs: 320, sentenceMs: 250 },
      backend: 'onnx',
    });
    throw received;
  });
  await assert.rejects(provider.synthesize({
    shotId: 'cosmic-delivery', text: 'Hôm nay, NASA dùng AU.',
    voiceId: EXPLAINER_VOICE_ID, preset: 'Thiện Minh', model: VIENEU_MODEL,
    options: { punctuationPauses: { commaMs: 150 } },
    outPath: path.join(root, '.cache', 'unused-cosmic-delivery.wav'),
  }), received);
});
