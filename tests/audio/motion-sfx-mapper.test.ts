import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  MotionEventMarkerSchema,
  MotionEventTypeSchema,
  type MotionEventMarker,
  type MotionEventType,
} from '../../contracts/motion.schema.ts';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { mapMotionEventMarkersToSfx } from '../../src/audio/motion-sfx-mapper.ts';

const audioRegistry = AudioRegistrySchema.parse(JSON.parse(
  readFileSync(new URL('../../assets/audio.registry.json', import.meta.url), 'utf8'),
));
const options = { fps: 30, audioRegistry };

function marker(type: MotionEventType, frame: number, fields: Partial<MotionEventMarker> = {}): MotionEventMarker {
  return MotionEventMarkerSchema.parse({ type, frame, ...fields });
}

test('all motion event types resolve to their registered semantic SFX', () => {
  const expected = {
    'camera-arrival': 'cosmic-impact-soft',
    'object-reveal': 'cosmic-pop',
    'scientific-interaction': 'cosmic-orbit-chime',
    'measurement-reveal': 'cosmic-scale-ping',
    'portal-transition': 'cinematic-threshold-whoosh',
    'character-reaction': 'reveal-sting',
  } satisfies Record<MotionEventType, string>;
  const markers = MotionEventTypeSchema.options.map((type, index) => marker(type, index * 30));
  const cues = mapMotionEventMarkersToSfx(markers, options);

  assert.deepEqual(cues.map(({ type }) => type), markers.map(({ type }) => expected[type]));
  assert.deepEqual(cues.map(({ frame }) => frame), markers.map(({ frame }) => frame));
  for (const cue of cues) assert.ok(audioRegistry.sfx.some(({ id }) => id === cue.type), cue.type);
});

test('pop and whoosh bursts keep the first cue and the cues at the exact cooldown boundaries', () => {
  for (const { type, frames, expected } of [
    { type: 'object-reveal', frames: [36, 17, 8, 18, 25, 0], expected: [0, 18, 36] },
    { type: 'portal-transition', frames: [48, 23, 8, 24, 47, 0], expected: [0, 24, 48] },
  ] as const) {
    const markers = frames.map((frame) => marker(type, frame));
    const cues = mapMotionEventMarkersToSfx(markers, options);
    assert.deepEqual(cues.map(({ frame }) => frame), expected, type);
    assert.deepEqual(mapMotionEventMarkersToSfx([...markers].reverse(), options), cues, type);
    assert.deepEqual(markers.map(({ frame }) => frame), frames, type);
  }
});

test('markers sharing a frame sort by event type and then by ID', () => {
  const markers = [
    marker('scientific-interaction', 20, { id: 'a' }),
    marker('measurement-reveal', 20, { id: 'z', pan: 1 }),
    marker('measurement-reveal', 20, { id: 'a', pan: -1 }),
    marker('character-reaction', 28),
  ];
  const cues = mapMotionEventMarkersToSfx(markers, options);

  assert.deepEqual(cues.map(({ type, frame, pan }) => ({ type, frame, pan })), [
    { type: 'cosmic-scale-ping', frame: 20, pan: -1 },
    { type: 'reveal-sting', frame: 28, pan: undefined },
  ]);
  assert.deepEqual(mapMotionEventMarkersToSfx([...markers].reverse(), options), cues);
});

test('same-frame markers without IDs produce the same cue regardless of input order', () => {
  const markers = [
    marker('object-reveal', 12, { intensity: 0.5 }),
    marker('object-reveal', 12, { intensity: 0.8, pan: 1 }),
    marker('object-reveal', 12, { intensity: 0.8, pan: -1 }),
  ];
  const cues = mapMotionEventMarkersToSfx(markers, options);

  assert.equal(cues.length, 1);
  assert.equal(cues[0].pan, -1);
  assert.deepEqual(mapMotionEventMarkersToSfx([...markers].reverse(), options), cues);
});

test('critical arrivals and transitions can bypass the global gap while cooldowns still apply', () => {
  const markers = [
    marker('object-reveal', 0),
    marker('camera-arrival', 1, { intensity: 0.89 }),
    marker('scientific-interaction', 2, { intensity: 1 }),
    marker('camera-arrival', 3, { intensity: 0.9 }),
    marker('portal-transition', 4, { intensity: 0.9 }),
    marker('portal-transition', 5, { intensity: 1 }),
    marker('measurement-reveal', 11),
    marker('measurement-reveal', 12),
  ];

  assert.deepEqual(mapMotionEventMarkersToSfx(markers, options).map(({ frame }) => frame), [0, 3, 4, 12]);
});

test('custom gap and cooldown values apply in frames at a different fps', () => {
  const markers = [
    marker('object-reveal', 0),
    marker('portal-transition', 1),
    marker('portal-transition', 2),
    marker('object-reveal', 4),
    marker('portal-transition', 6),
    marker('portal-transition', 8),
  ];

  const cues = mapMotionEventMarkersToSfx(markers, {
    ...options, fps: 60, minGapFrames: 2, popCooldownFrames: 4, whooshCooldownFrames: 6,
  });
  assert.deepEqual(cues.map(({ frame }) => frame), [0, 2, 4, 8]);
});

test('registered overrides preserve stereo pan and unknown IDs fall back to the semantic sound', () => {
  const markers = [
    marker('object-reveal', 0, { sfxAssetId: 'cinematic-impact', pan: -1, intensity: 0.5 }),
    marker('measurement-reveal', 8, { sfxAssetId: 'deep-space-bed', pan: 0, intensity: 0.5 }),
    marker('portal-transition', 16, { sfxAssetId: 'missing-effect', pan: 1, intensity: 0.5 }),
  ];

  assert.deepEqual(mapMotionEventMarkersToSfx(markers, options), [
    { type: 'cinematic-impact', frame: 0, volume: 0.33, pan: -1 },
    { type: 'cosmic-scale-ping', frame: 8, volume: 0.22, pan: 0 },
    { type: 'cinematic-threshold-whoosh', frame: 16, volume: 0.26, pan: 1 },
  ]);
});

test('portal transitions fall back to the registered cosmic whoosh', () => {
  const markers = [marker('portal-transition', 0), marker('portal-transition', 8), marker('portal-transition', 24)];
  const sfx = audioRegistry.sfx.filter(({ id }) => id !== 'cinematic-threshold-whoosh');
  const cues = mapMotionEventMarkersToSfx(markers, { ...options, audioRegistry: { ...audioRegistry, sfx } });

  assert.deepEqual(cues.map(({ type, frame }) => [type, frame]), [['cosmic-whoosh', 0], ['cosmic-whoosh', 24]]);
});

test('overrides share the cooldown of the sound that plays, including across whoosh variants', () => {
  const markers = [
    marker('scientific-interaction', 0, { sfxAssetId: 'cosmic-whoosh' }),
    marker('object-reveal', 8, { sfxAssetId: 'cinematic-impact' }),
    marker('portal-transition', 12, { intensity: 1 }),
    marker('measurement-reveal', 16, { sfxAssetId: 'cosmic-pop' }),
    marker('portal-transition', 24),
    marker('object-reveal', 32),
    marker('object-reveal', 34),
  ];

  const cues = mapMotionEventMarkersToSfx(markers, options);
  assert.deepEqual(cues.map(({ type, frame }) => [type, frame]), [
    ['cosmic-whoosh', 0], ['cinematic-impact', 8], ['cosmic-pop', 16],
    ['cinematic-threshold-whoosh', 24], ['cosmic-pop', 34],
  ]);
});

test('volume stays within the configured limits and character reactions receive extra attenuation', () => {
  const sfx = audioRegistry.sfx.map((asset) => asset.id === 'cinematic-impact' ? { ...asset, defaultVolume: 1 } : asset);
  const markers = [
    marker('camera-arrival', 0, { intensity: 0.05 }),
    marker('camera-arrival', 8, { intensity: 1, sfxAssetId: 'cinematic-impact' }),
    marker('character-reaction', 16, { intensity: 1, sfxAssetId: 'cinematic-impact' }),
  ];

  const cues = mapMotionEventMarkersToSfx(markers, { ...options, audioRegistry: { ...audioRegistry, sfx } });
  assert.deepEqual(cues.map(({ volume }) => volume), [0.15, 0.72, 0.65]);
  assert.ok(cues.every((cue) => !Object.hasOwn(cue, 'pan')));
});

test('empty input yields no cues and unresolvable markers report the missing registered effect', () => {
  assert.deepEqual(mapMotionEventMarkersToSfx([], options), []);
  assert.throws(() => mapMotionEventMarkersToSfx(
    [marker('portal-transition', 12)],
    { ...options, audioRegistry: { ...audioRegistry, sfx: [] } },
  ), /portal-transition.*12.*cinematic-threshold-whoosh/u);
});
