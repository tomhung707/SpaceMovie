import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import {
  MotionEventMarkerSchema,
  MotionEventTypeSchema,
  MotionSceneSpecSchema,
  MotionSemanticEventCategorySchema,
  type MotionEventMarker,
  type MotionEventType,
  type MotionSemanticEventCategory,
} from '../../contracts/motion.schema.ts';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { CHARACTER_SFX_MAX_GAIN, mapMotionEventMarkersToSfx } from '../../src/audio/motion-sfx-mapper.ts';

const audioRegistry = AudioRegistrySchema.parse(JSON.parse(
  readFileSync(new URL('../../assets/audio.registry.json', import.meta.url), 'utf8'),
));
const options = { fps: 30, audioRegistry };

function marker(frame: number, fields: Partial<MotionEventMarker> = {}): MotionEventMarker {
  return MotionEventMarkerSchema.parse({ type: 'scientific-interaction', frame, ...fields });
}

test('all 6 core types and 8 semantic categories resolve to registered WAV assets', () => {
  const core = {
    'camera-arrival': 'cosmic-impact-soft',
    'object-reveal': 'cosmic-pop',
    'scientific-interaction': 'cosmic-orbit-chime',
    'measurement-reveal': 'cosmic-scale-ping',
    'portal-transition': 'cinematic-threshold-whoosh',
    'character-reaction': 'reveal-sting',
  } satisfies Record<MotionEventType, string>;
  const semantic = {
    'camera-travel': 'cosmic-whoosh',
    'scale-reveal': 'cosmic-scale-ping',
    'object-transformation': 'cosmic-impact-soft',
    'space-flyby': 'cosmic-whoosh',
    'discovery': 'cosmic-pop',
    'energy-pulse': 'cosmic-pop',
    'portal': 'cinematic-threshold-whoosh',
    'physical-interaction': 'object-place',
  } satisfies Record<MotionSemanticEventCategory, string>;
  const coreTypes = MotionEventTypeSchema.options;
  const categories = MotionSemanticEventCategorySchema.options;
  const markers = [
    ...coreTypes.map((type, i) => marker(i * 30, { type })),
    ...categories.map((motionCategory, i) => marker((coreTypes.length + i) * 30, { motionCategory })),
  ];
  const cues = mapMotionEventMarkersToSfx(markers, options);

  assert.deepEqual(cues.map(({ type }) => type), [
    ...coreTypes.map((type) => core[type]), ...categories.map((category) => semantic[category]),
  ]);
  assert.deepEqual(cues.map(({ frame }) => frame), markers.map(({ frame }) => frame));
  for (const cue of cues) {
    const asset = audioRegistry.sfx.find(({ id }) => id === cue.type);
    assert.ok(asset, cue.type);
    assert.ok(existsSync(new URL('../../public/' + asset.path, import.meta.url)), asset.path);
  }
});

test('valid overrides win over categories and unknown overrides use the category default', () => {
  const cues = mapMotionEventMarkersToSfx([
    marker(0, { motionCategory: 'scale-reveal', sfxAssetId: 'cosmic-orbit-chime', pan: -0.4 }),
    marker(30, { motionCategory: 'scale-reveal', sfxAssetId: 'missing-effect' }),
  ], options);

  assert.deepEqual(cues.map(({ type, pan }) => [type, pan]), [
    ['cosmic-orbit-chime', -0.4], ['cosmic-scale-ping', undefined],
  ]);
});

test('out-of-order markers and same-frame category ties resolve deterministically', () => {
  const markers = [
    marker(60, { motionCategory: 'physical-interaction' }),
    marker(15, { motionCategory: 'scale-reveal' }),
    marker(0, { motionCategory: 'object-transformation' }),
    marker(15, { motionCategory: 'discovery' }),
  ];
  const cues = mapMotionEventMarkersToSfx(markers, options);

  assert.deepEqual(cues.map(({ type, frame }) => [type, frame]), [
    ['cosmic-impact-soft', 0], ['cosmic-pop', 15], ['object-place', 60],
  ]);
  assert.deepEqual(mapMotionEventMarkersToSfx([...markers].reverse(), options), cues);
  assert.deepEqual(markers.map(({ frame }) => frame), [60, 15, 0, 15]);
});

test('travel, flybys and portals share the sweep cooldown even with a sound override', () => {
  const cues = mapMotionEventMarkersToSfx([
    marker(0, { motionCategory: 'camera-travel', sfxAssetId: 'cinematic-impact' }),
    marker(8, { motionCategory: 'space-flyby' }),
    marker(16, { motionCategory: 'portal' }),
    marker(23, { type: 'portal-transition' }),
    marker(24, { motionCategory: 'space-flyby' }),
    marker(36, { motionCategory: 'camera-travel' }),
    marker(48, { motionCategory: 'portal' }),
  ], options);

  assert.deepEqual(cues.map(({ type, frame }) => [type, frame]), [
    ['cinematic-impact', 0], ['cosmic-whoosh', 24], ['cinematic-threshold-whoosh', 48],
  ]);
});

test('routine sweeps yield to a critical portal, and critical portals still share the cooldown', () => {
  const markers = [
    marker(2, { motionCategory: 'camera-travel' }),
    marker(12, { motionCategory: 'space-flyby' }),
    marker(15, { type: 'object-reveal' }),
    marker(18, { motionCategory: 'portal', intensity: 0.9 }),
    marker(24, { type: 'portal-transition', intensity: 1 }),
    marker(42, { type: 'portal-transition', intensity: 0.9 }),
  ];
  const cues = mapMotionEventMarkersToSfx(markers, options);

  assert.deepEqual(cues.map(({ type, frame }) => [type, frame]), [
    ['cosmic-pop', 15], ['cinematic-threshold-whoosh', 18], ['cinematic-threshold-whoosh', 42],
  ]);
  assert.deepEqual(mapMotionEventMarkersToSfx([...markers].reverse(), options), cues);
});

test('energy pulses, object reveals and discoveries share the pop cooldown', () => {
  const cues = mapMotionEventMarkersToSfx([
    marker(0, { motionCategory: 'energy-pulse', sfxAssetId: 'cosmic-impact-soft' }),
    marker(8, { motionCategory: 'energy-pulse' }),
    marker(17, { type: 'object-reveal' }),
    marker(18, { motionCategory: 'discovery' }),
    marker(30, { motionCategory: 'energy-pulse' }),
    marker(36, { type: 'object-reveal' }),
  ], options);

  assert.deepEqual(cues.map(({ type, frame }) => [type, frame]), [
    ['cosmic-impact-soft', 0], ['cosmic-pop', 18], ['cosmic-pop', 36],
  ]);
});

test('continuous motion layers only produce sound at a discrete marker', () => {
  const scene = MotionSceneSpecSchema.parse({
    objects: [
      { id: 'planet', kind: 'earth', motionLayers: [{ presetId: 'orbit-continuous' }] },
      { id: 'nebula', kind: 'nebula-flow', motionLayers: [{ presetId: 'nebula-drift', slot: 'environmental' }] },
    ],
  });

  assert.deepEqual(mapMotionEventMarkersToSfx(scene.motionEvents, options), []);
  const cues = mapMotionEventMarkersToSfx([
    ...scene.motionEvents, marker(40, { motionCategory: 'space-flyby', objectId: 'planet' }),
  ], options);
  assert.deepEqual(cues.map(({ type, frame }) => [type, frame]), [['cosmic-whoosh', 40]]);
});

test('both category defaults and explicit or character-tagged effects respect cue gain caps', () => {
  const sfx = audioRegistry.sfx.map((asset) => ({ ...asset, defaultVolume: 1 }));
  const cues = mapMotionEventMarkersToSfx([
    marker(0, { motionCategory: 'energy-pulse', intensity: 1 }),
    marker(30, { motionCategory: 'physical-interaction', sfxAssetId: 'cinematic-impact', intensity: 1 }),
    marker(60, { motionCategory: 'scale-reveal', characterEvent: 'character-interact', intensity: 1 }),
    marker(90, { motionCategory: 'space-flyby', sfxAssetId: 'tomhung-flyby', intensity: 1 }),
  ], { ...options, audioRegistry: { ...audioRegistry, sfx } });

  assert.deepEqual(cues.map(({ type, volume }) => [type, volume]), [
    ['cosmic-pop', 0.72], ['cinematic-impact', 0.72],
    ['cosmic-scale-ping', CHARACTER_SFX_MAX_GAIN], ['tomhung-flyby', CHARACTER_SFX_MAX_GAIN],
  ]);
});
