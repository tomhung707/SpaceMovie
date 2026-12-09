import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { StylePackSchema } from '../../contracts/style.schema.ts';
import { CompiledTimelineSchema, ContactEventSchema } from '../../contracts/timeline.schema.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { cameraScale, pose } from '../../src/visual/motions/pose.ts';
import { expressions } from '../../src/visual/rigs/expressions.ts';
import { footPosition, limitPose, rig } from '../../src/visual/rigs/geometry.ts';
import { getStylePack, listStylePacks } from '../../src/visual/styles/index.ts';

const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const visualRegistry = VisualRegistrySchema.parse(json('assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(json('assets/audio.registry.json'));
const benchmark = BriefSchema.parse(json('src/visual/benchmark.brief.json'));
const epsilon = 1e-7;

test('motion library is deterministic, bounded, and seeded independently of evaluation order', () => {
  for (const { id } of visualRegistry.motions) {
    const sample = pose(id, 42, 120, 30, 73);
    pose(id, 80, 120, 30, 12);
    assert.deepEqual(pose(id, 42, 120, 30, 73), sample);
    assert.notDeepEqual(pose(id, 0, 120, 30, 73), sample);
    for (let frame = 0; frame < 120; frame++) {
      const current = pose(id, frame, 120, 30, 0);
      assert.deepEqual(limitPose(current), current);
      assert.ok(Object.values(current).every(Number.isFinite));
    }
  }
  assert.notDeepEqual(pose('talk', 42, 120, 30, 73), pose('talk', 42, 120, 30, 12));
  assert.equal(cameraScale('static', 90, 120), 1);
  assert.equal(cameraScale('push', 0, 120), 1);
  assert.ok(cameraScale('push', 119, 120) < 1.08);
});

test('walk contacts alternate feet and land without sliding during stance', () => {
  const footstepFrames = (fps: number, durationFrames: number) =>
    extractMotionContacts({ motion: 'walk', durationFrames, fps, seed: 42 }).map(({ localFrame }) => localFrame);
  assert.deepEqual(footstepFrames(30, 120), [15, 45, 75, 105]);
  for (const fps of [12, 24, 30, 60]) {
    for (const duration of [1, 5, 30, 120, 130, 240, 600]) {
      const events = footstepFrames(fps, duration);
      const frames = Array.from({ length: duration }, (_, frame) => pose('walk', frame, duration, fps));
      for (const current of frames) {
        const supportY = Math.max(footPosition(current, 'left').y, footPosition(current, 'right').y);
        assert.ok(Math.abs(supportY - rig.floorY) < epsilon, `support at ${fps}fps / ${duration}f`);
      }
      for (const [index, frame] of events.entries()) {
        assert.ok(frame > 0 && frame < duration);
        const side = index % 2 ? 'right' : 'left';
        const previous = footPosition(frames[frame - 1], side);
        const landed = footPosition(frames[frame], side);
        assert.ok(previous.y < rig.floorY - epsilon, `${side} was in swing before f${frame}`);
        assert.ok(Math.abs(landed.y - rig.floorY) < epsilon);
        const through = events[index + 1] ?? duration - 1;
        for (let stance = frame; stance <= through; stance++) {
          const foot = footPosition(frames[stance], side);
          assert.ok(Math.abs(foot.x - landed.x) < epsilon && Math.abs(foot.y - landed.y) < epsilon,
            `${side} slides at f${stance} / ${duration}f / ${fps}fps`);
        }
      }
    }
  }
});

test('reaction success marks landing and short shots only emit valid events', () => {
  for (const fps of [24, 30, 60]) {
    for (const durationFrames of [1, 2, 4, 8, 30, 120]) {
      const contacts = extractMotionContacts({ motion: 'celebrate', durationFrames, fps, seed: 0 });
      for (const event of contacts) {
        ContactEventSchema.parse(event);
        assert.ok(event.localFrame < durationFrames);
        const soleY = (frame: number) =>
          footPosition(pose('celebrate', frame, durationFrames, fps), 'left').y;
        assert.ok(soleY(event.localFrame - 1) < rig.floorY);
        assert.ok(Math.abs(soleY(event.localFrame) - rig.floorY) < epsilon);
      }
    }
  }
  assert.deepEqual(extractMotionContacts({ motion: 'celebrate', durationFrames: 120, fps: 30, seed: 42 }),
    [{ type: 'success', localFrame: 45, intensity: 0.65 }]);
});

test('all packs and libraries are registered and compile the three benchmark shots', () => {
  assert.deepEqual(listStylePacks('2d').map(({ id }) => id), ['stickman-original-v1', 'flat-cartoon-v1', 'cosmic-explainer-v1']);
  assert.deepEqual(listStylePacks('2.5d').map(({ id }) => id), ['paper-cutout-v1', 'cosmic-motion-v1']);
  assert.equal(getStylePack('unknown').id, 'stickman-original-v1');
  assert.deepEqual(visualRegistry.expressions.filter(({compatibleRigs}) => compatibleRigs?.includes('stickman-v1')).map(({id}) => id).sort(), Object.keys(expressions).sort());
  const legacyPacks = listStylePacks().filter(({ renderer }) => renderer !== 'svg-cosmic');
  assert.deepEqual(legacyPacks.map(({ id }) => id), ['stickman-original-v1', 'flat-cartoon-v1', 'paper-cutout-v1']);
  assert.deepEqual(new Set(visualRegistry.motions.filter(({compatibleRigs}) => compatibleRigs?.includes('stickman-v1')).map(({ category }) => category)),
    new Set(['neutral', 'attention', 'emotion', 'action']));
  for (const pack of legacyPacks) {
    StylePackSchema.parse(pack);
    const entry = visualRegistry.styles.find(({ id }) => id === pack.id);
    assert.ok(entry);
    for (const key of ['version', 'dimension', 'source', 'license', 'preview', 'compatibleRigs'] as const) {
      assert.deepEqual(entry[key], pack[key]);
    }
    for (const { rigId } of visualRegistry.characters.filter(({rigId}) => rigId === 'stickman-v1')) assert.ok(pack.compatibleRigs?.includes(rigId));
    for (const background of visualRegistry.backgrounds.filter(({surfaceType, compatibleRigs}) =>
      !surfaceType && !compatibleRigs?.includes('cosmic-vector-v1'))) assert.ok(background.supportedDimensions.includes(pack.dimension));
    const storyboard = buildStoryboard({ ...benchmark, style: pack.id, caption: pack.captionDefaults });
    const timeline = compileTimeline(storyboard, { contactExtractor: extractMotionContacts, visualRegistry, audioRegistry });
    assert.equal(timeline.timingSource, 'synthetic');
    assert.deepEqual(timeline.shots.map(({ id, localDurationFrames }) => [id, localDurationFrames]),
      [['dialogue', 120], ['walk', 120], ['reaction', 120]]);
    assert.deepEqual(timeline.sfxCues.map(({ globalFrame, source }) => [globalFrame, source]),
      [135, 165, 195, 225, 285].map((frame) => [frame, 'motion-contact']));
  }
  CompiledTimelineSchema.parse(json('fixtures/visual/demo-timeline.fixture.json'));
});
