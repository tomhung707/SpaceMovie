import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { ColorMoodSchema, CompositionFamilySchema, MotionSceneSpecSchema, TomHungMotionSchema } from '../../contracts/motion.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledShotSchema } from '../../contracts/timeline.schema.ts';
import { defaultTomHungPreview, tomHungPreviewShot } from '../../src/explorer/cosmicSamples.ts';
import { screenToWorld, worldToScreen } from '../../src/visual/motion-engine/camera.ts';
import { COLOR_MOOD_THEMES, motionSafeArea, resolveComposition } from '../../src/visual/motion-engine/compositions.ts';
import { mulberry32 } from '../../src/visual/motion-engine/math.ts';
import { evaluateMotionScene } from '../../src/visual/motion-engine/scene-graph.ts';
import {
  DEFAULT_TOMHUNG_STATE, evaluateTomHungPose, solveTomHungArmIk, tomHungBodyPoint,
  TOMHUNG_MOTION_LIBRARY_MANIFEST, TOMHUNG_PROP_KINDS, TOMHUNG_RIG_SPEC,
} from '../../src/visual/motion-engine/tomhung-rig.ts';
import { getStylePack } from '../../src/visual/styles/index.ts';

const svgMarkup = (element: React.ReactElement) => renderToStaticMarkup(React.createElement('svg', null, element));
const fps = 30;
const RIG = TOMHUNG_RIG_SPEC.id;
const defaultState = DEFAULT_TOMHUNG_STATE;
const library = TOMHUNG_MOTION_LIBRARY_MANIFEST;
const rawRegistry = JSON.parse(readFileSync(new URL('../../assets/visual.registry.json', import.meta.url), 'utf8'));
const registry = VisualRegistrySchema.parse(rawRegistry);
const stylePack = getStylePack('cosmic-motion-v1');
const sizes = [[1080, 1920], [1920, 1080]] as const;
const norm = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a: number, b: number, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, `${a} vs. ${b}`);

const shotOf = (motionScene: unknown) => CompiledShotSchema.parse({
  id: 'tomhung-test', index: 0, localDurationFrames: 126, globalStartFrame: 0, globalEndFrame: 126,
  transitionIn: { type: 'cut', overlapFrames: 0 }, background: 'deep-space', character: RIG,
  motion: 'idle', expression: 'neutral', camera: 'static', seed: 123, captions: [], contactEvents: [],
  motionScene,
});

async function visualModules() {
  const base = new URL('../../src/visual/', import.meta.url).href;
  const hooks = registerHooks({ load(url, context, nextLoad) {
    if (!url.startsWith(base) || !url.endsWith('.tsx')) return nextLoad(url, context);
    return { format: 'module', shortCircuit: true, source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
    }).outputText };
  } });
  try {
    return {
      ...await import('../../src/visual/motion-engine/tomhung-cosmic.tsx'),
      ...await import('../../src/visual/motion-engine/CosmicMotionStage.tsx'),
      ...await import('../../src/visual/motion-engine/typography.tsx'),
    };
  } finally {
    hooks.deregister();
  }
}

test('Cosmic rig and prop registry entries carry candidate status and original provenance', () => {
  assert.equal(TOMHUNG_RIG_SPEC.status, 'candidate');
  assert.equal(TOMHUNG_RIG_SPEC.crown.peaks, 2);
  assert.equal(rawRegistry.characters.find(({ id }: { id: string }) => id === RIG).status, 'candidate');
  assert.equal(rawRegistry.rigs.find(({ id }: { id: string }) => id === RIG).status, 'candidate');
  assert.equal(registry.characters.find(({ id }) => id === RIG)?.license, 'ORIGINAL-INTERNAL');
  assert.equal(registry.characters.find(({ id }) => id === RIG)?.locked, undefined);
  assert.equal(registry.characters.find(({ id }) => id === 'tomhung-v1')?.locked, true);
  for (const id of new Set(['human-silhouette', ...Object.values(TOMHUNG_PROP_KINDS)])) {
    const asset = registry.props.find((prop) => prop.id === id);
    assert.ok(asset?.compatibleRigs?.includes(RIG));
    assert.equal(asset?.license, 'ORIGINAL-INTERNAL');
    assert.ok(asset?.preview.includes('style=cosmic-motion-v1'));
  }
});

test('five views preserve the two-peak crown, simple black T and faceless back/side', async () => {
  const { TomHungCosmic, TomHungPoseSheetSvg, TomHungModelSheetSvg, TomHungExpressionSheetSvg, TomHungBrandSignatureStripSvg } = await visualModules();
  for (const facing of TOMHUNG_RIG_SPEC.facings) {
    const pose = evaluateTomHungPose({ frame: 20, fps, states: [{ ...defaultState, facing }] });
    const svg = svgMarkup(React.createElement(TomHungCosmic, { id: facing, pose, isHero: true }));
    assert.ok(svg.includes(`data-tomhung-facing="${facing}"`));
    assert.match(svg, /data-tomhung-rig="tomhung-cosmic-v1"/);
    assert.match(svg, /data-hero-object="1"/);
    assert.match(svg, /data-tomhung-crown-valid="1"/);
    assert.match(svg, /data-tomhung-crown="two-peak"/);
    assert.match(svg, /data-tomhung-body="1"[^>]+fill="#FFFFFF"/);
    assert.doesNotMatch(svg, /(?:data-[\w-]*?(?:eyes?|mouth|hair)|<image|<text)/i);
    const show = facing !== 'side' && facing !== 'back';
    assert.equal(svg.includes('data-tomhung-emblem="T"'), show);
    assert.ok(svg.includes(`data-tomhung-t-emblem="${show ? 'visible' : 'hidden'}"`));
    assert.ok(svg.includes(facing === 'side' ? 'M-48 -28C' : facing === 'back' ? 'M-85 4C' : 'M-81 -13C'));
  }
  const cases = [
    [React.createElement(TomHungPoseSheetSvg), 5],
    [React.createElement(TomHungModelSheetSvg), 3],
    [React.createElement(TomHungExpressionSheetSvg), 8],
    ...Object.keys(library.brandSignatures).map((variant) => [React.createElement(TomHungBrandSignatureStripSvg, {
      variant: variant as keyof typeof library.brandSignatures,
    }), 5]),
  ] as const;
  for (const [element, count] of cases) {
    const markup = renderToStaticMarkup(element as React.ReactElement);
    assert.equal(markup.match(/data-tomhung-rig=/g)?.length, count);
    assert.doesNotMatch(markup, /NaN|Infinity/);
  }
});

test('analytical arm IK clamps both annulus edges and preserves bones with seeded targets', () => {
  const shoulder = { x: 4, y: 6 };
  for (const [x, reachable, error] of [[4, false, 4], [8, true, 0], [68, true, 0], [100, false, 32]] as const) {
    const arm = solveTomHungArmIk(shoulder, { x, y: 6 }, 1);
    assert.equal(arm.reachable, reachable);
    near(arm.error, error);
  }
  const random = mulberry32(613);
  for (let i = 0; i < 550; i++) {
    const shoulder = { x: random() * 500 - 250, y: random() * 400 - 200 };
    const direction = random() * 2 * Math.PI;
    const radius = random() * 100;
    const target = { x: shoulder.x + radius * Math.cos(direction), y: shoulder.y + radius * Math.sin(direction) };
    const arm = solveTomHungArmIk(shoulder, target, i % 2 ? 1 : -1);
    near(norm(arm.shoulder, arm.elbow), 34);
    near(norm(arm.elbow, arm.hand), 30);
    near(arm.error, Math.max(4 - radius, radius - 64, 0));
    assert.equal(arm.reachable, radius >= 4 && radius <= 64);
  }
});

test('each Tier 1 motion and brand variant is deterministic with bounded spring motion', () => {
  assert.deepEqual(library.tier1, TomHungMotionSchema.options.slice(0, 17));
  const random = mulberry32(1019);
  const poses = new Set<string>();
  for (const motion of library.tier1) {
    const states = [{ ...defaultState, motion, crownBounce: .4, squash: .2 }];
    const signature = [];
    for (let i = 0; i < 25; i++) {
      const frame = i * 3;
      const input = { frame, fps, seed: Math.floor(random() * 0x100000000), states };
      const pose = evaluateTomHungPose(input);
      assert.deepEqual(evaluateTomHungPose(input), pose);
      assert.ok(Math.abs(pose.crown.rotation) <= 12 && pose.crown.lift >= -3 && pose.crown.lift <= 6);
      assert.ok(Math.abs(pose.squash) <= .24);
      for (const arm of Object.values(pose.arms)) {
        near(norm(arm.shoulder, arm.elbow), 34);
        near(norm(arm.elbow, arm.hand), 30);
      }
      const p = { x: random() * 120, y: -random() * 300 };
      near(norm(tomHungBodyPoint(pose, tomHungBodyPoint(pose, p), true), p), 0);
      signature.push(evaluateTomHungPose({ ...input, seed: 27 }));
    }
    poses.add(JSON.stringify(signature.map(({ arms, offset, fx, squash, opacity }) => [arms, offset, fx, squash, opacity])));
  }
  assert.equal(poses.size, library.tier1.length);
  for (const [variant, duration] of Object.entries(library.brandSignatures)) {
    assert.ok(duration >= .5 && duration <= 1.5);
    const input = { fps, states: [{ ...defaultState, motion: 'brand-signature' as const,
      brandSignatureVariant: variant as keyof typeof library.brandSignatures }] };
    const start = evaluateTomHungPose({ ...input, frame: 0 });
    const middle = evaluateTomHungPose({ ...input, frame: duration * fps / 2 });
    const end = evaluateTomHungPose({ ...input, frame: duration * fps });
    assert.notDeepEqual(start.offset, middle.offset);
    near(end.opacity, 1);
    if (variant === 'portal-reveal') near(middle.portal, 1);
    if (variant === 'crown-bounce') assert.notEqual(middle.crown.rotation, start.crown.rotation);
  }
});

test('motion blending eases from the prior key and world IK reports projected error honestly', () => {
  const states = [
    defaultState,
    { ...defaultState, frame: 20, motion: 'point-right' as const, motionBlendFrames: 10, gestureTargetPoint: { x: 112, y: 13 } },
  ];
  assert.deepEqual(evaluateTomHungPose({ frame: 20, fps, states }).handPoints,
    evaluateTomHungPose({ frame: 20, fps, states: states.slice(0, 1) }).handPoints);
  const project = (p: { x: number; y: number }) => ({ x: p.x * 2, y: p.y * 3 });
  const locked = evaluateTomHungPose({ frame: 30, fps, states, artToScreen: project });
  near(locked.gestureErrorPx, 0);
  assert.ok(locked.ikReachable);
  const farTarget = { x: 460, y: 510 };
  const clamped = evaluateTomHungPose({
    frame: 30, fps, artToScreen: project, resolveObject: (id) => id === 'faraway' ? farTarget : undefined,
    states: [defaultState, { ...states[1], gestureTargetObjectId: 'faraway' }],
  });
  assert.equal(clamped.ikReachable, false);
  assert.deepEqual(clamped.gestureTarget, farTarget);
  near(clamped.gestureErrorPx, norm(project(farTarget), project(clamped.handPoints.right)));
});

test('camera and parallax screen/world transforms round-trip with seeded pan, zoom and rotation', () => {
  const random = mulberry32(7195);
  for (const [width, height] of sizes) {
    for (let i = 0; i < 300; i++) {
      const camera = { x: width * random(), y: height * random(), zoom: .05 + 30 * random(), rotationDeg: 720 * random() - 360 };
      const world = { x: (random() - .4) * width, y: (random() - .4) * height };
      const depth = random() * 2;
      near(norm(screenToWorld(camera, worldToScreen(camera, world, depth, width, height), depth, width, height), world), 0);
    }
  }
});

test('all composition presets and moods resolve for portrait and landscape, while authored positions override defaults', () => {
  for (const [width, height] of sizes) {
    const slots = new Set<string>();
    for (const family of CompositionFamilySchema.options) {
      const layout = resolveComposition(family, width, height);
      slots.add(JSON.stringify([layout.host, layout.hero, layout.support, layout.title]));
      const safe = motionSafeArea(width, height);
      assert.ok(layout.title.x >= safe.left && layout.title.x <= safe.right);
      assert.ok(layout.title.y >= safe.top && layout.title.y <= safe.bottom);
      for (const mood of ColorMoodSchema.options) {
        const preview = tomHungPreviewShot(width, height, { ...defaultTomHungPreview, family, mood });
        const shot = shotOf(preview.motionScene);
        const evaluated = evaluateMotionScene(undefined, shot, 30, 30, fps, width, height);
        const host = evaluated.objectsMap.get('tomhung');
        const earth = evaluated.objectsMap.get('earth');
        assert.equal(evaluated.composition?.aspect, width > height ? '16:9' : '9:16');
        assert.equal(evaluated.colorMood, mood);
        assert.equal(evaluated.theme.primary, COLOR_MOOD_THEMES[mood].primary);
        assert.deepEqual(earth?.spec.position, layout.hero.position);
        assert.equal(earth?.spec.baseRadius, layout.hero.baseRadius);
        if (layout.showHost) assert.deepEqual(host?.position, layout.host.position);
        else assert.equal(host, undefined);
      }
    }
    assert.equal(slots.size, CompositionFamilySchema.options.length);
    const authored = shotOf(MotionSceneSpecSchema.parse({
      compositionFamily: 'fullscreen-science-viz', colorMood: 'danger', theme: { primary: '#FFFFFF' },
      objects: [{ id: 'host', kind: RIG }, { id: 'active-host', kind: RIG, tracks: { position: [{ frame: 0, x: 27, y: 90 }] } }],
    }));
    const state = evaluateMotionScene(undefined, authored, 0, 0, fps, width, height);
    assert.equal(state.objectsMap.get('host')?.opacity, 0);
    assert.deepEqual(state.objectsMap.get('active-host')?.position, { x: 27, y: 90 });
    assert.equal(state.theme.primary, '#FFFFFF');
  }
});

test('typography emits main text, subtext and combined text at fractional reveal/fade opacity', async () => {
  const { KineticText } = await visualModules();
  const shot = shotOf({ textCues: [{ id: 'title', text: 'Trái Đất', subtext: 'và Mặt Trăng', x: 500, y: 300, startFrame: 0, endFrame: 100 }] });
  const scene = evaluateMotionScene(undefined, shot, 0, 0, fps, 1080, 1920);
  const svg = (frame: number, includeSub = true) => svgMarkup(React.createElement(KineticText, {
    cue: { ...shot.motionScene!.textCues[0], subtext: includeSub ? 'và Mặt Trăng' : undefined },
    scene, frame, fps, id: 'type', color: '#FFFFFF', accent: '#58F9E5',
  }));
  const read = (frame: number) => Number(svg(frame).match(/data-motion-effective-opacity="([^"]+)"/)?.[1]);
  near(read(0), .09);
  near(read(52), 1);
  near(read(99), 1 / 4.5);
  assert.equal(svg(100), '<svg></svg>');
  assert.ok(svg(52).includes('data-motion-full-text="Trái Đất và Mặt Trăng"'));
  assert.ok(svg(52).includes('data-motion-main-text="Trái Đất"'));
  assert.ok(svg(52).includes('data-motion-subtext="và Mặt Trăng"'));
  assert.ok(svg(52, false).includes('data-motion-full-text="Trái Đất"'));
  assert.ok(svg(52, false).includes('data-motion-subtext=""'));
});

test('the normal stage renders attachments, a 1.70 m silhouette and opt-in inspection overlays', async () => {
  const { CosmicMotionStage } = await visualModules();
  const width = 1920;
  const height = 1080;
  const stage = (frame: number, config = defaultTomHungPreview, debugOverlay?: { safeZones: true; rig: true; focalTarget: true; collision: true }) =>
    svgMarkup(React.createElement(CosmicMotionStage, {
      shot: shotOf(tomHungPreviewShot(width, height, config).motionScene),
      localFrame: frame, fps, width, height, stylePack, visualRegistry: registry, debugOverlay,
    }));
  const debug = { safeZones: true, rig: true, focalTarget: true, collision: true } as const;
  const clean = stage(50);
  assert.match(clean, /data-human-height-m="1.7"/);
  assert.doesNotMatch(clean, /data-motion-debug/);
  for (const [key] of Object.entries(debug)) assert.ok(stage(50, defaultTomHungPreview, debug).includes(`data-motion-debug="${key}"`));
  for (const kind of Object.keys(TOMHUNG_PROP_KINDS) as (keyof typeof TOMHUNG_PROP_KINDS)[]) {
    const held = stage(45, { ...defaultTomHungPreview, motion: 'hold-object', attachment: kind, hand: 'both' });
    assert.ok(held.includes(`data-tomhung-attachment="${TOMHUNG_PROP_KINDS[kind]}"`));
    assert.match(held, /data-tomhung-attachment-hand="both"/);
  }
  const config = { ...defaultTomHungPreview, motion: 'release-object', attachment: 'scene-marble' } as const;
  const held = stage(15, config);
  assert.match(held, /data-tomhung-attachment="marble"/);
  assert.doesNotMatch(held, /data-motion-object="marble"/);
  const released = stage(75, config);
  assert.doesNotMatch(released, /data-tomhung-attachment="marble"/);
  assert.match(released, /data-motion-object="marble"/);
});
