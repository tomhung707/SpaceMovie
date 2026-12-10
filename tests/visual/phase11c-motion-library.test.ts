import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import {
  CameraDirectorPresetSchema, CameraDirectorSpecSchema, CameraKeyframeSchema, ContinuousTransitionSchema,
  KineticTextCueSchema, MotionLibraryCategorySchema, MotionLoopModeSchema, MotionObjectSpecSchema,
  MotionPresetMetadataSchema, MotionSceneSpecSchema, MotionTimelineSpecSchema, ObjectMotionLayerSchema,
} from '../../contracts/motion.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import type { CompiledShot, CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { defaultLibraryLayers, libraryCameraDirector, motionLibraryKinds, motionLibraryShot } from '../../src/explorer/motionLibrarySamples.ts';
import { CameraRig2D, worldToScreen } from '../../src/visual/motion-engine/camera.ts';
import {
  MOTION_PRESET_REGISTRY, composeMotionLayers, evaluateMotionLayer, getMotionPreset, listMotionPresets,
} from '../../src/visual/motion-engine/motion-library.ts';
import { evaluateMotionScene } from '../../src/visual/motion-engine/scene-graph.ts';
import { evaluateTomHungPose, TOMHUNG_RIG_SPEC } from '../../src/visual/motion-engine/tomhung-rig.ts';
import { motionSafeArea } from '../../src/visual/motion-engine/compositions.ts';
import { getStylePack } from '../../src/visual/styles/index.ts';

const width = 1080;
const height = 1920;
const fps = 30;
const visualRegistry = VisualRegistrySchema.parse(JSON.parse(readFileSync(new URL('../../assets/visual.registry.json', import.meta.url), 'utf8')));
const stylePack = getStylePack('cosmic-motion-v1');
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, `${a} differs from ${b}`);
const baseShot = motionLibraryShot('earth', [], libraryCameraDirector('camera-hold'), width, height);
const scene = (spec: unknown, overrides: Partial<CompiledShot> = {}): CompiledShot => ({
  ...baseShot, ...overrides, motionScene: MotionSceneSpecSchema.parse(spec),
});
const evaluate = (shot: CompiledShot, frame: number, timeline?: CompiledTimeline) =>
  evaluateMotionScene(timeline, shot, frame, shot.globalStartFrame + frame, fps, width, height);
const motionLayer = (presetId: string, overrides = {}) => ObjectMotionLayerSchema.parse({ presetId, ...overrides });

async function loadSvgComponents() {
  const visualSources = new URL('../../src/visual/', import.meta.url).href;
  const hook = registerHooks({ load(url, context, nextLoad) {
    if (!url.startsWith(visualSources) || !url.endsWith('.tsx')) return nextLoad(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
    });
    return { format: 'module', shortCircuit: true, source: outputText };
  } });
  try {
    return {
      ...await import('../../src/visual/motion-engine/artwork.tsx'),
      ...await import('../../src/visual/motion-engine/CosmicMotionStage.tsx'),
      ...await import('../../src/visual/motion-engine/transitions.tsx'),
      ...await import('../../src/visual/motion-engine/typography.tsx'),
    };
  } finally {
    hook.deregister();
  }
}
const svgMarkup = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement('svg', null, node));

test('all 16 camera presets move throughout a shot except an explicit steady hold', () => {
  const presets = CameraDirectorPresetSchema.options;
  assert.equal(presets.length, 16);
  for (const preset of presets) {
    const shot = motionLibraryShot('earth', [], libraryCameraDirector(preset), width, height);
    const stills = [0, 45, 90, 135, 179].map((frame) => evaluate(shot, frame).camera);
    assert.ok(stills.every((camera) => Object.values(camera).every(Number.isFinite)), preset);
    if (preset === 'camera-hold') {
      assert.ok(stills.every((camera) => camera.x === stills[0].x && camera.y === stills[0].y && camera.zoom === stills[0].zoom), preset);
      continue;
    }
    for (let i = 1; i < stills.length; i++) {
      const a = stills[i - 1];
      const b = stills[i];
      assert.ok(Math.hypot(b.x - a.x, b.y - a.y) > .1 || Math.abs(Math.log(b.zoom / a.zoom)) > .001, `${preset} interval ${i}`);
    }
  }
});

test('camera respects normalized keys, global tracks, fallback motion, framing targets, and settle windows', () => {
  const track = [{ frame: 0, progress: 0, zoom: 1 }, { frame: 0, progress: 1, zoom: 9, easing: 'linear' }]
    .map((key) => CameraKeyframeSchema.parse(key));
  near(new CameraRig2D(track, undefined, 121).evaluate(60).zoom, 3);
  const director = { preset: 'dramatic-push-in' };
  const explicit = scene({ cameraTrack: track, cameraDirector: director }, { localDurationFrames: 121 });
  near(evaluate(explicit, 60).camera.zoom, 3);
  const globalTrack = MotionTimelineSpecSchema.parse({ cameraTrack: [{ frame: 0, zoom: 1 }, { frame: 0, progress: 1, zoom: 16, easing: 'linear' }] });
  const globalOnly = scene({ cameraDirector: director });
  const timeline = { motionTimeline: globalTrack, shots: [globalOnly], totalFrames: 241 } as CompiledTimeline;
  near(evaluate(globalOnly, 120, timeline).camera.zoom, 4);
  for (const preset of ['push', 'pull', 'pan-left', 'pan-right', 'tracking'] as const) {
    const fallback = scene({}, { camera: preset });
    assert.notDeepEqual(evaluate(fallback, 35).camera, evaluate(fallback, 140).camera);
  }
  const objects = [
    { id: 'first', kind: 'earth', position: { x: 200, y: 400 },
      tracks: { position: [{ frame: 0, x: 200, y: 400 }, { frame: 179, x: 340, y: 500 }] } },
    { id: 'second', kind: 'moon', position: { x: 700, y: 950 } },
  ];
  const focus = scene({ objects, cameraDirector: { preset: 'focus-shift', targetObjectId: 'first', secondaryTargetObjectId: 'second' } });
  near(evaluate(focus, 0).camera.x, 200);
  near(evaluate(focus, 179).camera.x, 700);
  const hold = scene({ objects, cameraDirector: { preset: 'camera-hold', targetObjectId: 'first', justification: 'Hold for a reading.' } });
  assert.deepEqual(evaluate(hold, 0).camera, evaluate(hold, 125).camera);
  const window = scene({ cameraDirector: CameraDirectorSpecSchema.parse({
    preset: 'slow-push-in', fromZoom: 1, toZoom: 9, easing: 'linear', startRatio: .2, endRatio: .8, settleRatio: 0,
  }) }, { localDurationFrames: 101 });
  near(evaluate(window, 10).camera.zoom, 1);
  near(evaluate(window, 50).camera.zoom, 3);
  near(evaluate(window, 90).camera.zoom, 9);
  const settling = scene({ cameraDirector: { ...window.motionScene!.cameraDirector, settleRatio: .25 } }, { localDurationFrames: 101 });
  const zoom = (frame: number) => Math.log(evaluate(settling, frame).camera.zoom);
  assert.ok(zoom(80) - zoom(79) < (zoom(69) - zoom(68)) * .2);
});

test('motion layers combine transforms, channels and event timing without replacing same-channel contributions', () => {
  const registry = Object.values(MOTION_PRESET_REGISTRY);
  assert.equal(registry.length, 29);
  registry.forEach((metadata) => assert.deepEqual(MotionPresetMetadataSchema.parse(metadata), getMotionPreset(metadata.id)));
  assert.deepEqual(new Set(registry.map(({ category }) => category)), new Set(MotionLibraryCategorySchema.options));
  assert.deepEqual(new Set(registry.map(({ loopMode }) => loopMode)), new Set(MotionLoopModeSchema.options));
  assert.ok(listMotionPresets({ kind: 'earth', category: 'celestial' }).some(({ id }) => id === 'earth-axial-spin'));
  const layers = [
    motionLayer('solar-corona-pulse'), motionLayer('solar-plasma-shimmer', { slot: 'lighting' }),
    motionLayer('gentle-float', { slot: 'secondary' }), motionLayer('pendulum-sway', { slot: 'secondary' }),
    motionLayer('breathe-scale', { slot: 'secondary' }), motionLayer('breathe-scale', { slot: 'environmental', weight: .4 }),
    motionLayer('starfield-twinkle', { slot: 'environmental', seed: 37 }),
  ];
  const ctx = { frame: 24, fps };
  const all = composeMotionLayers(layers, ctx);
  const parts = layers.map((layer) => evaluateMotionLayer(layer, ctx));
  assert.notEqual(all.dy, 0);
  assert.notEqual(all.rotationDeg, 0);
  near(all.scaleX, parts[4].scaleX * parts[5].scaleX);
  near(all.visualChannels.glow!, parts[1].visualChannels.glow! + parts[6].visualChannels.glow!);
  assert.equal(all.visualChannels.spinPhase, parts[0].visualChannels.spinPhase);
  assert.equal(all.visualChannels.cloudPhase, parts[1].visualChannels.cloudPhase);
  const spring = motionLayer('squash-pop', { triggerEvent: 'contact' });
  assert.equal(evaluateMotionLayer(spring, ctx).scaleX, 1);
  assert.equal(evaluateMotionLayer(spring, { ...ctx, eventFrame: () => 25 }).scaleX, 1);
  assert.notEqual(evaluateMotionLayer(spring, { ...ctx, eventFrame: () => 20 }).scaleX, 1);
  const seeded = motionLayer('starfield-twinkle', { seed: 9 });
  assert.deepEqual(evaluateMotionLayer(seeded, ctx), evaluateMotionLayer(seeded, ctx));
  assert.notEqual(evaluateMotionLayer(seeded, ctx).visualChannels.glow, evaluateMotionLayer({ ...seeded, seed: 23 }, ctx).visualChannels.glow);
});

test('persistent objects sample a shared procedural phase across shots and local phase resets are supported', () => {
  const objects = [
    { id: 'keep', kind: 'earth', persistMotionPhase: true, motionLayers: [motionLayer('earth-axial-spin'), motionLayer('gentle-float')] },
    { id: 'restart', kind: 'earth', persistMotionPhase: false, motionLayers: [motionLayer('earth-axial-spin')] },
  ];
  const first = scene({ objects }, { id: 'first' });
  const next = scene({ objects }, { id: 'next', globalStartFrame: 90, globalEndFrame: 270 });
  const a = evaluate(first, 100);
  const b = evaluate(next, 10);
  assert.deepEqual(a.objectsMap.get('keep')?.visualChannels, b.objectsMap.get('keep')?.visualChannels);
  assert.deepEqual(a.objectsMap.get('keep')?.matrix, b.objectsMap.get('keep')?.matrix);
  assert.notEqual(a.objectsMap.get('restart')?.visualChannels.spinPhase, b.objectsMap.get('restart')?.visualChannels.spinPhase);
  assert.equal(b.objectsMap.get('keep')?.motionFrame, 100);
  assert.equal(b.objectsMap.get('restart')?.motionFrame, 10);
});

test('cosmic and diagram primitives generate deterministic animated SVG geometry', async () => {
  const { MotionArtwork } = await loadSvgComponents();
  const art = (kind: typeof motionLibraryKinds[number], frame: number, metadata?: unknown) => svgMarkup(createElement(MotionArtwork, {
    id: 'sample', kind, spec: MotionObjectSpecSchema.parse({ id: 'sample', kind, metadata }), seed: 42, seconds: frame / fps, motionFrame: frame,
  }));
  for (const kind of motionLibraryKinds.filter((kind) => kind !== 'tomhung-cosmic-v1')) {
    const atStart = art(kind, 0);
    const later = art(kind, 45);
    assert.match(atStart, new RegExp(`data-visual-evidence="${kind}"`));
    assert.notEqual(atStart, later, kind);
    assert.equal(atStart, art(kind, 0), kind);
    assert.doesNotMatch(later, /NaN|Infinity/);
  }
  const axial = { axialRotationDegPerSec: 120, cloudDriftSpeed: 0, showCityLights: true, dayNightTerminatorDeg: 12 };
  const geometry = (markup: string) => markup.match(/data-earth-surface="axial"><use href="#sample-terrain" x="([^"]+)"/)?.[1];
  const atStart = art('earth', 0, axial);
  assert.notEqual(geometry(atStart), geometry(art('earth', 45, axial)));
  assert.equal(geometry(atStart), geometry(art('earth', 90, axial)));
  assert.match(atStart, /city-night/);
  assert.match(atStart, /rotate\(12\)/);
  for (const diagramKind of ['line-graph', 'bar-chart', 'wave-pulse', 'vector-flow', 'orbit-diagram']) {
    const options = { diagramKind, diagramValues: [-4, 0, 1, 12] };
    assert.notEqual(art('diagram-graph', 0, options), art('diagram-graph', 45, options), diagramKind);
  }
});

test('new transitions interpolate through the stage and align different hero objects for match-position', async () => {
  const { CosmicMotionStage, transitionSceneState } = await loadSvgComponents();
  const first = scene({ objects: [{ id: 'from', kind: 'galaxy', isHero: true, position: { x: 435, y: 800 } }] }, { id: 'from' });
  for (const type of ['foreground-wipe', 'zoom-through', 'match-position', 'focus-shift'] as const) {
    const transition = ContinuousTransitionSchema.parse({ type, overlapFrames: 60 });
    const next = scene({ transition, objects: [{ id: 'to', kind: 'earth', isHero: true, position: { x: 685, y: 980 } }] },
      { id: 'to', index: 1, globalStartFrame: 120, globalEndFrame: 300 });
    const render = (frame: number) => svgMarkup(createElement(CosmicMotionStage, {
      shot: next, prevShot: first, localFrame: frame, prevLocalFrame: 120 + frame, transitionProgress: (frame + 1) / 60,
      fps, width, height, visualRegistry, stylePack,
    }));
    assert.match(render(0), new RegExp(`data-motion-transition="${type}"`));
    assert.notEqual(render(0), render(45));
    if (type === 'match-position') {
      const mixed = transitionSceneState(evaluate(first, 120), evaluate(next, 0), transition, 0);
      const screenPoint = (part: typeof mixed.incoming) =>
        worldToScreen(part.camera, part.objectsOrdered[0].position, 1, width, height);
      assert.deepEqual(screenPoint(mixed.outgoing), screenPoint(mixed.incoming));
    }
  }
});

test('kinetic modes animate text, counters, tracking and exit effects inside the safe area', async () => {
  const { KineticText } = await loadSvgComponents();
  const shot = scene({ objects: [{ id: 'anchor', kind: 'earth', position: { x: 540, y: 825 } }],
    cameraDirector: { preset: 'horizontal-pan' } });
  const modes = ['masked-reveal', 'number-count-up', 'characterless-kinetic-title', 'scale-emphasis', 'data-reveal',
    'label-tracking', 'highlight-wipe', 'text-to-text-transition', 'coordinated-exit'] as const;
  const text = (animation: typeof modes[number], frame: number, extra = {}) => svgMarkup(createElement(KineticText, {
    cue: KineticTextCueSchema.parse({
      id: 'cue', text: 'Initial', subtext: 'Destination', role: 'title', startFrame: 0, endFrame: 60,
      x: animation === 'label-tracking' ? 0 : width - 2, y: animation === 'label-tracking' ? 0 : 25,
      animation, anchorObjectId: 'anchor', metric: { from: 0, to: 80, format: 'integer' }, ...extra,
    }),
    frame, fps, scene: evaluate(shot, frame), id: 'cue', color: '#FFFFFF', accent: '#FFCCEE',
  }));
  const safe = motionSafeArea(width, height);
  for (const mode of modes) {
    const a = text(mode, 0);
    const b = text(mode, 45);
    assert.notEqual(a, b, mode);
    assert.ok(a.includes(`<rect x="${safe.left}" y="${safe.top}" width="${safe.right - safe.left}"`), mode);
  }
  assert.match(text('number-count-up', 0), />0<\/text>/);
  assert.match(text('number-count-up', 45), />80<\/text>/);
  assert.match(text('text-to-text-transition', 45), />Destination<\/text>/);
  const x = (markup: string) => markup.match(/<text x="([^"]+)"/)?.[1];
  assert.equal(x(text('number-count-up', 0)), x(text('number-count-up', 45)));
  assert.notEqual(x(text('label-tracking', 0)), x(text('label-tracking', 45)));
  assert.notEqual(text('masked-reveal', 52, { exitAnimation: 'wipe-out', exitDurationFrames: 20 }),
    text('masked-reveal', 52, { exitAnimation: 'none' }));
});

test('TomHưng layers and zero-gravity motion preserve the candidate SVG identity', async () => {
  const { CosmicMotionStage } = await loadSvgComponents();
  const shot = motionLibraryShot('tomhung-cosmic-v1', defaultLibraryLayers('tomhung-cosmic-v1').filter((layer) => layer !== undefined),
    libraryCameraDirector('camera-hold'), width, height);
  const render = (frame: number) => svgMarkup(createElement(CosmicMotionStage,
    { shot, localFrame: frame, fps, width, height, visualRegistry, stylePack }));
  const start = render(0);
  const later = render(45);
  assert.equal(TOMHUNG_RIG_SPEC.status, 'candidate');
  for (const markup of [start, later]) {
    assert.match(markup, /data-tomhung-rig="tomhung-cosmic-v1"/);
    assert.match(markup, /data-tomhung-motion="zero-gravity"/);
    assert.match(markup, /data-tomhung-crown="two-peak"/);
    assert.match(markup, /data-tomhung-body="1"[^>]*fill="#FFFFFF" stroke="#101219"/);
    assert.match(markup, /data-tomhung-emblem="T"[^>]*stroke="#101219"/);
    assert.match(markup, /stop-color="#FFD42A"/);
    assert.doesNotMatch(markup, /data-tomhung-(eye|mouth|hair)/);
  }
  const bodyPath = (markup: string) => markup.match(/data-tomhung-body="1" d="([^"]+)"/)?.[1];
  assert.equal(bodyPath(start), bodyPath(later));
  assert.notDeepEqual(evaluate(shot, 0).objectsMap.get('subject')?.matrix, evaluate(shot, 45).objectsMap.get('subject')?.matrix);
  const poses = [0, 45].map((frame) => evaluateTomHungPose({ frame, fps, states: shot.motionScene!.objects[0].tomhungStates }));
  assert.notDeepEqual(poses[0].offset, poses[1].offset);
});
