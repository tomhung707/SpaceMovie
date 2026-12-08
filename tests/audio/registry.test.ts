import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { normalizeText } from '../../src/audio/local-runtime.ts';
import { DEFAULT_VOICE } from '../../src/audio/tts/vieneu.ts';

test('registered contact sounds cover all motions and have measured WAV durations', () => {
  const audio = AudioRegistrySchema.parse(JSON.parse(fs.readFileSync('assets/audio.registry.json', 'utf8')));
  const visual = VisualRegistrySchema.parse(JSON.parse(fs.readFileSync('assets/visual.registry.json', 'utf8')));
  const known = new Map(audio.sfx.map((asset) => [asset.id, asset]));
  assert.equal(known.size, audio.sfx.length);
  for (const motion of visual.motions) {
    for (const contact of motion.emitsContacts) {
      const asset = known.get(contact);
      assert.ok(asset, `${motion.id} emits unregistered ${contact}`);
      assert.ok(motion.compatibleRigs?.every((id) => asset.compatibleRigs?.includes(id)));
    }
  }
  for (const asset of audio.sfx) {
    const wav = fs.readFileSync(asset.preview);
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.toString('ascii', 36, 40), 'data');
    assert.equal(Math.ceil(wav.readUInt32LE(40) * 1000 / wav.readUInt32LE(28)), asset.durationMs);
  }
  assert.ok(audio.voices.some((voice) => voice.id === DEFAULT_VOICE));
});

test('text normalization preserves accents and Vietnamese multi-syllable spelling', () => {
  assert.equal(normalizeText(`  ${'Đà Nẵng'.normalize('NFD')}\r\n Nguyễn\tThị Ánh! `), 'Đà Nẵng Nguyễn Thị Ánh!');
});
