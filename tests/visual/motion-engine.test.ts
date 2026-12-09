import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { CameraKeyframeSchema, ContinuousTransitionSchema, MotionSceneSpecSchema, MotionTimelineSpecSchema } from '../../contracts/motion.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledShotSchema, type CompiledShot, type CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { motionSampleScenes, motionStyleId } from '../../src/explorer/cosmicSamples.ts';
import { compileVisualPreview } from '../../src/visual/hd2d/preview.ts';
import { applyAffine, CameraRig2D, layerTransform, worldToScreen } from '../../src/visual/motion-engine/camera.ts';
import {
  anticipationFollowThrough, cubicBezierVec2, dampedSpring, decayingWobble, evaluatePathTrack, evaluateScalarTrack,
  logSpaceLerp, monotoneSpline, mulberry32, seededValueNoise,
} from '../../src/visual/motion-engine/math.ts';
import { evaluateMotionScene, extractMotionSceneEvents } from '../../src/visual/motion-engine/scene-graph.ts';
import { getStylePack, listStylePacks } from '../../src/visual/styles/index.ts';

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const registry = VisualRegistrySchema.parse(json('../../assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(json('../../assets/audio.registry.json'));
const style = getStylePack(motionStyleId);
const benchmark = BriefSchema.parse(json('../../src/visual/benchmark.brief.json'));
const near = (actual: number, expected: number, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≉ ${expected}`);

function shot(scene: unknown, extra: Partial<CompiledShot> = {}): CompiledShot {
  return CompiledShotSchema.parse({
    id: 'test', index: 0, localDurationFrames: 100, globalStartFrame: 0, globalEndFrame: 100,
    transitionIn: { type: 'cut', overlapFrames: 0 }, background: 'deep-space', character: 'guide-probe-v1',
    motion: 'orbit', expression: 'focused', camera: 'static', seed: 80, captions: [], contactEvents: [],
    motionScene: MotionSceneSpecSchema.parse(scene), ...extra,
  });
}

function timeline(shots: CompiledShot[], motionTimeline: unknown = {}): CompiledTimeline {
  return { ...compileVisualPreview(benchmark, registry, audioRegistry), shots, motionTimeline: MotionTimelineSpecSchema.parse(motionTimeline) };
}

async function jsxStages() {
  const sourcePath = new URL('../../src/visual/', import.meta.url).href;
  const hooks = registerHooks({ load(url, context, nextLoad) {
    if (!url.startsWith(sourcePath) || !url.endsWith('.tsx')) return nextLoad(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
    });
    return { format: 'module', shortCircuit: true, source: outputText };
  } });
  try {
    return {
      ...await import('../../src/visual/VisualStage.tsx'),
      ...await import('../../src/visual/motion-engine/transitions.tsx'),
      ...await import('../../src/visual/motion-engine/artwork.tsx'),
      ...await import('../../src/visual/motion-engine/typography.tsx'),
    };
  } finally {
    hooks.deregister();
  }
}

test('motion tracks remain continuous, shape-preserving and deterministic on unordered keys', () => {
  const keys: [number, number][] = [[30, 3], [8, 2], [39, -4], [0, 0], [20, 2]];
  const spline = monotoneSpline(keys);
  assert.equal(spline(-20), 0);
  assert.equal(spline(70), -4);
  for (const [a, b, min, max] of [[0, 8, 0, 2], [8, 20, 2, 2], [20, 30, 2, 3], [30, 39, -4, 3]]) {
    let previous = spline(a);
    for (let f = a; f <= b; f += .125) {
      const value = spline(f);
      assert.ok(value >= min && value <= max);
      assert.ok(a === 30 ? value <= previous : value >= previous);
      previous = value;
    }
  }
  assert.equal(evaluateScalarTrack(undefined, 5, 19), 19);
  near(evaluateScalarTrack([{ frame: 0, value: 1 }, { frame: 20, value: 100, easing: 'log-zoom' }], 10, 0), 10);
  assert.deepEqual(cubicBezierVec2({ x: 0, y: 0 }, { x: 0, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 0 }, .5), { x: 5, y: 7.5 });
  assert.deepEqual(evaluatePathTrack([{ frame: 0, x: 0, y: 0 }, { frame: 30, x: 10, y: 0,
    control1: { x: 0, y: 10 }, control2: { x: 10, y: 10 } }], 15, { x: 0, y: 0 }), { x: 5, y: 7.5 });
  near(logSpaceLerp(.1, 1000, .5), 10);
  assert.equal(dampedSpring(0), 0);
  assert.ok(dampedSpring(.25, 16, 4) > 1);
  near(dampedSpring(15, 16, 30), 1);
  near(dampedSpring(3, 16, 16), 1);
  near(decayingWobble(12, 16, 6), 0);
  assert.ok(anticipationFollowThrough(8, 10, 4, 12) < 0);
  assert.equal(anticipationFollowThrough(22, 10, 4, 12), 0);
  const a = mulberry32(84);
  const b = mulberry32(84);
  assert.deepEqual(Array.from({ length: 10 }, a), Array.from({ length: 10 }, b));
  near(seededValueNoise(8 - 1e-6), seededValueNoise(8 + 1e-6));
  assert.notEqual(seededValueNoise(3.81, 1), seededValueNoise(3.81, 2));
});

test('camera keeps dynamic targets and uses exactly the same affine projection for labels and layers', () => {
  const keys = CameraKeyframeSchema.array().parse([
    { frame: 0, targetObjectId: 'left', zoom: 1 },
    { frame: 20, targetObjectId: 'right', zoom: 100, targetOffset: { x: 20, y: -10 }, rotationDeg: 60, easing: 'linear' },
  ]);
  const targets = (id: string) => ({ x: id === 'left' ? 4 : 124, y: 50 });
  const cam = new CameraRig2D(keys).evaluate(10, targets);
  near(cam.x, 74);
  near(cam.y, 45);
  near(cam.zoom, 10);
  near(new CameraRig2D([keys[0], { ...keys[1], zoomSpace: 'linear' }]).evaluate(10, targets).zoom, 50.5);
  assert.equal(cam.rotationDeg, 30);
  const focus = worldToScreen(cam, cam, 1, 1080, 1920);
  near(focus.x, 540);
  near(focus.y, 960);
  const point = { x: 86, y: 20 };
  assert.deepEqual(worldToScreen(cam, point, 0, 1080, 1920), point);
  const matrix = layerTransform(cam, .5, 1080, 1920);
  near(Math.hypot(matrix[0], matrix[1]), Math.sqrt(10));
  assert.deepEqual(worldToScreen(cam, point, .5, 1080, 1920), applyAffine(matrix, point));
});

test('scene graph composes affine parents, resolves orbital departures, and seeks in any order', () => {
  const first = shot({
    objects: [
      { id: 'hero', kind: 'earth', baseRadius: 173, tracks: { scaleY: [{ frame: 0, value: .8 }] } },
      { id: 'child', kind: 'moon', parentId: 'parent', position: { x: 20, y: 0 }, pivot: { x: 2, y: 0 }, anchor: { x: 2, y: 0 } },
      { id: 'parent', kind: 'earth', position: { x: 100, y: 100 }, rotationDeg: 90, scale: 2, opacity: .5 },
      { id: 'orbiter', kind: 'asteroid', orbit: { center: { x: 40, y: 40 }, radiusX: 20, radiusY: 10,
        angularSpeedDegPerSec: 90, departAtFrame: 30, trailLength: 9 } },
      { id: 'cycle-a', kind: 'moon', parentId: 'cycle-b', position: { x: 12, y: 0 } },
      { id: 'cycle-b', kind: 'moon', parentId: 'cycle-a', position: { x: 19, y: 0 } },
    ],
    cameraTrack: [{ frame: 0, targetObjectId: 'orbiter', zoom: 1 }],
    beats: [{ startFrame: 30, endFrame: 60, label: 'Departure', id: 'departure' }],
    motionEvents: [{ frame: 30, type: 'scientific-interaction', id: 'release', sfxAssetId: 'release' }],
  });
  const second = shot({ objects: [{ id: 'hero', kind: 'marble', color: '#33CDCD' }] }, {
    id: 'b', index: 1, globalStartFrame: 100, globalEndFrame: 200,
  });
  const project = timeline([first, second], { sharedObjects: [{
    id: 'hero', kind: 'earth', layerId: 'foreground', baseRadius: 140,
    tracks: { position: [{ frame: 0, x: 100, y: 200 }, { frame: 200, x: 300, y: 200 }] },
  }], globalEvents: [{ frame: 30, type: 'scientific-interaction', id: 'release', sfxAssetId: 'release' }] });
  const at = (frame: number) => evaluateMotionScene(project, first, frame, frame, 30, 1080, 1920);
  const chronological = Array.from({ length: 65 }, (_, frame) => at(frame));
  for (const frame of [53, 2, 30, 64, 17, 0, 60, 15, 30]) assert.deepEqual(at(frame), chronological[frame]);
  const state = at(30);
  near(state.objectsMap.get('child')!.position.x, 100);
  near(state.objectsMap.get('child')!.position.y, 136);
  assert.equal(state.objectsMap.get('child')!.opacity, .5);
  assert.equal(state.objectsMap.get('cycle-a')!.position.x, 12);
  assert.equal(state.objectsMap.get('cycle-b')!.position.x, 19);
  near(state.camera.x, 40);
  near(state.camera.y, 50);
  const departed = at(45).objectsMap.get('orbiter')!;
  near(departed.position.x, 40 - 5 * Math.PI);
  near(departed.position.y, 50);
  assert.deepEqual(departed.trail[0], at(44).objectsMap.get('orbiter')!.position);
  assert.equal(state.activeBeats[0].id, 'departure');
  assert.equal(state.emittedEvents.length, 1);
  assert.deepEqual(extractMotionSceneEvents({ motion: 'orbit', fps: 30, durationFrames: 100,
    seed: 1, motionScene: first.motionScene }), []);
  const inherited = evaluateMotionScene(project, second, 6, 106, 30, 1080, 1920).objectsMap.get('hero')!;
  assert.equal(inherited.spec.kind, 'marble');
  assert.equal(inherited.spec.baseRadius, 140);
  assert.equal(inherited.depth, 1.32);
  near(inherited.position.x, 206);
  const pinned = { ...second, motionScene: MotionSceneSpecSchema.parse({
    objects: [{ id: 'hero', kind: 'marble', position: { x: 480, y: 310 }, scale: 2 }],
  }) };
  const overridden = evaluateMotionScene(project, pinned, 15, 115, 30, 1080, 1920).objectsMap.get('hero')!;
  assert.deepEqual(overridden.position, { x: 480, y: 310 });
  assert.equal(overridden.matrix[0], 2);
});

test('scene-group camera evaluates both shots on the same timeline and blends persistent transforms', async () => {
  const { transitionSceneState, portalRadius } = await jsxStages();
  const first = shot({ sceneGroupId: 'group', objects: [{ id: 'focus', kind: 'marble', baseRadius: 30, position: { x: 200, y: 300 } }],
    cameraTrack: [{ frame: 0, targetObjectId: 'focus', zoom: 2 }] });
  const second = shot({ sceneGroupId: 'group', objects: [{ id: 'focus', kind: 'earth', baseRadius: 120, position: { x: 500, y: 600 } }],
    cameraTrack: [{ frame: 65, targetObjectId: 'focus', zoom: 8, easing: 'linear' }] },
  { id: 'next', index: 1, globalStartFrame: 65, globalEndFrame: 165, transitionIn: { type: 'morph', overlapFrames: 35 } });
  const project = timeline([first, second]);
  const a = evaluateMotionScene(project, first, 80, 80, 30, 1080, 1920);
  const b = evaluateMotionScene(project, second, 15, 80, 30, 1080, 1920);
  assert.deepEqual(a.camera, b.camera);
  const transition = ContinuousTransitionSchema.parse({ type: 'morph', persistObjectIds: ['focus'] });
  const blended = transitionSceneState(a, b, transition, .5);
  assert.equal(blended.outgoing.objectsOrdered.length, 0);
  assert.equal(blended.incoming.objectsOrdered.length, 0);
  const [object] = blended.persistent.objectsOrdered;
  assert.equal(object.position.x, 350);
  near(object.spec.baseRadius, 60);
  assert.equal(blended.persistent.objectsMap.get('focus')?.position.y, 450);
  assert.equal(portalRadius({ x: 0, y: 0 }, 540, 960, 1), Math.hypot(540, 960));
  const retargeted = { ...second, motionScene: MotionSceneSpecSchema.parse({
    sceneGroupId: 'next-group', objects: second.motionScene!.objects,
    cameraTrack: [{ frame: 0, targetObjectId: 'focus', zoom: 8 }],
  }) };
  const midFrame = 82;
  const blendedCamera = evaluateMotionScene(timeline([first, retargeted]), retargeted, midFrame - 65, midFrame, 30, 1080, 1920).camera;
  near(blendedCamera.zoom, 4);
  near(blendedCamera.x, 350);
});

test('all transitions render through VisualStage with one persistent ID and usable SVG readability hooks', async () => {
  const { VisualStage, formatMotionMetric } = await jsxStages();
  const source = shot({ objects: [{ id: 'orb', kind: 'marble', position: { x: 440, y: 735 } }] });
  const variants = ['match-cut', 'camera-zoom', 'scale-handoff', 'iris-portal', 'morph', 'layer-occlusion'] as const;
  for (const type of variants) {
    const incoming = shot({ transition: { type, overlapFrames: 20, persistObjectIds: ['orb'], portalObjectId: 'orb' },
      objects: [{ id: 'orb', kind: 'earth', position: { x: 540, y: 925 } }],
      textCues: [{
        id: 'vietnamese', text: 'Đặt hệ đo ở giữa', startFrame: 0, endFrame: 80, x: 400, y: 250, noReadCheck: true,
        animation: 'word-stagger', anchorObjectId: 'orb', leaderLine: { enabled: true, style: 'bracket' },
      }],
    }, { id: 'next', index: 1, globalStartFrame: 80, globalEndFrame: 180, transitionIn: { type, overlapFrames: 20 } });
    const project = timeline([source, incoming]);
    const props = { shot: incoming, localFrame: 10, fps: 30, timeline: project, globalFrame: 90,
      prevShot: source, prevLocalFrame: 90, transitionProgress: .5, stylePack: style, visualRegistry: registry };
    const markup = renderToStaticMarkup(createElement('svg', null, createElement(VisualStage, props)));
    assert.match(markup, new RegExp(`data-motion-transition="${type}"`));
    if (type !== 'iris-portal') assert.equal(markup.match(/data-motion-object="orb"/g)?.length, 1);
    if (type === 'iris-portal') assert.match(markup, /clipPath.*<circle/);
    assert.match(markup, /data-motion-text="vietnamese"/);
    assert.match(markup, /data-motion-main-text="Đặt hệ đo ở giữa"/);
    assert.match(markup, /data-motion-role="callout" data-noread="1"/);
  }
  assert.equal(formatMotionMetric(500, { from: 0, to: 500, format: 'clock-mmss', decimals: 0 }), '08:20');
  assert.equal(formatMotionMetric(149.6, { from: 0, to: 200, format: 'vi-decimal', decimals: 1 }), '149,6');
});

test('registered original assets, six specimen poses, both aspect ratios and legacy StylePacks work', async () => {
  const { VisualStage, OriginalAssetSpecimenSvg } = await jsxStages();
  assert.deepEqual(listStylePacks('2.5d').map(({ id }) => id), ['paper-cutout-v1', motionStyleId]);
  for (const id of ['stickman-original-v1', 'flat-cartoon-v1', 'paper-cutout-v1', 'cosmic-explainer-v1', 'cinematic-pixel-v1']) {
    assert.equal(getStylePack(id).id, id);
  }
  const specimen = renderToStaticMarkup(createElement(OriginalAssetSpecimenSvg, { interactive: false }));
  for (const label of ['Earth', 'Sun', 'Saturn', 'Venus', 'Mercury', 'Black hole', 'Marble']) assert.match(specimen, new RegExp(label));
  for (const pose of ['idle', 'fly', 'turn', 'look', 'react', 'inspect']) assert.match(specimen, new RegExp(`data-probe-pose="${pose}"`));
  const probe = registry.characters.find(({ id }) => id === 'guide-probe-v1');
  assert.equal(probe?.license, 'ORIGINAL-INTERNAL');
  for (const [width, height] of [[1080, 1920], [1920, 1080]]) {
    for (const shots of motionSampleScenes(width, height)) {
      const brief = BriefSchema.parse({ ...benchmark, style: motionStyleId, width, height, shots });
      const compiled = compileVisualPreview(brief, registry, audioRegistry);
      const props = { shot: compiled.shots[0], localFrame: 29, width, height, fps: 30, timeline: compiled,
        stylePack: style, visualRegistry: registry };
      const markup = renderToStaticMarkup(createElement('svg', null, createElement(VisualStage, props)));
      assert.match(markup, /data-cosmic-motion="1"/);
      assert.match(markup, /data-motion-object=/);
      if (shots[0].id === 'motion-legacy') assert.match(markup, /data-motion-text="legacy-title"/);
    }
  }
});
