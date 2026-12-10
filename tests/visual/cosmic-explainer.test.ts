
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { BriefSchema, CosmicSceneSpecSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { StylePackSchema } from '../../contracts/style.schema.ts';
import { DEFAULT_PRODUCTION_VISIBILITY_POLICY } from '../../contracts/visibility.ts';
import { cosmicLayoutLabels, cosmicSampleShots, cosmicShotLabels, cosmicStyleId } from '../../src/explorer/cosmicSamples.ts';
import { elapsedMetric, layoutFor, nativePortraitLayout, plotHeight } from '../../src/visual/cosmic/scene.ts';
import { compileVisualPreview } from '../../src/visual/hd2d/preview.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { getStylePack, listStylePacks } from '../../src/visual/styles/index.ts';

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const visualRegistry = VisualRegistrySchema.parse(json('../../assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(json('../../assets/audio.registry.json'));
const benchmark = BriefSchema.parse(json('../../src/visual/benchmark.brief.json'));
const stylePack = getStylePack(cosmicStyleId);
const formats = [[1080, 1920], [1920, 1080]] as const;
const layouts = CosmicSceneSpecSchema.shape.layout.unwrap().options;

test('cosmic style and all compatible assets are registered with original provenance', () => {
  const pack = StylePackSchema.parse(stylePack);
  assert.deepEqual(Object.keys(cosmicShotLabels).sort(), [...CosmicSceneSpecSchema.shape.template.options].sort());
  assert.deepEqual(Object.keys(cosmicLayoutLabels).sort(), ['auto', ...layouts].sort());
  const reference = StylePackSchema.parse(json('../../docs/references/cosmic-explainer/cosmic-explainer-v1.stylepack.json'));
  assert.deepEqual(pack, { ...reference, preview: 'explorer.html?style=cosmic-explainer-v1' });
  for (const dimension of [undefined, '2d', 'all'] as const) {
    assert.ok(listStylePacks(dimension).includes(stylePack));
  }
  const manifest = visualRegistry.styles.find(({ id }) => id === cosmicStyleId);
  assert.ok(manifest);
  for (const key of ['version', 'source', 'license', 'preview', 'compatibleRigs', 'dimension', 'renderer'] as const) {
    assert.deepEqual(manifest[key], pack[key]);
  }
  const rig = visualRegistry.rigs.find(({ id }) => id === 'cosmic-vector-v1');
  const probe = visualRegistry.characters.find(({ id }) => id === 'cosmic-probe');
  assert.equal(rig?.rigType, 'flat-vector-diagram');
  assert.equal(probe?.rigId, rig?.id);
  for (const shot of cosmicSampleShots) {
    const background = visualRegistry.backgrounds.find(({ id }) => id === shot.background);
    const motion = visualRegistry.motions.find(({ id }) => id === shot.motion);
    for (const entry of [background, motion]) {
      assert.ok(entry);
      assert.equal(entry.license, 'ORIGINAL-INTERNAL');
      assert.deepEqual(entry.compatibleRigs, pack.compatibleRigs);
    }
    assert.deepEqual(background?.supportedDimensions, ['2d']);
    assert.deepEqual(motion?.emitsContacts, []);
    assert.deepEqual(extractMotionContacts({ motion: shot.motion, durationFrames: 120, fps: 30, seed: 42 }), []);
  }
  for (const id of ['neutral', 'focused', 'surprised']) {
    assert.ok(visualRegistry.expressions.find((entry) => entry.id === id)?.compatibleRigs?.includes('cosmic-vector-v1'));
  }
});

test('elapsed timer interpolates a clock and localized decimals from the shot metric', () => {
  assert.equal(elapsedMetric('8:20', 0), '0:00');
  assert.equal(elapsedMetric('8:20', 0.5), '4:10');
  assert.equal(elapsedMetric('8:20', 1), '8:20');
  assert.equal(elapsedMetric('149,6', 0.5), '74,8');
  assert.equal(elapsedMetric('≈ 30', 0.5), '≈ 30');
});

async function loadVisualStages() {
  // Node's strip-only TypeScript loader needs JSX transpilation for the SVG modules.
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
    const { VisualStage } = await import('../../src/visual/VisualStage.tsx');
    return { CosmicExplainerStage, VisualStage };
  } finally {
    hooks.deregister();
  }
}

test('cosmic templates compile and render deterministically in both aspect ratios', async () => {
  const { CosmicExplainerStage, VisualStage } = await loadVisualStages();
  for (const [width, height] of formats) {
    const timeline = compileVisualPreview(BriefSchema.parse({
      ...benchmark, width, height, style: cosmicStyleId, shots: cosmicSampleShots,
    }), visualRegistry, audioRegistry);
    assert.equal(timeline.timingSource, 'synthetic');
    const fallback = compileVisualPreview(BriefSchema.parse({
      ...benchmark, width, height, style: cosmicStyleId,
    }), visualRegistry, audioRegistry);
    const layout = layoutFor(width, height);
    const safeBottom = width < height ? 1420 : height * 0.85;
    assert.ok(layout.plotY + plotHeight * layout.scale < safeBottom);
    assert.ok(layout.badgeY + 20 * layout.scale < safeBottom);
    const stageProps = { fps: timeline.fps, width, height, stylePack };
    assert.deepEqual(timeline.shots.map(({ cosmicScene }) => cosmicScene?.template).sort(),
      [...CosmicSceneSpecSchema.shape.template.options].sort());
    for (const shot of timeline.shots) {
      const scene = shot.cosmicScene!;
      const render = (localFrame: number, seed = shot.seed, cosmicScene = scene) =>
        renderToStaticMarkup(createElement('svg', { viewBox: [0, 0, width, height].join(' ') },
          createElement(CosmicExplainerStage, { ...stageProps, shot: { ...shot, seed, cosmicScene }, localFrame }),
        ));
      const mid = render(59);
      const last = render(119);
      const start = render(0);
      assert.match(mid, new RegExp('data-cosmic-template="' + shot.id + '"'));
      assert.doesNotMatch(mid, /NaN|Infinity/);
      assert.notEqual(mid, last);
      assert.notEqual(mid, render(59, shot.seed + 1));
      assert.equal(render(59), mid);
      assert.equal(render(0), start);
      assert.equal(render(119), last);
      assert.equal(mid.includes('data-asset="guide-probe-v1"'), shot.cosmicScene?.showGuideProbe);
      const portrait = width < height;
      assert.equal(mid.includes('rx="25"'), !portrait);
      if (portrait) {
        assert.match(mid, /data-shorts-safe=""/);
        assert.match(mid, /<rect x="64" y="150" width="846" height="1250"/);
      }
      if (scene.notToScaleLabel) {
        assert.ok(!mid.includes(scene.notToScaleLabel));
        const optedIn = renderToStaticMarkup(createElement('svg', { viewBox: [0, 0, width, height].join(' ') },
          createElement(CosmicExplainerStage, {
            ...stageProps,
            shot: { ...shot, seed: shot.seed, cosmicScene: scene },
            localFrame: 59,
            timeline: {
              ...timeline,
              visibilityPolicy: {
                ...DEFAULT_PRODUCTION_VISIBILITY_POLICY,
                ...timeline.visibilityPolicy,
                showScaleDisclaimerWhenRequired: true,
              },
            },
          }),
        ));
        assert.ok(optedIn.includes(scene.notToScaleLabel));
      }

      for (const variant of layouts) {
        const alternate = { ...scene, layout: variant };
        const first = render(30, shot.seed, alternate);
        const native = nativePortraitLayout(alternate, width, height);
        assert.ok(first.includes('data-cosmic-layout="' + (native?.name ?? 'boxed-legacy') + '"'));
        assert.equal(first.includes('rx="25"'), !native);
        assert.doesNotMatch(first, /NaN|Infinity/);
        assert.equal(render(30, shot.seed, alternate), first);
      }
      if (shot.id === 'light-travel') {
        assert.match(start, />0:00<\/text>/);
        assert.match(last, />8:20<\/text>/);
        if (portrait) {
          assert.match(render(105), />8:20<\/text>/);
          assert.match(mid, /149,6 triệu km<\/text>/);
          assert.match(mid, /data-continuity-target="sun" data-transition-motion="pan-down"/);
        }
      }
      if (shot.id === 'orbit-diagram') {
        assert.match(mid, /data-vector="tangent" d="M[-.\d]+ [-.\d]+L[-.\d]+ [-.\d]+"/);
        assert.match(mid, /data-celestial-state="extinguished"/);
      }
      if (shot.id === 'reflected-sunlight') {
        for (const frame of [start, last]) {
          assert.match(frame, /data-celestial-body="moon"/);
          assert.match(frame, /data-lunar-crater/);
          assert.match(frame, />Không tự phát sáng<\/text>/);
        assert.match(frame, />Mặt Trăng<\/text>/);
          assert.match(frame, />Mặt Trời<\/text>/);
          assert.match(frame, />Trái Đất<\/text>/);
        }
        assert.match(start, /opacity="1" data-light-path="reflected"/);
        assert.match(last, /opacity="0" data-light-path="reflected"/);
      }
      if (shot.id === 'hydrothermal-ecosystem') {
        for (const feature of ['chimney', 'plume', 'bacteria', 'tubeworms']) {
          assert.ok(mid.includes('data-vent-feature="' + feature + '"'));
        }
      }
      if (portrait && shot.id === 'scale-compare') {
        const earth = /data-scale-body="actual" cx="\d+" cy="\d+" r="([\d.]+)"/.exec(mid);
        assert.equal(Number(earth?.[1]), 223 / 109);
        assert.match(mid, /1,39 triệu km/);
        assert.match(mid, /12\.742 km/);
      }
      if (portrait && shot.id === 'timeline-sweep') {
        assert.match(mid, /data-timeline-spine="vertical"/);
        assert.match(mid, /Tiếp tuyến &amp; Trăng tối/);
      }
    }
    const renderStage = (shot: (typeof fallback.shots)[number]) =>
      renderToStaticMarkup(createElement('svg', null,
        createElement(VisualStage, { ...stageProps, shot, localFrame: 60, visualRegistry }),
      ));
    assert.match(renderStage(fallback.shots[0]), /data-cosmic-template="starfield-hook"/);
    assert.match(renderStage(fallback.shots[1]), /data-cosmic-template="orbit-diagram"/);
    assert.notEqual(renderStage(fallback.shots[0]), renderStage({ ...fallback.shots[0], camera: 'static' }));
    assert.match(renderStage({ ...fallback.shots[0], background: 'gravity-grid' }), /data-cosmic-template="gravity-well"/);
  }
});

const productionTopics = [
  'cosmic-pilot-sun-vanish',
  'cosmic-ep02-black-hole',
  'cosmic-ep03-saturn-rings',
  'cosmic-ep04-venus-heat',
] as const;

for (const topic of productionTopics) {
  test(topic + ' renders every JSON shot deterministically at 1080×1920', async () => {
    const { CosmicExplainerStage } = await loadVisualStages();
    const brief = BriefSchema.parse(json('../../projects/' + topic + '/brief.json'));
    assert.equal(brief.width, 1080);
    assert.equal(brief.height, 1920);
    const timeline = compileVisualPreview(BriefSchema.parse({
      ...brief,
      timingSource: 'synthetic',
      shots: brief.shots.map((shot) => ({ ...shot, durationFrames: brief.fps * 4, caption: [] })),
    }), visualRegistry, audioRegistry);
    assert.deepEqual(timeline.shots.map(({ id, cosmicScene }) => [id, cosmicScene]),
      brief.shots.map(({ id, cosmicScene }) => [id, cosmicScene]));
    const props = { width: timeline.width, height: timeline.height, fps: timeline.fps, stylePack };
    for (const shot of timeline.shots) {
      const scene = shot.cosmicScene;
      assert.ok(scene, shot.id);
      const render = (localFrame: number) => renderToStaticMarkup(createElement(
        'svg', { width: props.width, height: props.height, viewBox: '0 0 1080 1920' },
        createElement(CosmicExplainerStage, { ...props, shot, localFrame }),
      ));
      const frames = [0, Math.floor(shot.localDurationFrames / 2), shot.localDurationFrames - 1];
      const renders = frames.map(render);
      assert.equal(new Set(renders).size, frames.length, shot.id + ' motion');
      for (let index = frames.length - 1; index >= 0; index--) {
        const markup = renders[index];
        assert.equal(render(frames[index]), markup, shot.id + ' deterministic seek');
        assert.ok(markup.includes('data-cosmic-template="' + scene.template + '"'), shot.id);
        assert.ok(markup.includes('data-cosmic-layout="' + scene.layout + '"'), shot.id);
        assert.match(markup, /<rect x="64" y="150" width="846" height="1250"/);
        assert.doesNotMatch(markup, /NaN|Infinity/);
        if (scene.notToScaleLabel) assert.ok(!markup.includes(scene.notToScaleLabel), shot.id);
        if (scene.calloutBadge) assert.ok(markup.includes(scene.calloutBadge), shot.id);
      }
      const last = renders[2];
      const kinds = new Set(scene.bodies?.map(({ kind }) => kind));
      for (const kind of ['black-hole', 'ringed-planet', 'probe', 'comet'] as const) {
        if (kinds.has(kind)) assert.ok(last.includes('data-celestial-body="' + kind + '"'), shot.id + ' ' + kind);
      }
      if (scene.template === 'cutaway-layers') {
        for (const { id, label } of scene.bodies ?? []) {
          assert.ok(last.includes('data-cutaway-layer="' + id + '"'), shot.id);
          assert.ok(last.includes(label), shot.id);
        }
      }
      if (scene.template === 'starfield-hook' && scene.bodies?.[0]?.kind !== 'star') {
        assert.doesNotMatch(last, /data-celestial-state="extinguished"/);
        if (!scene.bodies?.some(({ kind }) => kind === 'planet')) {
          assert.doesNotMatch(last, /data-celestial-body="planet"/);
        }
      }
      if (topic === 'cosmic-pilot-sun-vanish' && scene.template === 'light-travel') {
        assert.match(last, />8:20<\/text>/);
        assert.match(last, />MÔ PHỎNG TRÔI QUA \/ 8:20 TB<\/text>/);
      }
      if (topic === 'cosmic-ep03-saturn-rings' && scene.template === 'reflected-sunlight') {
        assert.match(last, /opacity="1" data-light-path="reflected"/);
      }
    }
  });
}
