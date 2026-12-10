import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import {
  CameraDirectorSpecSchema, CameraKeyframeSchema, MotionPresetMetadataSchema, MotionSceneSpecSchema,
  MotionTimelineSpecSchema, ObjectMotionLayerSchema, TomHungStateKeyframeSchema,
} from '../../contracts/motion.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledShotSchema, type CompiledShot, type CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { CameraRig2D, invertAffinePoint, mixCamera } from '../../src/visual/motion-engine/camera.ts';
import { evaluateCameraDirector } from '../../src/visual/motion-engine/camera-presets.ts';
import { evaluateMotionLayer, getMotionPreset } from '../../src/visual/motion-engine/motion-library.ts';
import { evaluateMotionScene } from '../../src/visual/motion-engine/scene-graph.ts';
import { resolveSceneRecipe, SCENE_RECIPES, type SceneRecipeId } from '../../src/visual/motion-engine/scene-recipes.ts';
import { evaluateTomHungPose, tomHungBodyPoint, TOMHUNG_RIG_SPEC } from '../../src/visual/motion-engine/tomhung-rig.ts';
import { cosmicMotionV1 } from '../../src/visual/styles/cosmic-motion-v1/style.ts';

const visualRoot = new URL('../../src/visual/', import.meta.url).href;
const hook = registerHooks({ load(url, context, nextLoad) {
  if (!url.startsWith(visualRoot) || !url.endsWith('.tsx')) return nextLoad(url, context);
  const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  });
  return { format: 'module', shortCircuit: true, source: outputText };
} });
const { CosmicMotionStage } = await import('../../src/visual/motion-engine/CosmicMotionStage.tsx');
const { TOMHUNG_PERFORMANCE_BEATS, TOMHUNG_PERFORMANCE_REEL, tomHungPerformanceShot } =
  await import('../../src/visual/motion-engine/TomHungPerformanceReel.tsx');
const { transitionSceneState } = await import('../../src/visual/motion-engine/transitions.tsx');
hook.deregister();

const width = 1080;
const height = 1920;
const fps = 30;
const registryJson = JSON.parse(readFileSync(new URL('../../assets/visual.registry.json', import.meta.url), 'utf8'));
const registry = VisualRegistrySchema.parse(registryJson);
const shot = (motionScene: unknown, props: Partial<CompiledShot> = {}): CompiledShot => CompiledShotSchema.parse({
  id: 's01', index: 0, localDurationFrames: 100, globalStartFrame: 0, globalEndFrame: 100,
  transitionIn: { type: 'cut', overlapFrames: 0 }, background: 'deep-space',
  character: 'tomhung-cosmic-v1', motion: 'idle', expression: 'neutral', camera: 'static', seed: 19,
  captions: [], contactEvents: [], ...props, motionScene,
});
const timeline = (shots: CompiledShot[], motionTimeline: unknown = {}): CompiledTimeline => ({
  shots, motionTimeline: MotionTimelineSpecSchema.parse(motionTimeline), totalFrames: shots.at(-1)!.globalEndFrame,
}) as CompiledTimeline;
const sample = (s: CompiledShot, frame: number, tl?: CompiledTimeline) =>
  evaluateMotionScene(tl, s, frame, s.globalStartFrame + frame, fps, width, height);
const render = (s: CompiledShot, frame: number, tl?: CompiledTimeline, other: Partial<Parameters<typeof CosmicMotionStage>[0]> = {}) =>
  renderToStaticMarkup(createElement('svg', null, createElement(CosmicMotionStage, {
    shot: s, localFrame: frame, width, height, fps, timeline: tl, stylePack: cosmicMotionV1, visualRegistry: registry, ...other,
  })));
const near = (actual: number, expected: number, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected} by more than ${tolerance}`);

test('log cameras preserve extreme endpoints and settle beyond the target while linear cameras retain their safety range', () => {
  const key = (frame: number, zoom: number, extra = {}) => CameraKeyframeSchema.parse({ frame, zoom, easing: 'linear', ...extra });
  const keyframes = [key(0, 1e-16), key(100, 1e6)];
  const rig = new CameraRig2D(keyframes);
  assert.equal(rig.evaluate(0).zoom, 1e-16);
  near(rig.evaluate(50).zoom, 1e-5, 1e-16);
  assert.equal(rig.evaluate(100).zoom, 1e6);
  assert.equal(new CameraRig2D([key(0, 1e6, { zoomSpace: 'linear' })]).evaluate(0).zoom, 100);
  const a = rig.evaluate(0);
  const b = rig.evaluate(100);
  near(mixCamera(a, b, .5).zoom, 1e-5, 1e-16);
  assert.equal(mixCamera(a, b, .5, 'linear').zoom, 100);
  const settled = new CameraRig2D([key(0, 1), key(100, 4, { settleOvershoot: .25 })]);
  assert.ok(settled.evaluate(76).zoom > 4);
  near(settled.evaluate(100).zoom, 4);
  assert.deepEqual(invertAffinePoint([1e-16, 0, 0, 1e-16, 0, 0], { x: 2e-16, y: -3e-16 }), { x: 2, y: -3 });
});

test('group camera values, velocity, and acceleration agree at a seam with unequal key intervals', () => {
  const first = shot({ sceneGroupId: 'continuous', cameraTrack: [{ frame: 0, x: 300, zoom: .01 }] });
  const second = shot({ sceneGroupId: 'continuous', cameraTrack: [
    { frame: 0, x: 520, zoom: .3 }, { frame: 63, x: 920, zoom: 240 },
  ] }, { id: 's02', index: 1, globalStartFrame: 76, globalEndFrame: 176 });
  const tl = timeline([first, second]);
  const camera = (frame: number) => frame < 76 ? sample(first, frame, tl).camera : sample(second, frame - 76, tl).camera;
  assert.deepEqual(camera(76), sample(first, 76, tl).camera);
  for (const value of [(f: number) => camera(f).x, (f: number) => Math.log(camera(f).zoom)]) {
    const at = 76;
    const delta = .01;
    const before = (value(at) - value(at - delta)) / delta;
    const after = (value(at + delta) - value(at)) / delta;
    assert.ok(Math.abs(before) > .001);
    near(before, after, .00001);
    const leftAccel = (value(at) - 2 * value(at - delta) + value(at - 2 * delta)) / delta ** 2;
    const rightAccel = (value(at + 2 * delta) - 2 * value(at + delta) + value(at)) / delta ** 2;
    near(leftAccel, rightAccel, .001);
  }
});

test('camera director modes honor explicit zoom ranges, dolly direction, overshoot, and justified holds', () => {
  const evaluate = (fields: object, frame: number) => evaluateCameraDirector(CameraDirectorSpecSchema.parse({
    preset: 'horizontal-pan', ...fields,
  }), frame, 101, { x: 0, y: 0 }, (_id, sampleFrame) => ({ x: sampleFrame, y: 33 }));
  const journey = { directorMode: 'log-scale-journey', fromZoom: 1e-16, toZoom: 1e6, settleRatio: 0 };
  assert.equal(evaluate(journey, 0).zoom, 1e-16);
  near(evaluate(journey, 50).zoom, 1e-5, 1e-16);
  assert.equal(evaluate(journey, 100).zoom, 1e6);
  for (const [mode, direction] of [['dolly-in', 1], ['dolly-out', -1]] as const) {
    assert.equal(Math.sign(evaluate({ directorMode: mode }, 100).zoom - evaluate({ directorMode: mode }, 0).zoom), direction);
  }
  const settle = { directorMode: 'controlled-overshoot-settle', fromZoom: 1, toZoom: 2, settleRatio: .24 };
  assert.ok(evaluate(settle, 76).zoom > 2);
  near(evaluate(settle, 100).zoom, 2);
  const hold = { preset: 'camera-hold', targetObjectId: 'moving', fromZoom: 3, startRatio: .18, justification: 'Read the comparison.' };
  assert.deepEqual(evaluate(hold, 0), { x: 18, y: 33, zoom: 3, rotationDeg: 0 });
  assert.deepEqual(evaluate(hold, 65), evaluate(hold, 0));
});

test('all eight motion presets compose deterministic, parameter-sensitive visual output with original provenance', () => {
  const inspect = (id: string, frame: number, params?: Record<string, number>) => evaluateMotionLayer(
    ObjectMotionLayerSchema.parse({ presetId: id, params }), { frame, fps, targetOffset: { x: 40, y: -25 } },
  );
  const examples = [
    ['elastic-settle', 5, 'stretch', 0],
    ['glow-breathing', 24, 'intensity', 0],
    ['orbit-companion-track', 17, 'radiusX', 0],
    ['scale-morph', 34, 'ratio', 1],
    ['object-assemble', 15, 'fromX', 0],
    ['comparison-shift', 22, 'distanceX', 0],
    ['density-buoyancy-bob', 21, 'heightPx', 0],
    ['counter-tick', 29, 'steps', 1],
  ] as const;
  for (const [id, frame, param, value] of examples) {
    const preset = MotionPresetMetadataSchema.parse(getMotionPreset(id));
    assert.equal(preset.registryStatus, 'candidate', id);
    assert.equal(preset.provenance, 'ORIGINAL-INTERNAL', id);
    assert.equal(preset.cameraCompatible, true, id);
    assert.ok(preset.usageExample && registry.motions.some((entry) => entry.id === id && entry.license === preset.provenance), id);
    const result = inspect(id, frame);
    assert.deepEqual(result, inspect(id, frame), id);
    assert.notDeepEqual(result, inspect(id, frame, { [param]: value }), id);
  }
  assert.equal(inspect('object-assemble', 0).opacityMul, 0);
  assert.equal(inspect('object-assemble', 35).opacityMul, 1);
  assert.equal(inspect('counter-tick', 80).visualChannels.counterProgress, 1);
  assert.match(render(shot({ objects: [{ id: 'clock', kind: 'clock-dial',
    metadata: { angleDeg: 180 }, motionLayers: [{ presetId: 'counter-tick' }] }] }), 36), /data-dial-angle="90"/);
});

test('editorial type preserves NFC, separates its unit, and masks a staggered rolling counter to the safe area', () => {
  const s = shot({ textCues: [
    { id: 'editorial', text: 'Độ dài'.normalize('NFD'), layoutPreset: 'editorial-metric', eyebrow: 'ĐO LƯỜNG'.normalize('NFD'),
      unitText: 'mét', startFrame: 0, endFrame: 95, x: 1, y: 1, align: 'start', fontSize: 112, staggerFrames: 9,
      accentColor: '#80FFD1', metric: { from: 21, to: 1453, format: 'integer' } },
    { id: 'rolling', text: 'Quãng đường', layoutPreset: 'rolling-counter', startFrame: 0, endFrame: 95, x: 550, y: 1000,
      metric: { from: 0, to: 148, format: 'integer', unit: 'km' } },
  ] });
  const early = render(s, 6);
  assert.match(early, /data-text-part="main" opacity="0"/);
  const frame = render(s, 31);
  assert.match(frame, /data-motion-main-text="Độ dài"/);
  assert.match(frame, /data-text-part="eyebrow".*ĐO LƯỜNG/);
  assert.match(frame, /data-text-part="unit".*fill="#80FFD1"[^>]*>mét</);
  assert.match(frame, /font-variant-numeric:tabular-nums/);
  assert.match(frame, /data-motion-text-layout="rolling-counter".*aria-label="\d+"/);
  const safeTop = frame.match(/<clipPath [^>]+-safe"><rect x="81" y="([\d.]+)"/)?.[1];
  near(Number(safeTop), 172.8);
});

test('aperture masks both scenes, isolates headline replacements and fully unmounts the outgoing galaxy', () => {
  const first = shot({ objects: [{ id: 'outgoing-galaxy', kind: 'galaxy' }, { id: 'shared', kind: 'earth' }],
    textCues: [{ id: 'outgoing-title', text: 'Hệ sao', role: 'title', startFrame: 0, endFrame: 100, x: 540, y: 330,
      nonOverlappingGroup: 'headline', exitAnimation: 'none' }] });
  const incoming = shot({
    transition: { type: 'aperture-clip', overlapFrames: 16, persistObjectIds: ['shared'], portalTargetCenter: { x: 430, y: 884 } },
    objects: [{ id: 'incoming-star', kind: 'sun' }, { id: 'shared', kind: 'earth' }],
    textCues: [{ id: 'incoming-title', text: 'Ngôi sao', role: 'title', startFrame: 0, endFrame: 95, x: 540, y: 330,
      nonOverlappingGroup: 'headline' }],
  }, { id: 's02', index: 1, globalStartFrame: 76, globalEndFrame: 176, transitionIn: { type: 'fade', overlapFrames: 24 } });
  const tl = timeline([first, incoming]);
  assert.match(render(first, 72, tl), /data-motion-text="outgoing-title"/);
  assert.doesNotMatch(render(first, 75, tl), /data-motion-text="outgoing-title"/);
  assert.doesNotMatch(render(incoming, 0, tl), /data-motion-text="(?:outgoing|incoming)-title"/);
  const during = render(incoming, 7, tl);
  assert.match(during, /data-motion-transition="aperture-clip"/);
  assert.match(during, /<circle cx="430" cy="884" r="[1-9]/);
  assert.match(during, /clip-rule="evenodd"/);
  assert.match(during, /data-motion-object="outgoing-galaxy"/);
  assert.match(during, /data-motion-text="incoming-title"/);
  assert.doesNotMatch(during, /data-motion-text="outgoing-title"/);
  assert.equal(during.match(/data-motion-object="shared"/g)?.length, 1);
  const after = render(incoming, 16, tl, { prevShot: first, prevLocalFrame: 92, transitionProgress: .4 });
  assert.doesNotMatch(after, /outgoing-galaxy|data-motion-transition/);
  assert.match(after, /data-motion-object="incoming-star"/);
  const completed = transitionSceneState(sample(first, 90, tl), sample(incoming, 16, tl), incoming.motionScene!.transition!, 1);
  assert.equal(completed.outgoing.objectsMap.size, 0);
  assert.equal(completed.outgoing.objectsOrdered.length, 0);
});

test('artwork renders all harvested kinds and optional telemetry and production copy remain off by default', () => {
  const kinds = ['optical-inset', 'spacetime-grid', 'density-cutaway', 'water-tank', 'spacecraft', 'neutron-star',
    'white-dwarf', 'red-giant', 'elliptical-galaxy', 'star-cluster', 'clock-dial'];
  const s = shot({
    objects: kinds.map((kind, i) => ({
      id: kind, kind, position: { x: 100 + (i % 4) * 250, y: 400 + Math.floor(i / 4) * 300 }, baseRadius: 55,
      ...(kind === 'optical-inset' && { targetObjectId: 'spacecraft', metadata: { fovDeg: 27 } }),
    })),
    notToScaleLabel: 'Sơ đồ không theo tỉ lệ',
    textCues: [
      { id: 'scale', role: 'title', text: 'Minh họa không theo tỉ lệ', x: 540, y: 300, startFrame: 0, endFrame: 95 },
      { id: 'source', role: 'metric', eyebrow: 'ESA', text: 'Tỉ lệ', x: 540, y: 300, startFrame: 0, endFrame: 95 },
      { id: 'debug', role: 'title', text: '[debug]'.normalize('NFD'), x: 540, y: 300, startFrame: 0, endFrame: 95 },
      { id: 'licensed', licenseAttributionRequired: true, role: 'source-attribution', text: 'Nguồn: NASA',
        x: 540, y: 340, startFrame: 0, endFrame: 95 },
    ],
  });
  const markup = render(s, 35, timeline([s], { fovRibbon: { label: 'Trường nhìn' } }));
  for (const kind of kinds) {
    assert.match(markup, new RegExp(`data-visual-evidence="${kind}"`), kind);
    assert.equal(registry.props.find(({ id }) => id === kind)?.license, 'ORIGINAL-INTERNAL', kind);
  }
  assert.equal(markup.match(/data-visual-evidence="spacecraft"/g)?.length, 2);
  assert.doesNotMatch(markup, /không theo tỉ lệ|ESA|\[debug\]|data-motion-fov-ribbon|NaN/);
  assert.match(markup, /Nguồn: NASA/);
  const enabled = render(s, 35, timeline([s], { fovRibbon: { enabled: true, label: 'Trường nhìn',
    stops: [{ width: 2000, label: 'Rộng' }, { width: 500, label: 'Cận' }] } }));
  assert.match(enabled, /data-motion-fov-ribbon="1".*Trường nhìn.*Rộng.*Cận/);
});

test('new TomHưng performances remain deterministic and keep the projected silhouette within the configured margins', () => {
  const motions = ['point-down', 'compare-two', 'orbit-companion', 'celebrate', 'hesitate', 'follow-object'] as const;
  const projectedArms = (pose: ReturnType<typeof evaluateTomHungPose>) => JSON.stringify({ lean: pose.lean, arms: pose.arms });
  const signatures = new Set<string>();
  for (const motion of motions) {
    const input = { frame: 17, fps, states: [TomHungStateKeyframeSchema.parse({ frame: 0, motion })] };
    const pose = evaluateTomHungPose(input);
    assert.deepEqual(pose, evaluateTomHungPose(input));
    signatures.add(projectedArms(pose));
  }
  assert.equal(signatures.size, motions.length);
  const compare = evaluateTomHungPose({ frame: 28, fps, states: [TomHungStateKeyframeSchema.parse({
    frame: 0, motion: 'compare-two', lookAtObjectId: 'left', gestureTargetObjectId: 'right',
  })], resolveObject: (id) => ({ x: id === 'left' ? -122 : 122, y: 0 }) });
  assert.ok(compare.handPoints.left.x < -115 && compare.handPoints.right.x > 115);
  for (const [edge, zoom, margin] of [[5, 1, 96], [1068, 2, 150], [55, 10, 96]]) {
    const projection = ({ x, y }: { x: number; y: number }) => ({ x: edge + zoom * (x + .22 * y), y: 920 + y * zoom });
    const pose = evaluateTomHungPose({ frame: 17, fps, viewportWidth: width, artToScreen: projection,
      states: [TomHungStateKeyframeSchema.parse({ frame: 0, motion: 'celebrate', safeMarginPx: margin === 96 ? undefined : margin })] });
    const hull = [{ x: -80, y: -145 }, { x: 80, y: -145 }, { x: -90, y: 56 }, { x: 90, y: 56 },
      ...Object.values(pose.arms).flatMap(({ hand }) => [{ x: hand.x - 21, y: hand.y }, { x: hand.x + 21, y: hand.y }])];
    for (const point of hull) {
      const px = projection(tomHungBodyPoint(pose, point)).x;
      assert.ok(px >= margin - .0001 && px <= width - margin + .0001, `x=${px} with margin ${margin}`);
    }
  }
  assert.equal(TOMHUNG_RIG_SPEC.status, 'candidate');
  assert.equal(TOMHUNG_RIG_SPEC.colors.crown, '#FFD42A');
});

test('the 15-second performance reel exercises its eight poses with visible interaction targets', () => {
  assert.deepEqual(TOMHUNG_PERFORMANCE_REEL, { width, height, fps, durationInFrames: 450 });
  const motions = ['enter', 'curious', 'point-up', 'compare-two', 'hold-object', 'surprise', 'orbit-companion', 'celebrate'];
  for (const [index, { frame }] of TOMHUNG_PERFORMANCE_BEATS.entries()) {
    const markup = render(tomHungPerformanceShot, frame + 14);
    assert.match(markup, new RegExp(`data-tomhung-motion="${motions[index]}"`));
    assert.match(markup, /data-tomhung-crown="two-peak"/);
    assert.doesNotMatch(markup, /NaN|data-motion-fov-ribbon/);
    if (index === 3) assert.match(markup, /data-motion-object="compare-left".*data-motion-object="compare-right"/);
    if (index === 4) assert.match(markup, /data-tomhung-attachment="earth"/);
  }
  assert.match(render(tomHungPerformanceShot, 443), /data-tomhung-brand-signature="crown-bounce"/);
});

test('the 12 recipes validate, resolve through the stage, and give explicit authored fields precedence', () => {
  const ids = Object.keys(SCENE_RECIPES) as SceneRecipeId[];
  assert.equal(ids.length, 12);
  assert.deepEqual(registryJson.sceneRecipes.map(({ id }: { id: string }) => id), ids);
  for (const id of ids) {
    const parameters = { title: 'Nhìn gần', primaryLabel: 'Đối tượng A', secondaryLabel: 'Đối tượng B', toValue: 42 };
    const recipe = MotionSceneSpecSchema.parse(resolveSceneRecipe(id, parameters));
    assert.ok(recipe.objects.length > 0 && recipe.textCues.length > 0, id);
    const s = shot({ recipeId: id, recipeParams: parameters });
    assert.match(render(s, 60), /data-motion-object=/, id);
    assert.match(render(s, 60), /data-motion-main-text="Nhìn gần"/, id);
  }
  const overridden = shot({ recipeId: 'planet-orbit-explanation',
    recipeParams: { omit: ['cameraDirector', 'textCues'], orbitSpeedDegPerSec: 61, title: 'Ẩn' },
    objects: [{ id: 'custom', kind: 'spacecraft' }],
    cameraTrack: [{ frame: 0, zoom: 2 }],
  });
  assert.equal(sample(overridden, 20).camera.zoom, 2);
  assert.deepEqual([...sample(overridden, 20).objectsMap.keys()], ['custom']);
  assert.doesNotMatch(render(overridden, 20), /Ẩn/);
  assert.deepEqual(resolveSceneRecipe('planet-orbit-explanation', {}, { objects: [] }).objects, []);
  const orbit = resolveSceneRecipe('planet-orbit-explanation', { orbitSpeedDegPerSec: 61 });
  assert.equal(orbit.objects?.find(({ id }) => id === 'orbit-companion')?.orbit?.angularSpeedDegPerSec, 61);
});
