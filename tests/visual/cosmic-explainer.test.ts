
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
import { cosmicSampleShots, cosmicStyleId } from '../../src/explorer/cosmicSamples.ts';
import { elapsedMetric, layoutFor, plotHeight } from '../../src/visual/cosmic/scene.ts';
import { compileVisualPreview } from '../../src/visual/hd2d/preview.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { getStylePack, listStylePacks } from '../../src/visual/styles/index.ts';

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const visualRegistry = VisualRegistrySchema.parse(json('../../assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(json('../../assets/audio.registry.json'));
const benchmark = BriefSchema.parse(json('../../src/visual/benchmark.brief.json'));
const stylePack = getStylePack(cosmicStyleId);
const formats = [[1080, 1920], [1920, 1080]] as const;

test('cosmic style and all compatible assets are registered with original provenance', () => {
  const pack = StylePackSchema.parse(stylePack);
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

test('cosmic templates compile and render deterministically in both aspect ratios', async () => {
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
        const render = (localFrame: number, seed = shot.seed) => renderToStaticMarkup(createElement('svg',
          { viewBox: [0, 0, width, height].join(' ') },
          createElement(CosmicExplainerStage, { ...stageProps, shot: { ...shot, seed }, localFrame }),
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
        if (shot.id === 'light-travel') {
          assert.match(start, />0:00<\/text>/);
          assert.match(last, />8:20<\/text>/);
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
  } finally {
    hooks.deregister();
  }
});
