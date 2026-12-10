import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import {
  CompositionFamilySchema, MotionObjectSpecSchema, type MotionObjectKind,
} from '../../contracts/motion.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledShotSchema, type CompiledShot, type CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { DEFAULT_PRODUCTION_VISIBILITY_POLICY } from '../../contracts/visibility.ts';
import { explanationKinds, explanationPreviewShot, explanationToolkitShotId } from '../../src/explorer/explanationSamples.ts';
import { applyAffine, worldToScreen } from '../../src/visual/motion-engine/camera.ts';
import { motionSafeArea, resolveComposition } from '../../src/visual/motion-engine/compositions.ts';
import { evaluateMotionScene } from '../../src/visual/motion-engine/scene-graph.ts';
import { getStylePack } from '../../src/visual/styles/index.ts';

const readJson = (relative: string) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const registry = VisualRegistrySchema.parse(readJson('../../assets/visual.registry.json'));
const stylePack = getStylePack('cosmic-motion-v1');
const fps = 30;
const svgMarkup = (element: React.ReactElement) => renderToStaticMarkup(React.createElement('svg', null, element));

const hooks = registerHooks({ load(url, context, nextLoad) {
  if (!url.startsWith(new URL('../../src/visual/', import.meta.url).href) || !url.endsWith('.tsx')) {
    return nextLoad(url, context);
  }
  return { format: 'module', shortCircuit: true, source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText };
} });
const { MotionArtwork } = await import('../../src/visual/motion-engine/artwork.tsx');
const { CosmicMotionStage } = await import('../../src/visual/motion-engine/CosmicMotionStage.tsx');
hooks.deregister();

const shotOf = (motionScene: unknown) => CompiledShotSchema.parse({
  id: 'explanation-test', index: 0, localDurationFrames: 96, globalStartFrame: 0, globalEndFrame: 96,
  transitionIn: { type: 'cut', overlapFrames: 0 }, background: 'deep-space', character: 'tomhung-cosmic-v1',
  motion: 'idle', expression: 'neutral', camera: 'static', seed: 77, captions: [], contactEvents: [], motionScene,
});

function artwork(kind: MotionObjectKind, metadata: Record<string, unknown> = {}, seconds = 1, emitProgress = 1) {
  const spec = MotionObjectSpecSchema.parse({ id: kind, kind, baseRadius: 100, metadata });
  return svgMarkup(React.createElement(MotionArtwork, { id: kind, kind, spec, seconds, seed: 77, emitProgress }));
}

function stage(shot: CompiledShot, localFrame: number, width = 1080, height = 1920, timeline?: CompiledTimeline) {
  return svgMarkup(React.createElement(CosmicMotionStage, {
    shot, localFrame, fps, width, height, stylePack, visualRegistry: registry, timeline,
  }));
}

const evidence = (kind: string) => `data-visual-evidence="${kind}"`;
const markerAngles = (markup: string) => Array.from(markup.matchAll(/data-surface-marker-angle="([^"]+)"/g), (match) => Number(match[1]));

test('ocean and vent render labelled layers and deterministic underwater activity', () => {
  const ocean = artwork('ocean-cutaway', { freezeProgress: 1 });
  assert.ok(ocean.includes(evidence('ocean-cutaway')));
  assert.match(ocean, /data-cutaway-layers="ice,liquid"/);
  assert.match(ocean, /font-size="23"[^>]*>Băng biển<.*>Nước lỏng</);
  assert.doesNotMatch(artwork('ocean-cutaway', { freezeProgress: 0 }), />Băng biển</);
  assert.notEqual(ocean, artwork('ocean-cutaway', { freezeProgress: 1 }, 2));

  const vent = artwork('hydrothermal-vent', { plumeIntensity: .75 });
  assert.ok(vent.includes(evidence('hydrothermal-vent')));
  assert.match(vent, /data-vent-organisms="1"/);
  assert.match(vent, /opacity="0.75"/);
  assert.doesNotMatch(artwork('hydrothermal-vent', { showOrganisms: false }), /data-vent-organisms/);
  assert.equal(vent, artwork('hydrothermal-vent', { plumeIntensity: .75 }));
  assert.notEqual(vent, artwork('hydrothermal-vent', { plumeIntensity: .75 }, 2));
});

test('velocity, wave, and ruler graphics render configured labels and show emission progress', () => {
  const tangent = artwork('tangent-arrow', { angleDeg: -27, lengthPx: 140, velocityLabel: '29,78 km/s' });
  assert.ok(tangent.includes(evidence('tangent-arrow')));
  assert.match(tangent, /rotate\(-27\).*M140 0h.*stroke-dasharray="8 8".*font-size="23"[^>]*>29,78 km\/s</);
  const wave = (progress: number) => artwork('gravity-wave-ring', { speedLabel: 'Tốc độ c' }, 1, progress);
  assert.ok(wave(.5).includes(evidence('gravity-wave-ring')));
  assert.match(wave(.5), /r="55"[^>]*stroke-width="4".*>Tốc độ c</);
  assert.match(wave(1), /r="110"[^>]*stroke-width="4"/);

  const distance = (progress: number) => artwork('distance-track', {
    lengthPx: 200, distanceLabel: '≈ 188 m', startLabel: 'Viên bi', endLabel: 'Mặt Trời',
  }, 1, progress);
  assert.ok(distance(0).includes(evidence('distance-track')));
  assert.match(distance(0), /data-ruler-visible="1".*cx="-100".*>≈ 188 m<.*>Viên bi<.*>Mặt Trời</);
  assert.match(distance(.5), /cx="0"/);
  assert.match(distance(1), /cx="100"/);
});

test('observer, standalone beacon, and both comparison orientations render authored metadata', () => {
  const observer = (fovDeg: number) => artwork('observer-viewpoint', { angleDeg: 18, fovDeg, viewLabel: 'Từ Trái Đất' });
  assert.ok(observer(40).includes(evidence('observer-viewpoint')));
  assert.match(observer(40), /rotate\(18\).*A150 150.*>Từ Trái Đất</);
  assert.notEqual(observer(20), observer(40));

  const marker = artwork('surface-marker', { angleOffsetDeg: -90, markerColor: '#AABB00', markerLabel: 'Mốc' });
  assert.ok(marker.includes(evidence('surface-marker')));
  assert.deepEqual(markerAngles(marker), [270]);
  assert.match(marker, /translate\([^ ]+ -100\).*fill="#AABB00".*>Mốc</);
  const panel = (orientation: string) => artwork('split-panel', { orientation, leftTitle: 'Giả thuyết A', rightTitle: 'Giả thuyết B' });
  assert.ok(panel('horizontal').includes(evidence('split-panel')));
  assert.match(panel('horizontal'), />Giả thuyết A<.*>Giả thuyết B<.*M0 -84V84/);
  assert.match(panel('vertical'), /M-124 0H124/);
});

test('legacy scientific artwork exposes evidence and an optional Moon beacon follows authored rotation', () => {
  for (const kind of ['earth', 'sun', 'moon', 'marble', 'photon-stream', 'gravity-grid', 'orbit-ring', 'scale-ruler',
    'human-silhouette'] as const) assert.ok(artwork(kind).includes(evidence(kind)), kind);
  assert.match(artwork('scale-ruler', { rulerLabel: '1,70 m' }), /data-ruler-visible="1".*font-size="23"/);
  assert.deepEqual(markerAngles(artwork('moon')), []);
  const shot = shotOf({ objects: [
    { id: 'moon', kind: 'moon', baseRadius: 120, position: { x: 360, y: 620 },
      metadata: { surfaceMarkerColor: '#FFD65E', surfaceMarkerAngleDeg: 12 },
      tracks: { rotationDeg: [{ frame: 0, value: 0 }, { frame: 40, value: 90 }] } },
    { id: 'child', kind: 'surface-marker', parentId: 'moon', baseRadius: 50, scale: 2, metadata: { angleOffsetDeg: 90 } },
    { id: 'offset-child', kind: 'surface-marker', parentId: 'moon', baseRadius: 50,
      tracks: { position: [{ frame: 0, x: 0, y: 0 }, { frame: 40, x: 120, y: 0 }] } },
    { id: 'fixed-moon', kind: 'moon', position: { x: 680, y: 500 },
      orbit: { center: { x: 680, y: 500 }, radiusX: 120 },
      metadata: { surfaceMarkerColor: '#FFD65E', surfaceMarkerAngleDeg: -20 } },
  ] });
  const first = stage(shot, 0);
  assert.deepEqual(markerAngles(first), [12, 90, 0, 340]);
  assert.match(first, /data-surface-marker-angle="0" transform="translate\(0 0\)"/);
  assert.match(first, /data-surface-marker-angle="90" transform="translate\([^ ]+ 120\)"/);
  assert.deepEqual(markerAngles(stage(shot, 40)), [102, 180, 90, 340]);
  assert.equal(stage(shot, 25), stage(shot, 25));
});

test('compact human badge fits inside the silhouette art and clears the baseline scale note on mobile', () => {
  const custom = artwork('human-silhouette', { humanLabelCompact: 'Người lớn', silhouetteLabel: 'Superseded' });
  assert.match(custom, /data-human-label="compact".*font-size="16"[^>]*>Người lớn</);
  assert.doesNotMatch(custom, /Superseded/);
  assert.match(artwork('human-silhouette', { silhouetteLabel: 'Nhãn riêng' }), />Nhãn riêng</);
  assert.match(artwork('human-silhouette'), />Người 1,70 m</);

  const timeline = readJson('../../projects/cosmic-earth-marble-host/timeline.json');
  const shot = CompiledShotSchema.parse(timeline.shots.find(({ id }: { id: string }) => id === 's03_human_height_reveal'));
  const { width, height } = timeline;
  const optedInTimeline = {
    ...timeline,
    visibilityPolicy: { ...DEFAULT_PRODUCTION_VISIBILITY_POLICY, showScaleDisclaimerWhenRequired: true },
  };
  for (const frame of [30, 60, 95, 120]) {
    const defaultMarkup = stage(shot, frame, width, height);
    assert.equal(defaultMarkup.match(/data-motion-text="em-scale-3"/), null);
    const markup = stage(shot, frame, width, height, optedInTimeline);
    const badge = markup.match(/data-human-label="compact"><rect x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/);
    const note = markup.match(/data-motion-text="em-scale-3".*?<text x="[^"]+" y="([^"]+)".*?font-size="([^"]+)"/);
    assert.ok(badge && note);
    const [, x, y, w, h] = badge.map(Number);
    assert.ok(x >= -100 && x + w <= 100 && y >= -100 && y + h <= 100);
    const evaluated = evaluateMotionScene(undefined, shot, frame, shot.globalStartFrame + frame, fps, width, height);
    const human = evaluated.objectsMap.get('human-ref')!;
    const point = (x: number, y: number) => worldToScreen(evaluated.camera,
      applyAffine(human.matrix, { x: x * human.spec.baseRadius / 100, y: y * human.spec.baseRadius / 100 }),
      human.depth, width, height);
    const topLeft = point(x, y);
    const bottomRight = point(x + w, y + h);
    for (const [outputWidth, outputHeight] of [[720, 1280], [540, 960]]) {
      const safe = motionSafeArea(outputWidth, outputHeight);
      assert.ok(topLeft.x * outputWidth / width > safe.left);
      assert.ok(bottomRight.x * outputWidth / width < safe.right);
      assert.ok((Number(note[1]) - Number(note[2]) * 1.35 - bottomRight.y) * outputHeight / height > 16);
    }
  }
});

test('all 12 layouts resolve distinctly in each aspect and registered explanation primitives render with TomHưng', () => {
  assert.equal(CompositionFamilySchema.options.length, 12);
  assert.equal(explanationKinds.length, 19);
  for (const [width, height] of [[1080, 1920], [1920, 1080]]) {
    const safe = motionSafeArea(width, height);
    const distinct = new Set();
    for (const family of CompositionFamilySchema.options) {
      const { aspect, title, host, hero, support } = resolveComposition(family, width, height);
      assert.equal(aspect, width > height ? '16:9' : '9:16');
      assert.ok(title.x >= safe.left && title.x <= safe.right && title.y >= safe.top && title.y <= safe.bottom, family);
      for (const { position, baseRadius } of [host, hero, support]) {
        assert.ok(baseRadius > 0 && position.x >= 0 && position.x <= width && position.y >= 0 && position.y <= height, family);
      }
      distinct.add(JSON.stringify([title, host, hero, support]));
    }
    assert.equal(distinct.size, 12);
    for (const kind of explanationKinds) {
      const preview = explanationPreviewShot(width, height, kind);
      const shot = shotOf(preview.motionScene);
      assert.equal(preview.id, explanationToolkitShotId);
      const markup = stage(shot, 60, width, height);
      assert.ok(markup.includes(evidence(kind)), kind);
      assert.match(markup, /data-tomhung-rig="tomhung-cosmic-v1"/);
      assert.doesNotMatch(markup, /NaN|Infinity/);
    }
  }
  for (const kind of explanationKinds) {
    const matches = registry.props.filter(({ id }) => id === kind);
    assert.equal(matches.length, 1);
    const [asset] = matches;
    assert.equal(asset.kind, kind);
    assert.equal(asset.license, 'ORIGINAL-INTERNAL');
    assert.equal(asset.version, '1.0.0');
    assert.match(asset.source, /^animation-studio-original:phase(10d|12c)$/);
    assert.deepEqual(asset.compatibleRigs, ['cosmic-motion-v1']);
    const preview = new URL(asset.preview, 'https://explorer.invalid/');
    assert.equal(preview.searchParams.get('shot'), explanationToolkitShotId);
    assert.equal(preview.searchParams.get('asset'), kind);
  }
});
