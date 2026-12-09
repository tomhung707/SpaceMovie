import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { measureLoopSeam } from '../../src/audio/mix/master-qc.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { VIENEU_MODEL, vieneuProvider } from '../../src/audio/tts/vieneu.ts';
import { COSMIC_PRONUNCIATION_MAP, EXPLAINER_VOICE_ID, loadAudioRegistry, resolveVoice } from '../../src/audio/tts/voices.ts';

const source = 'scripts/audio/make_cosmic_assets.py';
const rigs = ['cosmic-vector-v1', 'stickman-v1'];
const effects = [
  'cosmic-whoosh', 'cosmic-pop', 'cosmic-scale-ping', 'cosmic-orbit-chime', 'cosmic-impact-soft',
];
const raw: unknown = JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8'));
const registry = CinematicAudioRegistrySchema.parse(raw);

test('cosmic assets are registered with original provenance and mixing metadata', () => {
  for (const library of [registry, AudioRegistrySchema.parse(raw)]) {
    for (const id of effects) {
      const asset = library.sfx.find((entry) => entry.id === id);
      assert.ok(asset, id);
      assert.deepEqual(asset.spatialDefault, { pan: 0, distance: 1 }, id);
      assert.ok(asset.defaultVolume > 0 && asset.defaultVolume <= 1, id);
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
});

const assetGroups = [
  { group: 'sfx', ids: effects },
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
      }
    });
  }
}

test('narrator-vi-explainer resolves to the Vietnamese VieNeu preset with brisk delivery', async () => {
  const voices = await loadAudioRegistry(root);
  const entry = voices.voices.find(({ id }) => id === EXPLAINER_VOICE_ID);
  assert.ok(entry);
  assert.equal(entry.provider, 'vieneu-v3-turbo');
  assert.equal(entry.language, 'vi');
  assert.equal(entry.sampleRate, 48_000);
  assert.equal(entry.license, 'Apache-2.0');
  const voice = resolveVoice(voices, entry.id, 'NASA dùng AU.', { pronunciationMap: COSMIC_PRONUNCIATION_MAP });
  assert.equal(voice.role, 'narrator');
  assert.equal(voice.input.voiceId, 'Thiện Minh');
  assert.equal(voice.input.text, 'Na-sa dùng đơn vị thiên văn.');
  assert.equal(voice.input.speed, 1.04);
  assert.deepEqual(voice.input.punctuationPauses, { commaMs: 130, clauseMs: 190, sentenceMs: 280, ellipsisMs: 360 });
});

test('VieNeu receives explainer delivery defaults and shot overrides with an explicit manifest preset', async () => {
  const received = new Error('Speech worker input verified');
  const provider = vieneuProvider('onnx', async (input) => {
    assert.ok('audioPath' in input && typeof input.audioPath === 'string');
    const { audioPath, ...speech } = input;
    assert.equal(path.basename(audioPath), 'voice.wav');
    assert.deepEqual(speech, {
      voiceId: 'Thiện Minh', text: 'Hôm nay, chúng ta quan sát sao Chổi.', speed: 1.04,
      punctuationPauses: { clauseMs: 190, commaMs: 150, ellipsisMs: 360, sentenceMs: 280 },
      backend: 'onnx',
    });
    throw received;
  });
  await assert.rejects(provider.synthesize({
    shotId: 'cosmic-delivery', text: 'Hôm nay, chúng ta quan sát sao Chổi.',
    voiceId: EXPLAINER_VOICE_ID, preset: 'Thiện Minh', model: VIENEU_MODEL,
    options: { punctuationPauses: { commaMs: 150 } },
    outPath: path.join(root, '.cache', 'unused-cosmic-delivery.wav'),
  }), received);
});
