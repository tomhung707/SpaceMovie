import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  FileCacheStore,
  canonicalStringify,
  computeDependencyHash,
} from '../src/cache/cache-store.ts';

test('dependency hash is stable across key order and invalidates on change', () => {
  const h1 = computeDependencyHash({ a: 1, b: { x: 2, y: 3 } });
  const h2 = computeDependencyHash({ b: { y: 3, x: 2 }, a: 1 });
  const h3 = computeDependencyHash({ a: 1, b: { x: 2, y: 4 } });

  assert.equal(canonicalStringify({ b: 2, a: 1 }), '{"a":1,"b":2}');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('FileCacheStore reads valid entries and invalidates on hash or missing artifact', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'anim-cache-'));
  const artifact = path.join(tmpDir, 'utterance.wav');
  fs.writeFileSync(artifact, 'wav-bytes');

  const store = new FileCacheStore(path.join(tmpDir, '.cache'));
  const depHash = computeDependencyHash({ text: 'xin chào', voice: 'v1' });

  store.write({
    key: 'shot-s01',
    namespace: 'audio-tts',
    dependencyHash: depHash,
    inputsMeta: { voice: 'v1' },
    artifactPaths: [artifact],
    payload: { durationMs: 1500 },
  });

  assert.ok(store.readValid('audio-tts', 'shot-s01', depHash));
  assert.equal(
    store.readValid('audio-tts', 'shot-s01', computeDependencyHash({ text: 'khác', voice: 'v1' })),
    null,
  );

  fs.unlinkSync(artifact);
  assert.equal(store.readValid('audio-tts', 'shot-s01', depHash), null);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});
