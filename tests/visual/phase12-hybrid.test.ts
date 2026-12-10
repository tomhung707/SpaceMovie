import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import {
  ARRIVAL, BEAT_EDGES, DURATION, FPS, HEIGHT, OBSERVER, WIDTH, alignedTokens, beatAt,
  cameraAt, captionAt, clipReveal, logZoom, parallax, point, worldToScreen,
} from '../../src/visual/experiments/phase12-universe-data.ts';

const visualRoot = new URL('../../src/visual/', import.meta.url).href;
const hooks = registerHooks({ load(url, context, nextLoad) {
  if (!url.startsWith(visualRoot) || !url.endsWith('.tsx')) return nextLoad(url, context);
  return { format: 'module', shortCircuit: true, source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText };
} });
const { UniverseFrame } = await import('../../src/visual/experiments/Phase12UniverseJourney.tsx');
hooks.deregister();

const render = (frame: number) => renderToStaticMarkup(createElement(UniverseFrame, { frame }));
const sampleFrames = [0, 220, 500, 740, 1000, 1280];

test('Hybrid C renders byte-identical SVG when requested frames are evaluated out of order', () => {
  const first = sampleFrames.map(render);
  assert.equal(new Set(first).size, sampleFrames.length);
  for (const frame of [...sampleFrames].reverse()) {
    assert.equal(render(frame), first[sampleFrames.indexOf(frame)], `frame ${frame}`);
  }
});

test('all six beats and their handoffs follow the clean visual policy', () => {
  const forbidden = /không theo tỉ lệ|\b(?:NASA|ESA|NOAA|DEBUG)\b|Claim\s|data-motion-debug=|Orbi|Clawd|CC-BY-NC-4\.0/i;
  const samples = [...new Set([...sampleFrames, ...BEAT_EDGES.flatMap((at) => [at - 1, at, at + 1])])];
  for (const frame of samples.filter((f) => f >= 0 && f < DURATION)) {
    assert.doesNotMatch(render(frame), forbidden, `frame ${frame}`);
  }
});

test('one continuously moving logarithmic camera carries the observer across all six beats', () => {
  assert.deepEqual([WIDTH, HEIGHT, FPS, DURATION], [1080, 1920, 30, 1379]);
  assert.equal(ARRIVAL / FPS, 11.2);
  assert.deepEqual(BEAT_EDGES, [0, 165, 415, 661, 855, 1138, 1379]);
  assert.ok(Math.abs(logZoom(1e-12, 1e-2, .5) - 1e-7) < 1e-20);
  for (let beat = 0; beat < BEAT_EDGES.length - 1; beat += 1) {
    const start: number = BEAT_EDGES[beat];
    const end: number = BEAT_EDGES[beat + 1] - 1;
    const middle = Math.floor((start + end) / 2);
    const samples = [start, middle, end].map(cameraAt);
    assert.equal(beatAt(start), beat);
    for (const camera of samples) {
      assert.ok(camera.zoom > 0 && Number.isFinite(camera.zoom));
      const locked = worldToScreen(camera, OBSERVER);
      assert.ok(Math.hypot(locked.x - camera.observer.x, locked.y - camera.observer.y) < 1e-8);
      const offset = worldToScreen(camera, point(1 / camera.zoom, -2 / camera.zoom));
      assert.ok(Math.abs(offset.x - locked.x - 1) < 1e-8);
      assert.ok(Math.abs(offset.y - locked.y + 2) < 1e-8);
    }
    assert.ok(Math.abs(Math.log(samples[0].zoom / samples[2].zoom)) > .08);
    assert.ok(Math.hypot(samples[0].observer.x - samples[2].observer.x, samples[0].observer.y - samples[2].observer.y) > 10);
    if (start > 0) {
      const before = cameraAt(start - 1);
      assert.ok(Math.abs(Math.log(samples[0].zoom / before.zoom)) < .4, `zoom handoff at ${start}`);
      assert.ok(Math.hypot(samples[0].observer.x - before.observer.x, samples[0].observer.y - before.observer.y) < 20);
    }
  }
  assert.ok(parallax(cameraAt(1378).zoom, .005) > parallax(cameraAt(1378).zoom, .015));
  const glyph = clipReveal(480, 100, 8, 0);
  assert.equal(glyph.y + glyph.height, 512);
  assert.ok(glyph.height > 0 && glyph.height < 138);
});

test('the original TomHưng rig performs five beats with the T emblem and two-peak crown', () => {
  const activeBeats = [60, 263, 522, 743, 1330].map((frame) => ({ beat: beatAt(frame), svg: render(frame) }));
  assert.equal(new Set(activeBeats.map(({ beat }) => beat)).size, 5);
  for (const { svg } of activeBeats) {
    assert.match(svg, /data-tomhung-rig="tomhung-cosmic-v1"/);
    assert.match(svg, /data-tomhung-emblem="T"/);
    assert.match(svg, /data-tomhung-crown="two-peak"/);
    assert.match(svg, /data-tomhung-body="1"[^>]*fill="#FFFFFF"/);
    assert.match(svg, /stop-color="#FFD42A"/);
    assert.doesNotMatch(svg, /data-tomhung-(?:eyes?|mouth|pupils?|eyebrows?|hair)=/i);
  }
  assert.match(activeBeats[0].svg, /data-tomhung-motion="look-at"/);
  assert.match(activeBeats[1].svg, /data-tomhung-motion="fly"/);
  assert.match(activeBeats[2].svg, /data-tomhung-prop="prop-telescope"/);
  assert.match(activeBeats[3].svg, /data-tomhung-motion="surprise"/);
  assert.match(render(1261), /data-tomhung-brand-signature="fly-wave"/);
  assert.match(activeBeats[4].svg, /data-tomhung-motion="point-up"/);
});

test('karaoke keeps exact token intervals, including multiword alignment tokens', () => {
  assert.equal(alignedTokens.length, 167);
  assert.equal(captionAt(2), undefined);
  assert.equal(captionAt(60), undefined);
  assert.match(render(7), /<tspan fill="#FFD42A"> trụ mới mười<\/tspan>/);
  assert.match(render(22), /<tspan fill="#FFF4DB"> trụ mới mười<\/tspan><tspan fill="#FFD42A"> ba<\/tspan>/);
  for (const token of alignedTokens) {
    const [start, end] = token;
    assert.ok(end > start);
    for (const frame of [start, end - 1]) {
      const phrase = captionAt(frame);
      assert.ok(phrase && phrase.flat().includes(token), `token ${token[2]} at ${frame}`);
      assert.ok(phrase.length <= 2);
    }
  }
});

const benchmark = new URL('../../out/phase12/shared-benchmark-pack/vo-timing-map.json', import.meta.url);
test('committed timing projection matches the controlled input when available', { skip: !existsSync(benchmark) }, () => {
  type Caption = { globalStartFrame: number; globalEndFrame: number; text: string };
  type Shot = { startFrame: number; endFrame: number; captions: Caption[] };
  const source: { fps: number; totalFrames: number; shots: Shot[] } = JSON.parse(readFileSync(benchmark, 'utf8'));
  assert.equal(source.fps, FPS);
  assert.equal(source.totalFrames, DURATION);
  assert.deepEqual([...source.shots.map(({ startFrame }) => startFrame), source.shots.at(-1)?.endFrame], [...BEAT_EDGES]);
  assert.deepEqual(alignedTokens, source.shots.flatMap(({ captions }) => captions.map(({ globalStartFrame, globalEndFrame, text }) =>
    [globalStartFrame, globalEndFrame, text])));
});
