import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { cameraScale, pose } from '../../src/visual/motions/pose.ts';
import { getStylePack, listStylePacks } from '../../src/visual/styles/index.ts';

test('motion pose is deterministic regardless of evaluation order', () => {
  const p42 = pose('walk', 42, 120, 30);
  pose('walk', 80, 120, 30);
  assert.deepEqual(pose('walk', 42, 120, 30), p42);
  assert.notDeepEqual(pose('walk', 0, 120, 30), p42);
});

test('camera bounds and contact extraction match demo baseline', () => {
  assert.equal(cameraScale('static', 90, 120), 1);
  assert.equal(cameraScale('push', 0, 120), 1);
  assert.ok(cameraScale('push', 119, 120) < 1.08);

  const walkContacts = extractMotionContacts({
    motion: 'walk',
    durationFrames: 120,
    fps: 30,
    seed: 42,
  });
  assert.deepEqual(
    walkContacts.map((c) => c.localFrame),
    [15, 45, 75, 105],
  );
});

test('style pack and visual fixture validate independently', () => {
  assert.equal(listStylePacks('2d').length >= 1, true);
  assert.equal(getStylePack('stickman-original-v1').id, 'stickman-original-v1');

  const rawFixture = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'fixtures/visual/demo-timeline.fixture.json'), 'utf8'),
  );
  const parsed = CompiledTimelineSchema.safeParse(rawFixture);
  assert.equal(parsed.success, true);
});
