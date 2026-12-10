import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import audioRegistryJson from '../assets/audio.registry.json' with { type: 'json' };
import visualRegistryJson from '../assets/visual.registry.json' with { type: 'json' };
import { BriefSchema } from '../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { detectVoDeadAir } from '../src/qa/rendered-motion-qa.ts';
import { checkVietnameseReadability } from '../src/qa/vietnamese-readcheck.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);
const audioRegistry = AudioRegistrySchema.parse(audioRegistryJson);

test('compileTimeline expands declarative scene recipes and forwards rhythmicAudio cleanly', () => {
  const brief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'test-phase12c-recipe-forward',
    title: 'Phase 12C Recipe Forward',
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 19,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 54,
      color: '#FFF6E8',
      highlight: '#FFD42A',
      outline: '#061821',
      outlineWidth: 8,
    },
    rhythmicAudio: {
      masteringPreset: 'shorts-14lufs',
      maxSfxGainDb: -24,
      minVoHeadroomDb: 16,
      breathPockets: [{ id: 'p1', beforeShotId: 's02', durationMs: 650, depthDb: -24, attackMs: 120, releaseMs: 280 }],
      semanticCues: [{ id: 'j1', shotId: 's02', assetId: 'cosmic-orbit-chime', offsetMs: -240, durationMs: 420, gainDb: -27, edit: 'J-cut' }],
    },
    shots: [
      {
        id: 's01',
        durationFrames: 90,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'focused',
        camera: 'push',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        motionScene: {
          recipeId: 'planet-orbit-explanation',
          recipeParams: { title: 'Quỹ đạo Mặt Trăng', primaryKind: 'earth', secondaryKind: 'moon' },
        },
      },
      {
        id: 's02',
        durationFrames: 90,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'focused',
        camera: 'pull',
        transitionIn: { type: 'aperture-clip', overlapFrames: 12 },
        motionScene: {
          recipeId: 'object-size-comparison',
          recipeParams: { title: 'So sánh tỉ trọng', primaryKind: 'saturn', secondaryKind: 'earth', sizeRatio: 2.2 },
        },
      },
    ],
  });

  const sb = buildStoryboard(brief);
  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  assert.equal(tl.rhythmicAudio?.masteringPreset, 'shorts-14lufs');
  assert.equal(tl.rhythmicAudio?.breathPockets[0].depthDb, -24);
  assert.ok((tl.shots[0].motionScene?.objects.length ?? 0) >= 3);
  assert.ok((tl.shots[1].motionScene?.objects.length ?? 0) >= 2);
});

test('checkVietnameseReadability enforces Clean Visual policy and detects overlaps/short dwell', () => {
  const dirtyBrief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'test-vi-readcheck-dirty',
    title: 'Dirty Visual Check',
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 1,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 54,
      color: '#FFF6E8',
      highlight: '#FFD42A',
      outline: '#061821',
      outlineWidth: 8,
    },
    shots: [
      {
        id: 's01',
        durationFrames: 120,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'focused',
        camera: 'static',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        motionScene: {
          notToScaleLabel: 'Sơ đồ không theo tỉ lệ',
          textCues: [
            { id: 'c1', role: 'title', text: 'Sơ đồ không theo tỉ lệ · NASA', x: 540, y: 400, startFrame: 0, endFrame: 60 },
            { id: 'c2', text: 'Tiêu đề 1', x: 540, y: 300, startFrame: 0, endFrame: 70, nonOverlappingGroup: 'hero' },
            { id: 'c3', text: 'Tiêu đề 2', x: 540, y: 300, startFrame: 50, endFrame: 120, nonOverlappingGroup: 'hero' },
          ],
        },
      },
    ],
  });

  const res = checkVietnameseReadability(dirtyBrief);
  assert.equal(res.passed, false);
  assert.ok(res.issues.some((i) => i.code === 'CLEAN_VISUAL_FORBIDDEN_TEXT'));
  assert.ok(res.issues.some((i) => i.code === 'GROUP_OVERLAP'));
});

test('detectVoDeadAir flags unjustified trailing silence and honors intentionalHoldReason', () => {
  const brief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'test-dead-air',
    title: 'Dead Air Test',
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 2,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 54,
      color: '#FFF6E8',
      highlight: '#FFD42A',
      outline: '#061821',
      outlineWidth: 8,
    },
    shots: [
      {
        id: 's01_bad',
        durationFrames: 150,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'focused',
        camera: 'static',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        audioCues: { ambience: 'deep-space-bed', scoreMood: 'cosmic-curiosity-bed' },
      },
      {
        id: 's02_ok',
        durationFrames: 150,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'focused',
        camera: 'static',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        motionScene: { intentionalHoldReason: 'Pause for lunar orbit symmetry observation.' },
      },
    ],
  });
  const tl = compileTimeline(buildStoryboard(brief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  assert.equal(tl.ambienceSpans?.[0].volume, 0.35);
  assert.equal(tl.scoreSpans?.[0].volume, 0.42);
  const deadAir = detectVoDeadAir(tl, {
    utterances: [
      { shotId: 's01_bad', words: [{ endMs: 2100 }] },
      { shotId: 's02_ok', words: [{ endMs: 2100 }] },
    ],
  });
  assert.equal(deadAir[0].flaggedDeadAir, true);
  assert.equal(deadAir[1].flaggedDeadAir, false);
});

test('analyze_rendered_motion.py reports null and missing-bounding-boxes when manifest omits frames[]', () => {
  const py = fs.existsSync('.venv-audio/Scripts/python.exe') ? '.venv-audio/Scripts/python.exe' : 'python';
  const sampleVideo = 'out/review/phase12-A-studio-preview.mp4';
  if (!fs.existsSync(sampleVideo)) return;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roi-missing-test-'));
  try {
    const manifestPath = path.join(tmpDir, 'manifest.json');
    const outPath = path.join(tmpDir, 'flow.json');
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({ schemaVersion: '1.0', width: 540, height: 960, fps: 30, sampleFps: 2, shots: [], loopChecks: [], frames: [] }),
    );
    execFileSync(py, ['scripts/qa/analyze_rendered_motion.py', manifestPath, sampleVideo, 'ffmpeg', outPath], {
      encoding: 'utf8',
      windowsHide: true,
    });
    const parsed = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert.equal(parsed.roiBoundingBoxesProvided, false);
    assert.ok(parsed.framePairs.length > 0);
    assert.equal(parsed.framePairs[0].mainSubjects.roiStatus, 'missing-bounding-boxes');
    assert.equal(parsed.framePairs[0].mainSubjects.meanFlowPx, null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
