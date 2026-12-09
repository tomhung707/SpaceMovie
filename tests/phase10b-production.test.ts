import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { BriefSchema, type Brief } from '../contracts/brief.schema.ts';
import { MOTION_RUNTIME_VERSION } from '../contracts/motion.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import { VoManifestSchema } from '../contracts/audio.schema.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import {
  hashFileIfExists,
  loadOrCreateProductionState,
  recordStageCompletion,
  saveProductionState,
  stableHash,
  canSkipStage,
} from '../src/production/checkpoint.ts';
import {
  approveProjectPreview,
  assertMasterRenderAllowed,
  renderProjectMaster,
} from '../src/production/pipeline.ts';
import { ClaimLedgerSchema, runSpaceExplainerQa, SourceLedgerSchema } from '../src/qa/space-explainer-qa.ts';
import { planRenderSegments } from '../src/render/segment-renderer.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';
import { getStylePack, listStylePacks } from '../src/visual/styles/index.ts';

const root = process.cwd();
const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
);
const audioRegistry = AudioRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
);

test('Checkpoint D: declarative cosmic-motion-earth-marble brief compiles, maps motion SFX, and passes Space Explainer + Motion QA', () => {
  const projectDir = path.join(root, 'projects/cosmic-motion-earth-marble');
  const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(projectDir, 'brief.json'), 'utf8')));
  const vo = VoManifestSchema.parse(JSON.parse(fs.readFileSync(path.join(projectDir, 'vo.manifest.json'), 'utf8')));
  const sources = SourceLedgerSchema.parse(JSON.parse(fs.readFileSync(path.join(projectDir, 'source-ledger.json'), 'utf8')));
  const claims = ClaimLedgerSchema.parse(JSON.parse(fs.readFileSync(path.join(projectDir, 'claim-ledger.json'), 'utf8')));

  const sb = buildStoryboard(brief, vo);
  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  assert.equal(tl.style, 'cosmic-motion-v1');
  assert.ok(tl.sfxCues.length >= 4, 'Semantic motionEvents should compile to SFX cues');
  const qa = runSpaceExplainerQa({
    brief,
    storyboard: sb,
    timeline: tl,
    visualRegistry,
    audioRegistry,
    sourceLedger: sources,
    claimLedger: claims,
    voManifest: vo,
  });
  assert.notEqual(qa.overallStatus, 'FAIL');
  assert.equal(qa.claimCoveragePct, 100);
});

test('Checkpoint D: segment cache bonds shared sceneGroupId shots atomically and hashes camera/motion/runtime version', () => {
  const canaryBrief = BriefSchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'projects/cosmic-motion-canary/brief.json'), 'utf8')),
  );
  const compile = (b: Brief, engineVersion?: string) => {
    const tl = compileTimeline(buildStoryboard(b), {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
    return planRenderSegments(tl, {
      visualRegistry,
      qualityProfile: 'preview',
      engineVersion,
    });
  };

  const baseSegs = compile(canaryBrief);
  assert.equal(baseSegs.length, 1, 'Shots sharing sceneGroupId must stay inside one atomic segment to prevent camera jumps');
  assert.deepEqual(baseSegs[0].shotIds, ['c01_track_and_metric', 'c02_iris_portal']);

  const cameraChanged = structuredClone(canaryBrief);
  cameraChanged.shots[0].motionScene!.cameraTrack[1].zoom = 1.75;
  const camSegs = compile(cameraChanged);
  assert.notEqual(camSegs[0].dependencyHash, baseSegs[0].dependencyHash);

  const versionChanged = compile(canaryBrief, 'hd2d-render-2.0+cosmic-motion-9.9.9');
  assert.notEqual(versionChanged[0].dependencyHash, baseSegs[0].dependencyHash);
});

test('Checkpoint D: preview resume cache invalidates on motion change and master approval invalidates before preview re-render', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p10b-approval-'));
  try {
    const projectDir = path.join(tmpRoot, 'projects/motion-tmp');
    const outDir = path.join(tmpRoot, 'out/motion-tmp');
    fs.mkdirSync(projectDir, { recursive: true });
    fs.mkdirSync(outDir, { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'public/audio/motion-tmp'), { recursive: true });
    fs.copyFileSync(path.join(root, 'assets/visual.registry.json'), path.join(tmpRoot, 'assets/visual.registry.json'));
    fs.copyFileSync(path.join(root, 'assets/audio.registry.json'), path.join(tmpRoot, 'assets/audio.registry.json'));

    const canary = JSON.parse(fs.readFileSync(path.join(root, 'projects/cosmic-motion-canary/brief.json'), 'utf8'));
    canary.id = 'motion-tmp';
    const briefPath = path.join(projectDir, 'brief.json');
    fs.writeFileSync(briefPath, JSON.stringify(canary, null, 2), 'utf8');
    fs.writeFileSync(
      path.join(projectDir, 'source-ledger.json'),
      fs.readFileSync(path.join(root, 'projects/cosmic-motion-earth-marble/source-ledger.json'), 'utf8'),
    );
    fs.writeFileSync(path.join(outDir, 'subtitles.srt'), '1\n00:00:00,000 --> 00:00:02,000\nSample\n', 'utf8');
    fs.writeFileSync(path.join(outDir, 'preview.mp4'), 'fake-preview-v1', 'utf8');
    fs.writeFileSync(path.join(outDir, 'render-props.json'), '{}', 'utf8');
    fs.writeFileSync(path.join(tmpRoot, 'public/audio/motion-tmp/master.wav'), 'RIFF', 'utf8');

    const tl = compileTimeline(buildStoryboard(BriefSchema.parse(canary)), {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
    fs.writeFileSync(path.join(projectDir, 'timeline.json'), JSON.stringify(tl, null, 2), 'utf8');

    // Simulate cached preview stage & approve it
    const state = loadOrCreateProductionState(projectDir, 'motion-tmp');
    const previewInputHash = (runtimeVer: string) =>
      stableHash({
        briefHash: hashFileIfExists(briefPath),
        propsHash: hashFileIfExists(path.join(outDir, 'render-props.json')),
        masterWavHash: hashFileIfExists(path.join(tmpRoot, 'public/audio/motion-tmp/master.wav')),
        runtimeVersion: runtimeVer,
        previewScale: 0.5,
      });

    recordStageCompletion(state, 'preview', {
      inputHash: previewInputHash(MOTION_RUNTIME_VERSION),
      wallMs: 1200,
      cacheStatus: 'miss',
      outputs: ['out/motion-tmp/preview.mp4'],
    });
    saveProductionState(projectDir, state);

    assert.equal(canSkipStage(state, 'preview', previewInputHash(MOTION_RUNTIME_VERSION), tmpRoot), true);
    const approved = approveProjectPreview({
      root: tmpRoot,
      projectDir,
      approvedBy: 'lead-qa',
      outDir,
    });
    assert.equal(approved.approval.status, 'approved');

    // Modify brief motion parameters WITHOUT re-rendering preview.mp4
    canary.shots[0].motionScene.cameraTrack[0].zoom = 1.99;
    fs.writeFileSync(briefPath, JSON.stringify(canary, null, 2), 'utf8');
    assert.equal(canSkipStage(approved, 'preview', previewInputHash(MOTION_RUNTIME_VERSION), tmpRoot), false);

    assert.throws(
      () => assertMasterRenderAllowed(approved, hashFileIfExists(path.join(outDir, 'preview.mp4')), hashFileIfExists(briefPath), MOTION_RUNTIME_VERSION),
      /brief has changed since approval/i,
    );
    assert.throws(
      () => renderProjectMaster({ root: tmpRoot, projectDir, outDir }),
      /brief has changed since approval/i,
    );
    const invalidatedState = loadOrCreateProductionState(projectDir, 'motion-tmp');
    assert.equal(invalidatedState.approval.status, 'pending');

    // Also test runtime version change invalidates approval before preview re-render
    fs.writeFileSync(briefPath, JSON.stringify(canary, null, 2), 'utf8');
    approveProjectPreview({ root: tmpRoot, projectDir, approvedBy: 'lead-qa', outDir, runtimeVersion: 'cosmic-motion-1.0.0' });
    assert.throws(
      () => renderProjectMaster({ root: tmpRoot, projectDir, outDir, runtimeVersion: 'cosmic-motion-2.0.0' }),
      /runtime version changed since approval/i,
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Checkpoint D: legacy StylePacks and all Cosmic styles remain intact alongside cosmic-motion-v1', () => {
  const all = listStylePacks('all').map((s) => s.id);
  for (const expected of [
    'stickman-original-v1',
    'flat-cartoon-v1',
    'paper-cutout-v1',
    'cinematic-pixel-v1',
    'cosmic-explainer-v1',
    'cosmic-motion-v1',
  ]) {
    assert.ok(all.includes(expected), `Missing StylePack ${expected}`);
    assert.equal(getStylePack(expected).id, expected);
  }
});
