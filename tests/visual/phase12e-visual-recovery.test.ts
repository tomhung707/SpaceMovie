import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { MotionObjectSpecSchema, type MotionObjectSpec } from '../../contracts/motion.schema.ts';
import { CompiledShotSchema, type CompiledShot } from '../../contracts/timeline.schema.ts';
import { applyAffine, type Affine } from '../../src/visual/motion-engine/camera.ts';
import { motionSafeArea } from '../../src/visual/motion-engine/compositions.ts';
import { getStylePack } from '../../src/visual/styles/index.ts';

const visualRoot = new URL('../../src/visual/', import.meta.url).href;
const hooks = registerHooks({ load(url, context, nextLoad) {
  if (!url.startsWith(visualRoot) || !url.endsWith('.tsx')) return nextLoad(url, context);
  return { format: 'module', shortCircuit: true, source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText };
} });
const { MotionArtwork } = await import('../../src/visual/motion-engine/artwork.tsx');
const { CosmicMotionStage } = await import('../../src/visual/motion-engine/CosmicMotionStage.tsx');
hooks.deregister();

const width = 1080;
const height = 1920;
const fps = 30;
const stylePack = getStylePack('cosmic-motion-v1');
const seed = 12;
const svg = (element: ReactElement) => renderToStaticMarkup(createElement('svg', null, element));

function artwork(kind: MotionObjectSpec['kind'], input: Partial<MotionObjectSpec> = {},
  props: Partial<Parameters<typeof MotionArtwork>[0]> = {}) {
  const spec = MotionObjectSpecSchema.parse({ id: kind, kind, baseRadius: 100, ...input });
  return draw(spec, props);
}

function draw(spec: MotionObjectSpec, props: Partial<Parameters<typeof MotionArtwork>[0]> = {}) {
  return svg(createElement(MotionArtwork, { id: spec.id, kind: spec.kind, spec, seed, seconds: 2, ...props }));
}

function shot(motionScene: unknown, overrides: Partial<CompiledShot> = {}) {
  return CompiledShotSchema.parse({
    id: 'phase12e', index: 0, localDurationFrames: 96, globalStartFrame: 0, globalEndFrame: 96,
    transitionIn: { type: 'cut', overlapFrames: 0 }, background: 'deep-space', character: 'tomhung-cosmic-v1',
    motion: 'idle', expression: 'neutral', camera: 'static', seed, captions: [], contactEvents: [], motionScene, ...overrides,
  });
}

function stage(spec: CompiledShot, localFrame = 30, prevShot?: CompiledShot) {
  return svg(createElement(CosmicMotionStage, { shot: spec, prevShot, localFrame, fps, width, height, stylePack }));
}

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≈ ${expected}`);
}

function attr(tag: string, name: string) {
  const value = tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  assert.notEqual(value, undefined, `Missing ${name} in ${tag}`);
  return value!;
}

const barTags = (markup: string): string[] => markup.match(/<rect data-diagram-bar=""[^>]*>/g) ?? [];
const densityBars = [
  { label: 'Sao Thổ', value: .687, display: '0,687', color: '#FACA70' },
  { label: 'Nước', value: 1, display: '1,00' },
  { label: 'Trái Đất', value: 5.51, display: '5,51' },
];

test('semantic bars override a line graph and use one zero baseline and proportional heights', () => {
  const markup = artwork('diagram-graph', { metadata: { diagramKind: 'line-graph', bars: densityBars, chartUnit: 'g/cm³' } });
  assert.match(markup, /data-diagram-kind="bar-chart"/);
  assert.doesNotMatch(markup, /<polyline|<path/);
  assert.match(markup, />g\/cm³</);
  const bars = barTags(markup);
  assert.equal(bars.length, densityBars.length);
  assert.equal(attr(bars[0], 'fill'), '#FACA70');
  assert.equal(new Set(bars.map((bar) => attr(bar, 'fill'))).size, 3);
  const chartHeight = Number(attr(bars[2], 'height'));
  assert.ok(chartHeight > 0);
  const baseline = Number(markup.match(/<line[^>]* y1="([^"]+)"/)?.[1]);
  const labels = [...markup.matchAll(/(<text [^>]+>)([^<]+)<\/text>/g)];
  densityBars.forEach(({ value, display, label }, i) => {
    const bar = bars[i];
    const top = Number(attr(bar, 'y'));
    const barHeight = Number(attr(bar, 'height'));
    near(top + barHeight, baseline);
    near(barHeight / chartHeight, value / 5.51);
    const valueTag = labels.find(([, , text]) => text === display)?.[1];
    const categoryTag = labels.find(([, , text]) => text === label)?.[1];
    assert.ok(valueTag && categoryTag);
    assert.ok(Number(attr(valueTag, 'font-size')) >= 14);
    assert.ok(Number(attr(valueTag, 'y')) < top);
    assert.ok(Number(attr(categoryTag, 'y')) > baseline);
    assert.equal(attr(categoryTag, 'text-anchor'), 'middle');
    near(Number(attr(categoryTag, 'x')), Number(attr(bar, 'x')) + Number(attr(bar, 'width')) / 2);
  });
});

test('metric-bar-grow changes geometry across frames while keeping the target value labels', () => {
  const fixture = shot({ objects: [{
    id: 'density', kind: 'diagram-graph', position: { x: 540, y: 960 },
    metadata: {
      bars: densityBars.map(({ value, ...bar }) => value === 1 ? { label: bar.label, value } : { ...bar, value }),
      drawOnDurationFrames: 40,
    },
    motionLayers: [{ presetId: 'metric-bar-grow' }],
  }] });
  for (const [frame, progress] of [[0, 0], [10, 1 - .75 ** 3], [20, 1 - .5 ** 3], [40, 1]]) {
    const markup = stage(fixture, frame);
    assert.equal(markup, stage(fixture, frame));
    assert.match(markup, />0,687<.*>1<.*>5,51</);
    const bars = barTags(markup);
    assert.equal(bars.length, 3);
    bars.forEach((bar, i) => near(Number(attr(bar, 'height')), densityBars[i].value / 5.51 * 120 * progress));
  }
});

test('invalid semantic charts render only a finite baseline even when line-graph data exists', () => {
  const spec = MotionObjectSpecSchema.parse({ id: 'invalid', kind: 'diagram-graph' });
  const badValues = [NaN, Infinity, -Infinity, 0, -1];
  const cases: MotionObjectSpec['metadata'][] = [
    { diagramKind: 'bar-chart' },
    { diagramKind: 'bar-chart', diagramValues: [] },
    { diagramKind: 'bar-chart', diagramValues: [0, 0] },
    { diagramKind: 'bar-chart', diagramValues: [Infinity, 1] },
    { bars: [], diagramValues: [1, 2, 3] },
    ...badValues.map((value) => ({
      diagramKind: 'line-graph' as const,
      diagramValues: [1, 3, 2],
      bars: [{ label: 'Invalid', value }, { label: 'Other', value: value === 0 ? 0 : 2 }],
    })),
  ];
  for (const metadata of cases) {
    // Feed the renderer directly because the schema rejects empty and non-finite semantic bars.
    const markup = draw({ ...spec, metadata });
    assert.match(markup, /data-diagram-kind="bar-chart".*<line[^>]+y1="63" y2="63"/);
    assert.doesNotMatch(markup, /<rect|<path|<polyline|NaN|Infinity/);
  }
  const mixed = artwork('diagram-graph', { metadata: { bars: [{ label: 'Zero', value: 0 }, { label: 'One', value: 1 }] } });
  assert.deepEqual(barTags(mixed).map((bar) => Number(attr(bar, 'height'))), [0, 120]);
  assert.match(artwork('diagram-graph'), /data-diagram-kind="line-graph".*<path/);
  assert.equal((artwork('diagram-graph', { metadata: { diagramKind: 'bar-chart', diagramValues: [-1, 3] } })
    .match(/<rect /g) ?? []).length, 2);
});

test('the water tank renders an authored or variant-default conceptual caption at the rim', () => {
  assert.doesNotMatch(artwork('water-tank'), /data-tank-caption/);
  assert.match(artwork('water-tank', { variant: 'conceptual' }), /data-tank-caption="conceptual".*>Minh họa khái niệm</);
  const markup = artwork('water-tank', { metadata: { conceptualLabel: 'Thí nghiệm tưởng tượng' } });
  assert.match(markup, /data-tank-caption="conceptual"><rect .*?y="-108".*>Thí nghiệm tưởng tượng</);
  assert.doesNotMatch(markup, /không theo tỉ lệ/);
});

test('the Moon draws opposite markers, an authored axis and distinct self-rotation directions', () => {
  const metadata = { showNearFarMarkers: true, showSelfRotationArc: true, referenceAxisDeg: -33 } as const;
  const ccw = artwork('moon', { metadata: { ...metadata, selfRotationDirection: 'ccw' } }, { target: { x: 0, y: -200 } });
  assert.match(ccw, /data-moon-side="near".*rotate\(-90\).*#FFD65E.*data-surface-marker-angle="270".*>Mặt gần</);
  assert.match(ccw, /data-moon-side="far".*data-surface-marker-angle="90".*#8BBFD7.*>Mặt xa</);
  assert.match(ccw, /data-moon-reference-axis="-33" transform="rotate\(-33\)"/);
  assert.match(ccw, /data-moon-self-rotation="ccw".*M84 -84A119 119 0 0 0 -84 -84.*marker-end="url\(#moon-self-rotation-tip\)"/);
  const cw = artwork('moon', { metadata: { ...metadata, selfRotationDirection: 'cw', nearSideLabel: 'Hướng vào', farSideLabel: 'Hướng ra' } });
  assert.match(cw, />Hướng vào<.*>Hướng ra</);
  assert.match(cw, /data-moon-self-rotation="cw".*M-84 -84A119 119 0 0 1 84 -84/);
  const fixed = artwork('moon', { metadata: { showSelfRotationArc: true, selfRotationDirection: 'none' } });
  assert.match(fixed, /data-moon-self-rotation="none".*data-moon-axis-badge=""/);
  assert.doesNotMatch(fixed, /marker-end=|data-moon-side/);
  assert.match(artwork('moon', { metadata: { referenceAxisDeg: 15 } }), /data-moon-reference-axis="15"/);
  assert.doesNotMatch(artwork('moon'), /data-moon-orbit-overlay/);
  assert.doesNotMatch(artwork('asteroid', { metadata }), /data-moon-orbit-overlay/);
});

test('Moon markers face a named or fixed orbital center as the body travels', () => {
  const moon = {
    id: 'moon', kind: 'moon', rotationDeg: 35, position: { x: 500, y: 800 },
    metadata: { showNearFarMarkers: true },
  };
  const center = { x: 500, y: 800 };
  const markerAngles = (markup: string) =>
    [...markup.matchAll(/data-surface-marker-angle="([^"]+)"/g)].map((match) => Number(match[1]));
  for (const orbitCenter of [{ centerObjectId: 'primary' }, { center }]) {
    const fixture = shot({ objects: [
      { id: 'primary', kind: 'earth', position: center },
      { ...moon, orbit: { ...orbitCenter, radiusX: 200, angularSpeedDegPerSec: 90 } },
    ] });
    assert.deepEqual(markerAngles(stage(fixture, 0)), [180, 0]);
    assert.deepEqual(markerAngles(stage(fixture, 30)), [270, 90]);
  }
});

test('the horizon sphere renders original glass artwork and its ring arrow can reverse', () => {
  const horizon = (orbitalDirection: 'ccw' | 'cw') => artwork('orbit-ring', {
    variant: 'horizon-sphere', metadata: { orbitalDirection },
  });
  const markup = horizon('ccw');
  assert.match(markup, /data-orbit-variant="horizon-sphere".*<radialGradient id="orbit-ring-horizon-glass"/);
  assert.match(markup, /r="96.5" stroke="#62DEF1".*<ellipse.*<ellipse.*M-16 0H16M0 -16V16.*<circle r="3.4"/);
  assert.match(markup, /data-orbital-direction="ccw" transform="translate\(0 -46\) rotate\(180\)"/);
  assert.match(horizon('cw'), /data-orbital-direction="cw" transform="translate\(0 -46\) rotate\(0\)"/);
  assert.match(artwork('orbit-ring', { metadata: { orbitalDirection: 'cw' } }), /stroke-dasharray="15 9 2 9".*data-orbital-direction="cw"/);
  assert.doesNotMatch(artwork('orbit-ring'), /horizon-glass|data-orbital-direction/);
  assert.equal(markup, horizon('ccw'));
});

test('ray beams and animated pulses remain straight along a rotated target vector', () => {
  const target = { x: 120, y: 160 };
  const ray = (seconds: number, emitProgress = 1) =>
    artwork('photon-stream', { metadata: { beamStyle: 'ray' } }, { target, seconds, emitProgress });
  const markup = ray(.25);
  assert.match(markup, /data-beam-style="ray" transform="rotate\(53\.13010235415/);
  assert.match(markup, /<linearGradient id="photon-stream-ray-core" gradientUnits="userSpaceOnUse"[^>]*x2="200" y2="0"/);
  assert.deepEqual([...markup.matchAll(/<path d="([^"]+)"/g)].map((match) => match[1]), ['M0 0H200', 'M0 0H200', 'M0 0H200']);
  const pulsePositions = (frame: string) => [...frame.matchAll(/data-ray-pulse="" transform="translate\(([^ ]+) 0\)"/g)]
    .map((match) => Number(match[1]));
  const positions = pulsePositions(markup);
  assert.equal(positions.length, 8);
  assert.ok(positions.every((x) => x >= 0 && x < 200));
  near(pulsePositions(ray(.5))[0] - positions[0], 200 * .46 * .25);
  assert.match(ray(.25, 0), /data-ray-pulse=""[^>]*opacity="0"/);
  assert.equal(markup, ray(.25));
  const wave = artwork('photon-stream', {}, { target });
  assert.match(wave, /id="photon-stream-wave"/);
  assert.equal(wave, artwork('photon-stream', { metadata: { beamStyle: 'wave' } }, { target }));
});

function projectedObject(markup: string, id: string) {
  const match = markup.match(new RegExp(`data-motion-object="${id}"[^>]*transform="matrix\\(([^)]+)\\)"[^>]*><g transform="matrix\\(([^)]+)\\)"`));
  assert.ok(match, id);
  const [camera, local] = match.slice(1).map((matrix) => matrix.split(' ').map(Number) as unknown as Affine);
  return { center: applyAffine(camera, applyAffine(local, { x: 0, y: 0 })), camera, local };
}

test('the clock stays within the authored screen inset through camera pan, rotation, and zoom', () => {
  const cameraTrack = [
    { frame: 0, x: 150, y: 1000, zoom: 2, rotationDeg: -5 },
    { frame: 30, x: 1320, y: -500, zoom: 2.2, rotationDeg: 5 },
  ];
  const clock = { id: 'clock', kind: 'clock-dial', position: { x: 900, y: 80 }, pivot: { x: 6, y: -10 }, baseRadius: 48 };
  const fixture = (safeViewportMarginPx?: number) => shot({ cameraTrack, objects: [{ ...clock, safeViewportMarginPx }] });
  const margin = 120;
  const safeTop = motionSafeArea(width, height).top;
  for (const [frame, x, y] of [[0, width - margin, safeTop], [30, margin, height - margin]]) {
    const unclamped = projectedObject(stage(fixture(), frame), 'clock');
    const clamped = projectedObject(stage(fixture(margin), frame), 'clock');
    assert.notDeepEqual(clamped.center, unclamped.center);
    near(clamped.center.x, x);
    near(clamped.center.y, y);
    assert.deepEqual(clamped.camera.slice(0, 4), unclamped.camera.slice(0, 4));
    assert.deepEqual(clamped.local, unclamped.local);
    const radius = Math.hypot(clamped.camera[0], clamped.camera[1]) * (94 + 1.75) * clock.baseRadius / 100;
    assert.ok(x - radius > 0 && x + radius < width && y - radius > 0 && y + radius < height);
  }
  const host = { id: 'host', kind: 'tomhung-cosmic-v1', position: { x: 900, y: 80 } };
  assert.equal(stage(shot({ cameraTrack, objects: [host] })), stage(shot({ cameraTrack, objects: [{ ...host, safeViewportMarginPx: margin }] })));
});

const title = { id: 'title', text: 'Ánh sáng', startFrame: 0, endFrame: 96, x: 540, y: 350 };

test('the atmosphere dims nebulae independently and shades the edges below typography', () => {
  const fixture = (theme: object) => shot({
    theme, layers: [{ id: 'nebula', opacity: .8 }], objects: [{ id: 'dial', kind: 'clock-dial' }],
    textCues: [title],
  });
  const base = stage(fixture({}));
  assert.equal(base, stage(fixture({ nebulaOpacity: 1 })));
  assert.doesNotMatch(base, /data-atmosphere-edge-shade/);
  const markup = stage(fixture({ edgeShadeOpacity: .85, nebulaOpacity: .25 }));
  const shades = [...markup.matchAll(/<stop offset="([^"]+)" stop-color="#050A13" stop-opacity="([^"]+)"[^>]*>/g)]
    .map((match) => match.slice(1).map(Number));
  assert.deepEqual(shades, [[0, .85], [.12, .85], [.31, 0], [.62, 0], [.86, .85], [1, .85]]);
  assert.match(markup, /<g transform="matrix\([^)]+\)" opacity="0.2"><g transform="translate[^>]+><ellipse/);
  assert.match(markup, /data-motion-object="dial".*data-atmosphere-edge-shade="".*data-motion-text="title"/);
  assert.match(stage(fixture({ nebulaOpacity: 0 })), /<g transform="matrix\([^)]+\)" opacity="0"><g transform="translate[^>]+><ellipse/);
});

test('a blended transition puts a single interpolated vignette below both typography layers', () => {
  const outgoing = shot({ theme: { edgeShadeOpacity: .8 }, textCues: [title] });
  const incoming = shot({
    theme: { edgeShadeOpacity: .2 }, textCues: [{ ...title, id: 'incoming-title' }],
    transition: { type: 'match-cut', overlapFrames: 19 },
  }, { id: 'incoming', index: 1, globalStartFrame: 77, globalEndFrame: 173 });
  const markup = stage(incoming, 9, outgoing);
  assert.match(markup, /data-motion-transition="match-cut"/);
  assert.equal((markup.match(/data-atmosphere-edge-shade/g) ?? []).length, 1);
  assert.match(markup, /data-atmosphere-edge-shade.*stop-color="#050A13" stop-opacity="0\.5".*data-motion-text="title".*data-motion-text="incoming-title"/);
});

test('rolling digits have a tight per-row clip covering the reel width and clearing adjacent rows', () => {
  const fixture = shot({ textCues: [{
    ...title, id: 'rolling', layoutPreset: 'rolling-counter', eyebrow: 'KHOẢNG CÁCH', unitText: 'km',
    x: 540, y: 590, align: 'middle', fontSize: 100, metric: { from: 100, to: 950, format: 'integer' },
  }] });
  const markup = stage(fixture, 12);
  const reel = markup.match(/<g font-size="([^"]+)"[^>]*><g aria-label="(\d+)" text-anchor="middle" clip-path="url\(#([^"]+)\)"><defs><clipPath id="([^"]+)">(<rect[^>]+>)/);
  const mainRow = markup.match(/translate\(([^ ]+) ([^ ]+)\) scale\(1\) translate\([^)]*\)" data-text-part="main"/);
  assert.ok(reel && mainRow);
  const [, size, value, clipReference, clipId, clip] = reel;
  assert.equal(clipReference, clipId);
  const [, centerX, baseline] = mainRow.map(Number);
  const reelWidth = value.length * .66 * Number(size);
  near(Number(attr(clip, 'x')), centerX - reelWidth / 2 - 8);
  near(Number(attr(clip, 'y')), baseline - Number(size) * .96);
  near(Number(attr(clip, 'width')), reelWidth + 16);
  near(Number(attr(clip, 'height')), Number(size) * 1.24);
  const outgoingDigit = markup.match(/-digits"><rect[^>]*>(?:<\/rect>)?<\/clipPath><\/defs>.*?<text x="[^"]+" y="([^"]+)" opacity="0\.\d+">\d<\/text>/);
  assert.ok(outgoingDigit && Number(outgoingDigit[1]) < baseline);
  assert.match(markup, /data-text-part="eyebrow".*>KHOẢNG CÁCH<.*data-text-part="main".*data-text-part="unit".*>km</);
  assert.equal(markup, stage(fixture, 12));
});
