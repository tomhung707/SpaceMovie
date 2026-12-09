import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { BriefSchema, CosmicSceneSpecSchema, type CosmicSceneSpec } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import type { CompiledShot } from '../../contracts/timeline.schema.ts';
import { compileVisualPreview } from '../../src/visual/hd2d/preview.ts';
import { getStylePack } from '../../src/visual/styles/index.ts';

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const visualRegistry = VisualRegistrySchema.parse(json('../../assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(json('../../assets/audio.registry.json'));
const stylePack = getStylePack('cosmic-explainer-v1');
const formats = [[1080, 1920], [1920, 1080]] as const;
const projects = ['cosmic-pilot-sun-vanish', 'cosmic-ep02-black-hole', 'cosmic-ep03-saturn-rings', 'cosmic-ep04-venus-heat'];

async function loadStages() {
  const visualSource = new URL('../../src/visual/', import.meta.url).href;
  const hooks = registerHooks({ load(url, context, nextLoad) {
    if (!url.startsWith(visualSource) || !url.endsWith('.tsx')) return nextLoad(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React },
    });
    return { format: 'module', shortCircuit: true, source: outputText };
  } });
  try {
    const { CosmicExplainerStage } = await import('../../src/visual/cosmic/CosmicExplainerStage.tsx');
    return CosmicExplainerStage;
  } finally {
    hooks.deregister();
  }
}

const Stage = await loadStages();

function preview(project: string, [width, height]: typeof formats[number]) {
  const brief = BriefSchema.parse(json('../../projects/' + project + '/brief.json'));
  return compileVisualPreview(BriefSchema.parse({
    ...brief, width, height, timingSource: 'synthetic',
    shots: brief.shots.map((shot) => ({ ...shot, durationFrames: 121, caption: [] })),
  }), visualRegistry, audioRegistry);
}

const sample = preview('cosmic-ep02-black-hole', formats[0]).shots[0];

function render(shot: CompiledShot, [width, height]: typeof formats[number], localFrame: number) {
  return renderToStaticMarkup(createElement('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${width} ${height}` },
    createElement(Stage, { shot, localFrame, fps: 30, width, height, stylePack }),
  ));
}

function fixture(scene: Omit<CosmicSceneSpec, 'showGuideProbe'>) {
  return { ...sample, camera: 'static' as const, motion: 'idle',
    cosmicScene: CosmicSceneSpecSchema.parse({ showGuideProbe: false, ...scene }) };
}

function clean(markup: string) {
  assert.doesNotMatch(markup, /NaN|Infinity|undefined/);
}

function labels(markup: string) {
  return Array.from(markup.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g), ([, text]) => text)
    .join(' ').replaceAll('&amp;', '&');
}

function attributes(tag: string) {
  return Object.fromEntries(Array.from(tag.matchAll(/([\w-]+)="([^"]*)"/g), ([, name, value]) => [name, value]));
}

function elements(markup: string, selector: RegExp) {
  return Array.from(markup.matchAll(/<\w+\b[^>]*>/g), ([tag]) => tag).filter((tag) => selector.test(tag))
    .map(attributes);
}

function checkLabels(markup: string, [width, height]: typeof formats[number]) {
  const groups = Array.from(markup.matchAll(/<g data-diagram-label="">(.*?)<\/g>/g), ([, group]) => group);
  assert.ok(groups.length > 0);
  const [boxWidth, boxHeight] = width < height ? [800, 800] : [960, 550];
  for (const { x, y, 'font-size': size } of groups.flatMap((group) => elements(group, /^<text /))) {
    assert.ok(Number(size) >= 24);
    assert.ok(Number(x) > 23 && Number(x) < boxWidth - 23);
    assert.ok(Number(y) > 23 && Number(y) < boxHeight - 23);
  }
}

function length(points: string) {
  const [[x1, y1], [x2, y2]] = points.split(' ').map((point) => point.split(',').map(Number));
  return Math.hypot(x2 - x1, y2 - y1);
}

for (const format of formats) {
  const portrait = format[0] < format[1];
  const orientation = portrait ? 'portrait' : 'landscape';

  test(`boundary crossing distinguishes all three modes in ${orientation}`, () => {
    for (const [boundaryMode, expected] of [
      ['one-way-horizon', 'blocked'], ['radiation-trap', 'returned'], ['radiation-escape', 'escape'],
    ] as const) {
      const shot = fixture({ template: 'boundary-crossing', visualParams: {
        boundaryMode, boundaryLabel: 'Boundary itself', inboundLabel: 'Energy enters', outboundLabel: 'Outgoing energy',
      } });
      const first = render(shot, format, 0);
      const later = render(shot, format, 42);
      assert.match(later, /data-semantic-diagram="boundary-crossing"/);
      assert.match(later, new RegExp(`data-boundary-mode="${boundaryMode}"`));
      assert.match(later, /data-diagram-arrow="inbound"/);
      assert.deepEqual(elements(later, /data-diagram-arrow=/).map((arrow) => arrow['data-diagram-arrow']), ['inbound', expected]);
      for (const text of ['Boundary itself', 'Energy enters', 'Outgoing energy']) assert.ok(labels(later).includes(text));
      assert.notDeepEqual(elements(first, /<circle.* r="6"/), elements(later, /<circle.* r="6"/));
      assert.equal(render(shot, format, 0), first);
      checkLabels(later, format);
      clean(later);
    }
  });

  test(`dual clocks use brief rates and fade the slow face in ${orientation}`, () => {
    const shot = fixture({ template: 'dual-clock', visualParams: {
      leftClockLabel: 'Local clock', leftClockRate: 1, leftClockNote: 'Regular pace',
      rightClockLabel: 'Distant view', rightClockRate: 0.22, rightClockNote: 'Fades gradually',
    } });
    const first = render(shot, format, 0);
    const later = render(shot, format, 30);
    const hands = elements(later, /data-clock-hand=/);
    assert.equal(hands.length, 2);
    for (const [index, rate] of [1, 0.22].entries()) {
      const [dx, dy] = hands[index].d.slice(5).split(' ').map(Number);
      const radius = (portrait ? 119 : 106) * 0.73;
      assert.ok(Math.abs(dx - radius * Math.sin(0.25 * rate * 2 * Math.PI)) < 1e-8);
      assert.ok(Math.abs(dy + radius * Math.cos(0.25 * rate * 2 * Math.PI)) < 1e-8);
    }
    const clocks = elements(later, /data-clock=/);
    assert.equal(Number(clocks[0].opacity), 1);
    assert.ok(Number(clocks[1].opacity) < 1 && Number(clocks[1].opacity) > 0.65);
    for (const text of ['Local clock', 'Distant view', 'Regular pace', 'Fades gradually']) assert.ok(labels(later).includes(text));
    assert.notDeepEqual(elements(first, /data-clock-hand=/), hands);
    assert.equal(render(shot, format, 30), later);
    checkLabels(later, format);
    clean(later);
  });

  test(`tidal vectors, radial stretch, and seeded fragments in ${orientation}`, () => {
    const visualParams = { stretchFactor: 2.3, nearForceLabel: 'Stronger inward pull', farForceLabel: 'Weaker inward pull' };
    const shot = fixture({ template: 'tidal-deformation', visualParams });
    const first = render(shot, format, 0);
    const last = render(shot, format, 120);
    const [near, far] = elements(last, /^<polyline /);
    assert.ok(length(near.points) > length(far.points));
    for (const arrow of [near, far]) {
      const [from, to] = arrow.points.split(' ').map((point) => Number(point.split(',')[0]));
      assert.ok(to < from);
    }
    assert.match(first, /data-tidal-object=""[^>]*scale\(1 1\)/);
    assert.match(last, /data-tidal-object=""[^>]*scale\(2\.3 1\)/);
    assert.doesNotMatch(last, /data-tidal-fragments=|>×[\d.]/);
    for (const label of [visualParams.nearForceLabel, visualParams.farForceLabel]) assert.ok(labels(last).includes(label));

    const breakup = fixture({ template: 'tidal-deformation', visualParams: { ...visualParams, shatterIntoFragments: true } });
    const fragments = (frame: number, seed = breakup.seed) => {
      const markup = render({ ...breakup, seed }, format, frame);
      clean(markup);
      return /<g data-tidal-fragments=""[^>]*>.*?<\/g>/.exec(markup)?.[0];
    };
    const mid = fragments(61);
    assert.ok(mid);
    assert.notEqual(mid, fragments(120));
    assert.notEqual(mid, fragments(61, breakup.seed + 1));
    assert.equal(mid, fragments(61));
    checkLabels(last, format);
    clean(last);
  });

  test(`seeded ring grains stay in the band and clear the shepherd gap in ${orientation}`, () => {
    const shot = fixture({ template: 'particle-field', visualParams: {
      particleCount: 67, bandInnerPct: 32, bandOuterPct: 72,
      gapLabel: 'Shepherd moon', plumeMoonLabel: 'Outer moon', plumeTargetLabel: 'Ice feeding the outer ring',
    } });
    const getGrains = (frame: number, seed = shot.seed) => elements(render({ ...shot, seed }, format, frame), /data-orbit-grain=/);
    const first = getGrains(0);
    const later = getGrains(42);
    assert.equal(later.length, 67);
    assert.notDeepEqual(later, first);
    assert.notDeepEqual(later, getGrains(42, shot.seed + 1));
    assert.deepEqual(getGrains(42), later);
    const extent = portrait ? 310 : 370;
    const x = portrait ? 400 : 480;
    const y = portrait ? 368 : 248;
    for (const { cx, cy } of [...first, ...later]) {
      const radius = Math.hypot(Number(cx) - x, (Number(cy) - y) / 0.45);
      assert.ok(radius >= extent * 0.32 && radius <= extent * 0.72);
      assert.ok(Math.abs(radius - extent * 0.52) >= 10);
    }
    const markup = render(shot, format, 42);
    assert.match(markup, /data-shepherd-gap=""/);
    assert.match(markup, /data-outer-plume=""/);
    assert.match(markup, /data-diagram-arrow="plume"/);
    for (const text of ['Shepherd moon', 'Outer moon', 'Ice feeding the outer ring']) assert.ok(labels(markup).includes(text));
    checkLabels(markup, format);
    clean(markup);
  });

  test(`scale badges are opt-in by factor and black-hole rings follow size in ${orientation}`, () => {
    const bodies = [
      { id: 'large', label: 'Large', kind: 'black-hole', color: '#4CC9F0', radiusPct: 28, zoneNote: 'Inside the horizon' },
      { id: 'small', label: 'Small', kind: 'black-hole', color: '#F5A623', radiusPct: 14, zoneNote: 'Outside the horizon' },
    ] as const;
    const draw = (overrides: Partial<NonNullable<CosmicSceneSpec['compareRatio']>>, reversed = false) => render(fixture({
      template: 'scale-compare', bodies: reversed ? [...bodies].reverse() : [...bodies],
      compareRatio: { leftLabel: 'Left', rightLabel: 'Right', leftValue: 'First zone', rightValue: 'Second zone', ...overrides },
    }), format, 120);
    assert.match(draw({ scaleFactor: 2 }), />×2<\/text>/);
    const hidden = draw({ scaleFactor: 2, showMultiplierBadge: false });
    const omitted = draw({}, true);
    for (const markup of [hidden, omitted, draw({ scaleFactor: 109, showMultiplierBadge: false })]) {
      assert.doesNotMatch(markup, /×(?:2|109|undefined)/);
      assert.ok(labels(markup).includes('Inside the horizon'));
      assert.ok(labels(markup).includes('Outside the horizon'));
      const horizons = elements(markup, /data-celestial-body="black-hole"/)
        .map(({ transform }) => 94 * Number(/scale\(([^)]+)\)/.exec(transform)?.[1]));
      const rings = elements(markup, /data-tidal-disruption=/);
      assert.equal(rings.length, 2);
      assert.equal(rings.find((ring) => ring['data-body-id'] === 'large')?.['data-tidal-disruption'], 'inside');
      assert.equal(rings.find((ring) => ring['data-body-id'] === 'small')?.['data-tidal-disruption'], 'outside');
      for (const [i, ring] of rings.entries()) {
        assert.ok(ring['stroke-dasharray']);
        assert.ok(Number(ring.r) > 0);
        assert.equal(Number(ring.r) < horizons[i], ring['data-tidal-disruption'] === 'inside');
      }
      checkLabels(markup, format);
      clean(markup);
    }
  });

  for (const project of projects) {
    test(`${project} renders each brief shot in ${orientation}`, () => {
      const timeline = preview(project, format);
      for (const shot of timeline.shots) {
        const scene = shot.cosmicScene;
        assert.ok(scene, shot.id);
        const frames = [0, Math.floor(shot.localDurationFrames / 2), shot.localDurationFrames - 1];
        const renders = frames.map((frame) => render(shot, format, frame));
        assert.equal(new Set(renders).size, frames.length, shot.id);
        for (const markup of renders) {
          assert.ok(markup.includes(`data-cosmic-template="${scene.template}"`), shot.id);
          assert.ok(markup.includes(`data-cosmic-layout="${portrait ? scene.layout : 'boxed-legacy'}"`), shot.id);
          clean(markup);
        }
        assert.equal(render(shot, format, frames[1]), renders[1], shot.id);
        if (scene.template === 'dual-clock') {
          assert.match(renders[1], /data-celestial-body="probe"/);
        }
        if (scene.template === 'boundary-crossing' || scene.template === 'dual-clock'
          || scene.template === 'tidal-deformation' || scene.template === 'particle-field') {
          assert.match(renders[1], new RegExp(`data-semantic-diagram="${scene.template}"`));
          checkLabels(renders[1], format);
        }
        if (project === 'cosmic-pilot-sun-vanish' && scene.template === 'light-travel') {
          assert.match(renders[0], />0:00<\/text>/);
          assert.match(renders[2], />8:20<\/text>/);
        }
        if (project === 'cosmic-pilot-sun-vanish' && portrait && scene.template === 'scale-compare') {
          const [actual] = elements(renders[2], /data-scale-body="actual"/);
          assert.equal(Number(actual.r), 223 / 109);
        }
      }
    });
  }
}
