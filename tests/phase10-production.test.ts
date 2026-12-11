import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BriefSchema, type Brief } from '../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { enqueueProject, processBatchQueue } from '../src/production/batch-queue.ts';
import {
  canSkipStage,
  hashFileIfExists,
  loadOrCreateProductionState,
  recordStageCompletion,
  saveProductionState,
  stableHash,
  writeFileAtomic,
} from '../src/production/checkpoint.ts';
import { approveProjectPreview, assertMasterRenderAllowed, initProject } from '../src/production/pipeline.ts';
import { generatePublishPackage } from '../src/production/publish-package.ts';
import {
  ClaimLedgerSchema,
  runSpaceExplainerQa,
  SourceLedgerSchema,
} from '../src/qa/space-explainer-qa.ts';
import { parseCodexJsonlUsage } from '../src/telemetry/token-report.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

const root = process.cwd();
const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
);
const audioRegistry = AudioRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
);

function buildCompiledWithSyntheticVo(brief: Brief) {
  const withSynth = {
    ...brief,
    timingSource: 'synthetic' as const,
    shots: brief.shots.map((sh) => {
      const words = (sh.dialogueText ?? 'Lời dẫn mẫu').split(/\s+/).filter(Boolean);
      const step = 10;
      const durationFrames = Math.max(120, words.length * step + 10);
      return {
        ...sh,
        durationFrames,
        caption: words.map((w, idx) => ({
          text: w,
          startFrame: idx * step,
          endFrame: idx * step + 8,
        })),
      };
    }),
  };
  const sb = buildStoryboard(withSynth);
  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  return { sb, tl, brief: withSynth };
}

test('Phase 10 Space Explainer QA catches semantic, formula, multiplier, placeholder, and cutaway flaws', () => {
  const ep02Dir = path.join(root, 'projects/cosmic-ep02-black-hole');
  const ep02Brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(ep02Dir, 'brief.json'), 'utf8')));
  const ep02Sources = SourceLedgerSchema.parse(JSON.parse(fs.readFileSync(path.join(ep02Dir, 'source-ledger.json'), 'utf8')));
  const ep02Claims = ClaimLedgerSchema.parse(JSON.parse(fs.readFileSync(path.join(ep02Dir, 'claim-ledger.json'), 'utf8')));

  // Clean EP02 semantics pass explainerChecks
  const clean = buildCompiledWithSyntheticVo(ep02Brief);
  const cleanReport = runSpaceExplainerQa({
    brief: clean.brief,
    storyboard: clean.sb,
    timeline: clean.tl,
    visualRegistry,
    audioRegistry,
    sourceLedger: ep02Sources,
    claimLedger: ep02Claims,
  });
  assert.notEqual(cleanReport.overallStatus, 'FAIL');
  for (const chk of cleanReport.explainerChecks) {
    assert.notEqual(chk.status, 'fail', `Unexpected fail on clean EP02 check ${chk.id}: ${chk.details.join('; ')}`);
  }

  // Inject flaws: c < v_esc, orbit-diagram on event horizon, x4 multiplier, cutaway on BH, TODO token
  const flawedBrief: Brief = structuredClone(clean.brief);
  flawedBrief.shots[0].cosmicScene!.metricValue = 'c < v_esc';
  flawedBrief.shots[2].cosmicScene!.template = 'orbit-diagram';
  flawedBrief.shots[4].cosmicScene!.template = 'scale-compare';
  flawedBrief.shots[4].cosmicScene!.compareRatio = {
    leftLabel: 'Near',
    rightLabel: 'Far',
    leftValue: 'Strong',
    rightValue: 'Weak',
    scaleFactor: 4,
    showMultiplierBadge: true,
  };
  flawedBrief.shots[5].cosmicScene!.template = 'cutaway-layers';
  flawedBrief.shots[5].cosmicScene!.headline = 'TODO REPLACE TITLE';

  const flawed = buildCompiledWithSyntheticVo(flawedBrief);
  const flawedReport = runSpaceExplainerQa({
    brief: flawed.brief,
    storyboard: flawed.sb,
    timeline: flawed.tl,
    visualRegistry,
    audioRegistry,
    sourceLedger: ep02Sources,
    claimLedger: ep02Claims,
  });

  assert.equal(flawedReport.overallStatus, 'FAIL');
  const byId = new Map(flawedReport.explainerChecks.map((c) => [c.id, c]));
  assert.equal(byId.get('on-screen-numbers-and-sources')?.status, 'fail');
  assert.equal(byId.get('semantic-template-fitness')?.status, 'fail');
  assert.equal(byId.get('no-placeholder-or-debug-labels')?.status, 'fail');
});

test('Checkpoint skip, previewHash approval gate, batch queue fault isolation & resume, and publish package work cleanly', async (t) => {
  const scratchRoot = path.join(root, '.cache/test-phase10-scratch');
  fs.rmSync(scratchRoot, { recursive: true, force: true });
  t.after(() => fs.rmSync(scratchRoot, { recursive: true, force: true }));

  const projDir = path.join(scratchRoot, 'projects/demo-topic');
  const outDir = path.join(scratchRoot, 'out/demo-topic');
  const initRes = initProject({ root: scratchRoot, projectDir: 'projects/demo-topic', topic: 'Sao Hỏa có nước không?' });
  assert.ok(initRes.createdFiles.length >= 4);

  fs.mkdirSync(outDir, { recursive: true });
  const previewFile = path.join(outDir, 'preview.mp4');
  const srtFile = path.join(outDir, 'subtitles.srt');
  fs.writeFileSync(previewFile, 'fake-mp4-v1');
  fs.writeFileSync(srtFile, '1\n00:00:00,000 --> 00:00:01,500\nXin chào.\n');

  const state = loadOrCreateProductionState(projDir, 'demo-topic');
  const hash1 = stableHash({ v: 1 });
  recordStageCompletion(state, 'preview', {
    inputHash: hash1,
    wallMs: 120,
    cacheStatus: 'miss',
    outputs: ['out/demo-topic/preview.mp4'],
  });
  saveProductionState(projDir, state);

  assert.equal(canSkipStage(state, 'preview', hash1, scratchRoot), true);
  assert.equal(canSkipStage(state, 'preview', stableHash({ v: 2 }), scratchRoot), false);

  // Master blocked before approval
  assert.throws(
    () => assertMasterRenderAllowed(state, hashFileIfExists(previewFile)),
    /Master render blocked/,
  );

  // Approve preview v1
  const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(projDir, 'brief.json'), 'utf8')));
  const srcLedger = SourceLedgerSchema.parse(JSON.parse(fs.readFileSync(path.join(projDir, 'source-ledger.json'), 'utf8')));
  fs.mkdirSync(path.join(scratchRoot, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(root, 'assets/visual.registry.json'), path.join(scratchRoot, 'assets/visual.registry.json'));
  fs.copyFileSync(path.join(root, 'assets/audio.registry.json'), path.join(scratchRoot, 'assets/audio.registry.json'));
  writeFileAtomic(path.join(projDir, 'timeline.json'), JSON.stringify({ totalFrames: 90, fps: 30 }));

  assert.throws(() => approveProjectPreview({
    root: scratchRoot, projectDir: 'projects/demo-topic', approvedBy: 'tester',
  }), /Render and verify the Hook Plan/);
  // This fixture now represents a legacy preview to exercise its original approval path.
  fs.unlinkSync(path.join(projDir, 'hook-plan.json'));
  const approvedState = approveProjectPreview({
    root: scratchRoot,
    projectDir: 'projects/demo-topic',
    approvedBy: 'tester',
  });
  assert.doesNotThrow(() =>
    assertMasterRenderAllowed(approvedState, hashFileIfExists(previewFile)),
  );

  // Mutate preview -> master blocked again
  fs.writeFileSync(previewFile, 'fake-mp4-v2');
  assert.throws(
    () => assertMasterRenderAllowed(approvedState, hashFileIfExists(previewFile)),
    /preview has changed since approval/,
  );

  // Ready-to-publish package check
  const pub = generatePublishPackage({
    root: scratchRoot,
    projectDir: projDir,
    outDir,
    brief,
    sourceLedger: srcLedger,
    visualRegistry,
    audioRegistry,
    durationSec: 3,
    productionState: approvedState,
  });
  assert.equal(pub.metadata.autoUpload, false);
  assert.equal(pub.metadata.masterRenderApproved, true);
  assert.ok(fs.existsSync(path.join(pub.packageDir, 'subtitles.srt')));
  assert.ok(fs.existsSync(path.join(pub.packageDir, 'credits-and-licenses.md')));

  // Batch queue fault isolation & resume
  const qPath = path.join(scratchRoot, 'queue.json');
  enqueueProject({ root: scratchRoot, queuePath: qPath, projectDir: 'projects/item-bad' });
  enqueueProject({ root: scratchRoot, queuePath: qPath, projectDir: 'projects/item-good' });

  let failFirst = true;
  const ran: string[] = [];
  const q1 = await processBatchQueue({
    root: scratchRoot,
    queuePath: qPath,
    executor: async (item) => {
      ran.push(item.projectId);
      if (item.projectId === 'item-bad' && failFirst) {
        failFirst = false;
        throw new Error('Simulated render crash');
      }
      return { status: 'awaiting-approval' };
    },
  });
  assert.deepEqual(ran, ['item-bad', 'item-good']);
  assert.equal(q1.items[0].status, 'failed');
  assert.equal(q1.items[1].status, 'awaiting-approval');
  assert.equal(q1.maxGpuConcurrency, 1);
  assert.equal(q1.autoUpload, false);

  // Resume retries item-bad and skips already awaiting-approval item-good
  const ran2: string[] = [];
  const q2 = await processBatchQueue({
    root: scratchRoot,
    queuePath: qPath,
    resume: true,
    executor: async (item) => {
      ran2.push(item.projectId);
      return { status: 'awaiting-approval' };
    },
  });
  assert.deepEqual(ran2, ['item-bad']);
  assert.equal(q2.items[0].status, 'awaiting-approval');
});

test('Token telemetry computes uncachedInputTokens and does not double-count reasoningOutputTokens', (t) => {
  const scratchJsonl = path.join(root, '.cache/test-phase10-usage.jsonl');
  t.after(() => fs.rmSync(scratchJsonl, { force: true }));
  fs.mkdirSync(path.dirname(scratchJsonl), { recursive: true });
  fs.writeFileSync(
    scratchJsonl,
    [
      JSON.stringify({
        type: 'turn.completed',
        usage: { input_tokens: 1000, cached_input_tokens: 800, output_tokens: 120, reasoning_output_tokens: 45 },
      }),
      JSON.stringify({
        type: 'turn.completed',
        usage: { input_tokens: 500, cached_input_tokens: 400, output_tokens: 80, reasoning_output_tokens: 25 },
      }),
    ].join('\n'),
  );
  const res = parseCodexJsonlUsage(scratchJsonl);
  assert.equal(res.turnCount, 2);
  assert.equal(res.inputTokens, 1500);
  assert.equal(res.cachedInputTokens, 1200);
  assert.equal(res.uncachedInputTokens, 300);
  assert.equal(res.outputTokens, 200);
  assert.equal(res.reasoningOutputTokens, 70);
});
