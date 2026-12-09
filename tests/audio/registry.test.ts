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
  const phase6bBuilt = fs.existsSync('public/audio/phase6b');
  for (const asset of audio.sfx) {
    if (asset.path.startsWith('audio/phase6b/') && !phase6bBuilt) continue;
    const wav = fs.readFileSync(asset.preview);
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.toString('ascii', 36, 40), 'data');
    assert.equal(Math.ceil(wav.readUInt32LE(40) * 1000 / wav.readUInt32LE(28)), asset.durationMs);
  }
  assert.ok(audio.voices.some((voice) => voice.id === DEFAULT_VOICE));
});

test('the semantic sound catalogue identifies every file and documents source rights', () => {
  const { sfx, bgm, ambience } = JSON.parse(fs.readFileSync('assets/audio.registry.json', 'utf8'));
  const catalogue: Array<{
    id: string; path: string; libraryGroup: string; tags: string[];
    author: string; attribution: string; license: string; source: string;
    sourceFile?: string; sourceSha256?: string; sourceDownloadUrl?: string; licenseUrl?: string;
  }> = [...sfx, ...bgm, ...ambience];
  assert.equal(new Set(catalogue.map(({ id }) => id)).size, catalogue.length);
  assert.equal(new Set(catalogue.map(({ path }) => path)).size, catalogue.length);
  for (const entry of catalogue) {
    assert.ok(entry.libraryGroup && entry.tags?.length && entry.author && entry.attribution, entry.id);
    if (entry.sourceFile) {
      assert.ok(entry.license && entry.licenseUrl?.startsWith('https://'), entry.id);
      assert.match(entry.sourceSha256 ?? '', /^[0-9a-f]{64}$/);
      assert.ok(entry.source.startsWith('https://') && entry.sourceDownloadUrl?.startsWith('https://'));
    }
  }
});

test('calm-pulse-bgm is registered with a matching stereo PCM WAV', () => {
  const audio = AudioRegistrySchema.parse(JSON.parse(fs.readFileSync('assets/audio.registry.json', 'utf8')));
  const asset = audio.bgm.find(({ id }) => id === 'calm-pulse-bgm');
  assert.ok(asset, 'calm-pulse-bgm must be registered');
  const wav = fs.readFileSync(asset.preview);

  assert.ok(wav.length >= 44, 'WAV must contain a complete PCM header');
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt32LE(4), wav.length - 8);
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.toString('ascii', 12, 16), 'fmt ');
  assert.equal(wav.readUInt32LE(16), 16);
  assert.equal(wav.readUInt16LE(20), 1, 'WAV must use integer PCM');

  const channels = wav.readUInt16LE(22);
  const sampleRate = wav.readUInt32LE(24);
  const byteRate = wav.readUInt32LE(28);
  const blockAlign = wav.readUInt16LE(32);
  const bitsPerSample = wav.readUInt16LE(34);
  assert.equal(channels, 2);
  assert.equal(sampleRate, 48_000);
  assert.equal(bitsPerSample, 16);
  assert.equal(blockAlign, channels * bitsPerSample / 8);
  assert.equal(byteRate, sampleRate * blockAlign);

  assert.equal(wav.toString('ascii', 36, 40), 'data');
  const dataBytes = wav.readUInt32LE(40);
  assert.equal(dataBytes, wav.length - 44);
  assert.equal(dataBytes % blockAlign, 0);
  assert.equal(dataBytes * 1000 / byteRate, asset.durationMs);
});

test('text normalization preserves accents and Vietnamese multi-syllable spelling', () => {
  assert.equal(normalizeText(`  ${'Đà Nẵng'.normalize('NFD')}\r\n Nguyễn\tThị Ánh! `), 'Đà Nẵng Nguyễn Thị Ánh!');
});
