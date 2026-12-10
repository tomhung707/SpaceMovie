import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import type { ExplorerDebugOverlay } from '../../contracts/motion.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledShotSchema, CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import type { ProductionVisibilityPolicy } from '../../contracts/visibility.ts';
import { getStylePack } from '../../src/visual/styles/index.ts';

const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(readFileSync(new URL('../../assets/visual.registry.json', import.meta.url), 'utf8')),
);
const stylePack = getStylePack('cosmic-motion-v1');
const visualRoot = new URL('../../src/visual/', import.meta.url).href;
const hooks = registerHooks({ load(url, context, nextLoad) {
  if (!url.startsWith(visualRoot) || !url.endsWith('.tsx')) return nextLoad(url, context);
  return { format: 'module', shortCircuit: true, source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText };
} });
const { CosmicMotionStage, MotionExplorerDebugContext } = await import('../../src/visual/motion-engine/CosmicMotionStage.tsx');
hooks.deregister();

const scaleDisclaimer = 'Không theo tỉ lệ thật';
const agencyNotes = ['Sơ đồ hóa tổng hợp đáy biển NOAA', 'Nguồn NASA'];
const inspectionCues = [
  ['source-attribution', 'Source: ocean survey'],
  ['technical-annotation', 'Internal annotation'],
  ['debug-overlay', 'Debug: frame=30'],
] as const;
const audienceCues = [
  ['title', 'Beneath the ice', 'title', 1, 170],
  ['scientific-label', 'Sea ice', 'scientific-label', 2, 265],
  ['educational-callout', 'Liquid water remains below', 'educational-callout', 1, 350],
  ['metric', '2 km', 'data-value', 1, 430],
  ['subtitle', 'The ocean freezes from above', 'subtitle', 3, 520],
] as const;

function render({
  scaleLabel = scaleDisclaimer, policy, nestedPolicy, debug, licensed = false, overlap = false,
}: {
  scaleLabel?: string; policy?: Partial<ProductionVisibilityPolicy>; nestedPolicy?: Partial<ProductionVisibilityPolicy>;
  debug?: ExplorerDebugOverlay; licensed?: boolean; overlap?: boolean;
} = {}) {
  const prevShot = CompiledShotSchema.parse({
    id: 'clean-visual', index: 0, localDurationFrames: 60, globalStartFrame: 0, globalEndFrame: 60,
    transitionIn: { type: 'cut', overlapFrames: 0 }, background: 'deep-space', character: 'tomhung-cosmic-v1',
    motion: 'idle', expression: 'neutral', camera: 'static', seed: 77, captions: [], contactEvents: [],
    motionScene: {
      objects: [{ id: 'host', kind: 'tomhung-cosmic-v1', position: { x: 540, y: 850 } }],
      textCues: [
        ...audienceCues.map(([role, text, id, , y]) => ({ id, role, text, y })),
        ...inspectionCues.map(([role, text], i) => ({ id: role, role, text, y: 1000 + i * 70 })),
        ...(licensed ? [{
          id: 'required-credit', role: 'source-attribution', text: 'Required artwork credit', y: 1240,
          licenseAttributionRequired: true,
        }] : []),
      ].map((cue) => ({ x: 430, startFrame: 0, endFrame: 60, ...cue })),
      notToScaleLabel: scaleLabel,
    },
  });
  const shot = overlap ? CompiledShotSchema.parse({
    ...prevShot, id: 'next-shot', index: 1, globalStartFrame: 48, globalEndFrame: 108,
    transitionIn: { type: 'fade', overlapFrames: 12 },
    motionScene: {
      ...prevShot.motionScene, notToScaleLabel: agencyNotes[1],
      textCues: [
        { id: 'next-title', role: 'title', text: 'Next scene', startFrame: 0, endFrame: 60, x: 430, y: 170 },
        { id: 'next-credit', role: 'source-attribution', text: 'Source: second survey', startFrame: 0, endFrame: 60, x: 430, y: 1000 },
      ],
    },
  }) : prevShot;
  const timeline = CompiledTimelineSchema.parse({
    schemaVersion: '2.0', briefId: 'clean-visual', title: 'Clean visual standard', style: stylePack.id,
    timingSource: 'synthetic', width: 1080, height: 1920, fps: 30, totalFrames: shot.globalEndFrame,
    totalDurationMs: shot.globalEndFrame * 1000 / 30, captionStyle: stylePack.captionDefaults,
    visibilityPolicy: policy, motionTimeline: nestedPolicy && { visibilityPolicy: nestedPolicy },
    shots: overlap ? [prevShot, shot] : [shot], voSpans: [], sfxCues: [], ducking: {},
  });
  return renderToStaticMarkup(createElement('svg', null,
    createElement(MotionExplorerDebugContext.Provider, { value: debug },
      createElement(CosmicMotionStage, {
        timeline, shot, localFrame: overlap ? 6 : 30, stylePack, visualRegistry,
        fps: timeline.fps, width: timeline.width, height: timeline.height,
      }))));
}

function cueTag(markup: string, id: string) {
  return markup.match(new RegExp('<g data-motion-text="' + id + '"[^>]*>'))?.[0] ?? '';
}

test('production defaults hide inspection text, agency scale notes, scale disclaimers, and geometric overlays', () => {
  for (const scaleLabel of [...agencyNotes, scaleDisclaimer]) {
    const markup = render({ scaleLabel });
    assert.ok(!markup.includes(scaleLabel));
    for (const [id, text] of inspectionCues) {
      assert.equal(cueTag(markup, id), '');
      assert.ok(!markup.includes(text));
    }
    assert.doesNotMatch(markup, /data-motion-debug=/);
  }
});

test('audience text renders cleanly while scale disclaimers appear only when explicitly opted in', () => {
  const markup = render();
  for (const [, text, layer, level] of audienceCues) {
    const tag = cueTag(markup, layer);
    assert.ok(tag.includes('data-motion-main-text="' + text + '"'));
    assert.ok(tag.includes('data-text-layer="' + layer + '"'));
    assert.ok(tag.includes('data-hierarchy-level="' + level + '"'));
    assert.ok(!tag.includes('data-license-attribution'));
  }
  assert.ok(!markup.includes(scaleDisclaimer));
  const optedIn = render({ policy: { showScaleDisclaimerWhenRequired: true } });
  assert.match(optedIn, /<text data-text-layer="scale-disclaimer" data-hierarchy-level="2"[^>]*>Không theo tỉ lệ thật<\/text>/);
  const debugOptedIn = render({ debug: { scaleDisclaimer: true } });
  assert.match(debugOptedIn, /<text data-text-layer="scale-disclaimer" data-hierarchy-level="2"[^>]*>Không theo tỉ lệ thật<\/text>/);
});

test('required credit remains visible when production source attribution is disabled', () => {
  const markup = render({ policy: { showSourceAttribution: false }, licensed: true });
  assert.equal(cueTag(markup, 'source-attribution'), '');
  assert.match(cueTag(markup, 'required-credit'), /data-text-layer="source-attribution".*data-license-attribution="1"/);
  assert.ok(markup.includes('>Required artwork credit<'));
});

test('Explorer inspection flags reveal their respective layers independently', () => {
  const flags = ['sourceAttribution', 'technicalAnnotations', 'debugOverlay'] as const;
  for (const [index, flag] of flags.entries()) {
    const markup = render({ scaleLabel: agencyNotes[1], debug: { [flag]: true } });
    for (const [cueIndex, [layer]] of inspectionCues.entries()) {
      if (cueIndex === index) {
        assert.ok(cueTag(markup, layer).includes('data-text-layer="' + layer + '"'));
      } else {
        assert.equal(cueTag(markup, layer), '');
      }
    }
    assert.equal(markup.includes(agencyNotes[1]), flag === 'sourceAttribution');
    assert.doesNotMatch(markup, /data-motion-debug=/);
  }
});

test('timeline visibility policy takes precedence over motion defaults and can enable geometric inspection', () => {
  const nestedPolicy = { showSourceAttribution: true, showDebugOverlay: true };
  const fallback = render({ nestedPolicy });
  assert.ok(cueTag(fallback, 'source-attribution'));
  for (const overlay of ['safeZones', 'rig', 'focalTarget', 'collision']) {
    assert.ok(fallback.includes('data-motion-debug="' + overlay + '"'), overlay);
  }

  const overridden = render({
    nestedPolicy, policy: {
      showScientificLabels: false, showEducationalCallouts: false, showSubtitles: false, showScaleDisclaimerWhenRequired: false,
    },
  });
  for (const id of ['scientific-label', 'educational-callout', 'subtitle', 'source-attribution', 'debug-overlay']) {
    assert.equal(cueTag(overridden, id), '');
  }
  assert.doesNotMatch(overridden, /data-motion-debug=|data-text-layer="scale-disclaimer"/);
  assert.ok(cueTag(overridden, 'title'));
  assert.ok(cueTag(overridden, 'data-value'));
});

test('motion transitions apply the same visibility rules to outgoing and incoming text', () => {
  const markup = render({ overlap: true, scaleLabel: agencyNotes[0] });
  assert.match(markup, /data-motion-transition="match-cut"/);
  assert.ok(cueTag(markup, 'title'));
  assert.ok(cueTag(markup, 'next-title'));
  assert.equal(cueTag(markup, 'source-attribution'), '');
  assert.equal(cueTag(markup, 'next-credit'), '');
  for (const note of agencyNotes) assert.ok(!markup.includes(note));
});
