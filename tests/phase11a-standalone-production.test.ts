import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { BriefSchema } from '../contracts/brief.schema.ts';
import { ProductionModeSchema } from '../contracts/memory.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import {
  DEFAULT_PRODUCTION_VISIBILITY_POLICY,
  isTextCueVisible,
  shouldRenderNotToScaleLabel,
} from '../contracts/visibility.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { checkTopicDuplication, loadStudioMemory } from '../src/memory/studio-memory.ts';
import {
  canSkipStage,
  loadOrCreateProductionState,
  recordStageCompletion,
  recordStageFailure,
  saveProductionState,
} from '../src/production/checkpoint.ts';
import { assertMasterRenderAllowed, initProject, renderProjectMaster } from '../src/production/pipeline.ts';
import { generatePublishPackage } from '../src/production/publish-package.ts';
import { runSemanticVisualQa, SEMANTIC_QA_ERROR_CODES } from '../src/qa/semantic-visual-qa.ts';
import { SourceLedgerSchema } from '../src/qa/space-explainer-qa.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

const root = process.cwd();
const cliPath = path.join(root, 'scripts/production/studio-cli.ts');
const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
);
const audioRegistry = AudioRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
);

function runCli(args: string[], cwd = root): string {
  return execFileSync(process.execPath, [cliPath, ...args], {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
  });
}

test('01. Master Skill SKILL.md follows Codex skill frontmatter and standalone guardrails', () => {
  const skillPath = path.join(root, '.agents/skills/tomhung-production/SKILL.md');
  assert.ok(fs.existsSync(skillPath));
  const raw = fs.readFileSync(skillPath, 'utf8');
  const lines = raw.split(/\r?\n/);
  assert.ok(lines.length <= 200, `Expected <= 200 lines in SKILL.md, got ${lines.length}`);
  assert.match(raw, /^---\r?\nname: tomhung-production\r?\ndescription:/);
  assert.ok(raw.includes('src/') && raw.includes('contracts/'));
  assert.ok(raw.includes('HUMAN_REVIEW_PENDING'));
});

test('02. Root AGENTS.md captures standalone TomHung rules, Clean Visual rule, and npm.cmd commands', () => {
  const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  assert.ok(agents.includes('tomhung-production'));
  assert.ok(agents.includes('Video TomHưng phải có hình ảnh sạch, chuyên nghiệp.'));
  assert.ok(agents.includes('npm.cmd'));
});

test('03. Required standalone sub-skills exist across skills/ directory', () => {
  const required = [
    'content-strategy',
    'science-research',
    'science-explainer-script',
    'script-critic',
    'storyboard',
    'visual-direction',
    'pacing-and-editing',
    'composition',
    'kinetic-typography',
    'voice-production',
    'creative-review',
    'scientific-visual-qa',
    'youtube-publishing',
  ];
  for (const name of required) {
    const p = path.join(root, 'skills', name, 'SKILL.md');
    assert.ok(fs.existsSync(p), `Missing canonical sub-skill ${p}`);
  }
});

test('04. Studio memory bundle parses cleanly and preserves candidate status', () => {
  const memory = loadStudioMemory(root);
  assert.equal(memory.brand.hostCharacter.id, 'tomhung-cosmic-v1');
  assert.equal(memory.brand.hostCharacter.status, 'candidate');
  assert.ok(memory.brand.hostCharacter.forbiddenDesignMutations.length >= 3);
  assert.equal(memory.defaults.language, 'vi');
  assert.equal(memory.defaults.width, 1080);
  assert.equal(memory.defaults.height, 1920);
});

test('05. Brand memory and creative preferences lock 18 production lessons and verbatim Clean Visual rule', () => {
  const memory = loadStudioMemory(root);
  assert.ok(memory.preferences.productionLessons.length >= 18);
  assert.ok(
    memory.preferences.cleanVisualRuleVerbatim.includes(
      'Không hiển thị nguồn tham khảo, chú thích kỹ thuật hoặc debug text trực tiếp trên video theo mặc định',
    ),
  );
  assert.equal(memory.preferences.visibilityDefaults.showSourceAttribution, false);
  assert.equal(memory.preferences.visibilityDefaults.showTechnicalAnnotations, false);
  assert.equal(memory.preferences.visibilityDefaults.showDebugOverlay, false);
  assert.equal(memory.preferences.visibilityDefaults.showSubtitles, true);
});

test('06. Topic duplication checker detects known Phase 10 topics and clears fresh topics', () => {
  const memory = loadStudioMemory(root);
  const dupBlackHole = checkTopicDuplication('Nếu bạn rơi vào hố đen thì sao?', memory.topicHistory);
  assert.equal(dupBlackHole.duplicate, true);
  assert.ok(dupBlackHole.exactMatch);

  const novel = checkTopicDuplication('Điều gì xảy ra nếu Trái Đất ngừng quay?', memory.topicHistory);
  assert.equal(novel.duplicate, false);
});

test('07. initProject creates Clean Visual cosmic-motion-v1 project skeleton and comprehension questions', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p11a-init-'));
  try {
    const res = initProject({
      root: tmp,
      projectDir: 'projects/cosmic-earth-spin',
      topic: 'Điều gì xảy ra nếu Trái Đất ngừng quay?',
      mode: 'quality',
    });
    assert.ok(res.createdFiles.some((f) => f.endsWith('comprehension-questions.json')));
    assert.ok(res.createdFiles.some((f) => f.endsWith('production-state.json')));
    const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(tmp, 'projects/cosmic-earth-spin/brief.json'), 'utf8')));
    assert.equal(brief.style, 'cosmic-motion-v1');
    assert.deepEqual(brief.visibilityPolicy, DEFAULT_PRODUCTION_VISIBILITY_POLICY);
    assert.equal(brief.shots[0].character, 'tomhung-cosmic-v1');
    const state = loadOrCreateProductionState(path.join(tmp, 'projects/cosmic-earth-spin'), 'cosmic-earth-spin');
    assert.equal(state.mode, 'quality');
    assert.equal(state.topic, 'Điều gì xảy ra nếu Trái Đất ngừng quay?');
    assert.ok((state.pendingStages ?? []).includes('preview'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('08. CLI --topic --mode=quality --init-only derives cosmic slug and warns about P02-P04 authoring', () => {
  const tmpSlugDir = path.join(root, '.cache/test-p11a-cli-init');
  fs.rmSync(tmpSlugDir, { recursive: true, force: true });
  fs.mkdirSync(tmpSlugDir, { recursive: true });
  try {
    const out = JSON.parse(
      runCli(['--topic=Sao Hoả có từ trường không?', '--project=.cache/test-p11a-cli-init/demo', '--mode=quality', '--init-only']),
    );
    assert.equal(out.mode, 'quality');
    assert.ok(String(out.nextStepWarning).includes('P02-P04'));
    assert.ok(fs.existsSync(path.join(tmpSlugDir, 'demo/brief.json')));
    assert.ok(fs.existsSync(path.join(tmpSlugDir, 'demo/comprehension-questions.json')));
  } finally {
    fs.rmSync(tmpSlugDir, { recursive: true, force: true });
  }
});

test('09. CLI --dry-run plans stages cleanly, checks duplication, and creates zero files', () => {
  const nonexistent = '.cache/test-p11a-dry-run-must-not-exist';
  fs.rmSync(path.join(root, nonexistent), { recursive: true, force: true });
  const out = JSON.parse(
    runCli([`--project=${nonexistent}`, '--topic=Nếu bạn rơi vào hố đen thì sao?', '--mode=premium', '--dry-run']),
  );
  assert.equal(out.dryRun, true);
  assert.equal(out.mode, 'premium');
  assert.equal(out.masterRenderAllowed, false);
  assert.equal(out.duplicationWarning?.duplicate, true);
  assert.ok(Array.isArray(out.plannedStages) && out.plannedStages.includes('GATE:HUMAN_REVIEW_PENDING(no-1080p-master)'));
  assert.equal(fs.existsSync(path.join(root, nonexistent)), false);
});

test('10. CLI --status reports uninitialized and initialized project checkpoints accurately', () => {
  const uninit = JSON.parse(runCli(['--status', '--project=.cache/nonexistent-p11a-project']));
  assert.equal(uninit.initialized, false);
  assert.equal(uninit.status, 'not-initialized');

  const tmpDir = path.join(root, '.cache/test-p11a-status');
  fs.rmSync(tmpDir, { recursive: true, force: true });
  try {
    initProject({ root, projectDir: '.cache/test-p11a-status', topic: 'Test Status Topic', mode: 'fast' });
    const initialized = JSON.parse(runCli(['--status', '--project=.cache/test-p11a-status']));
    assert.equal(initialized.initialized, true);
    assert.equal(initialized.mode, 'fast');
    assert.equal(initialized.approvalStatus, 'pending');
    assert.ok(initialized.runtimeLock?.version);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('11. Checkpoint canSkipStage preserves completed stage hashes and invalidates on hash mismatch', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p11a-skip-'));
  try {
    const outFile = path.join(tmp, 'out.json');
    fs.writeFileSync(outFile, '{"ok":true}', 'utf8');
    const state = loadOrCreateProductionState(tmp, 'skip-demo');
    state.pendingStages = ['validate', 'speech'];
    recordStageCompletion(state, 'validate', {
      inputHash: 'hash-v1',
      wallMs: 12,
      cacheStatus: 'miss',
      outputs: ['out.json'],
    });
    saveProductionState(tmp, state);
    assert.equal(canSkipStage(state, 'validate', 'hash-v1', tmp), true);
    assert.equal(canSkipStage(state, 'validate', 'hash-v2', tmp), false);
    assert.ok(!state.pendingStages?.includes('validate'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('12. recordStageFailure marks failed stage, error message, and updates status', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p11a-fail-'));
  try {
    const state = loadOrCreateProductionState(tmp, 'fail-demo');
    recordStageFailure(state, 'speech', 'VieNeu TTS process timed out');
    saveProductionState(tmp, state);
    const reloaded = loadOrCreateProductionState(tmp, 'fail-demo');
    assert.equal(reloaded.status, 'failed');
    assert.equal(reloaded.lastError, 'VieNeu TTS process timed out');
    assert.equal(reloaded.stages.speech?.status, 'failed');
    assert.ok(reloaded.failedStages?.includes('speech'));

    recordStageCompletion(reloaded, 'speech', {
      inputHash: 'ok-hash',
      wallMs: 50,
      cacheStatus: 'miss',
      outputs: [],
    });
    assert.equal(reloaded.stages.speech?.status, 'completed');
    assert.equal(reloaded.failedStages?.includes('speech'), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('13. Production modes schema validates fast, quality, and premium only', () => {
  assert.equal(ProductionModeSchema.parse('fast'), 'fast');
  assert.equal(ProductionModeSchema.parse('quality'), 'quality');
  assert.equal(ProductionModeSchema.parse('premium'), 'premium');
  assert.throws(() => ProductionModeSchema.parse('turbo-paid-api'));
});

test('14. Human approval gate blocks 1080p master render before explicit user approval and on drift', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p11a-gate-'));
  try {
    initProject({ root: tmp, projectDir: 'proj', topic: 'Gate Test', mode: 'quality' });
    assert.throws(() => renderProjectMaster({ root: tmp, projectDir: 'proj' }), /Master render blocked/);

    const state = loadOrCreateProductionState(path.join(tmp, 'proj'), 'proj');
    state.approval.status = 'approved';
    state.approval.previewHash = 'prev-123';
    state.approval.briefHash = 'brief-123';
    state.approval.runtimeVersion = 'cosmic-motion-1.2.0';
    assert.throws(() => assertMasterRenderAllowed(state, 'prev-CHANGED', 'brief-123', 'cosmic-motion-1.2.0'), /preview has changed/);
    assert.throws(() => assertMasterRenderAllowed(state, 'prev-123', 'brief-CHANGED', 'cosmic-motion-1.2.0'), /brief has changed/);
    assert.throws(() => assertMasterRenderAllowed(state, 'prev-123', 'brief-123', 'cosmic-motion-9.9.9'), /runtime version changed/);
    assert.doesNotThrow(() => assertMasterRenderAllowed(state, 'prev-123', 'brief-123', 'cosmic-motion-1.2.0'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('15. Clean Visual visibility policy blocks NOAA/source/tech/debug cues while keeping required credits & disclaimers', () => {
  assert.equal(isTextCueVisible({ role: 'source-attribution', text: 'Nguồn NASA' }, DEFAULT_PRODUCTION_VISIBILITY_POLICY), false);
  assert.equal(isTextCueVisible({ role: 'technical-annotation', text: 'Evidence note' }, DEFAULT_PRODUCTION_VISIBILITY_POLICY), false);
  assert.equal(isTextCueVisible({ role: 'debug-overlay', text: 'FPS: 30' }, DEFAULT_PRODUCTION_VISIBILITY_POLICY), false);
  assert.equal(isTextCueVisible({ role: 'scientific-label', text: '6.371 km' }, DEFAULT_PRODUCTION_VISIBILITY_POLICY), true);
  assert.equal(
    isTextCueVisible({ role: 'source-attribution', text: 'CC-BY Attribution', licenseAttributionRequired: true }, DEFAULT_PRODUCTION_VISIBILITY_POLICY),
    true,
  );
  assert.equal(shouldRenderNotToScaleLabel('Sơ đồ hóa tổng hợp đáy biển NOAA', DEFAULT_PRODUCTION_VISIBILITY_POLICY), false);
  assert.equal(shouldRenderNotToScaleLabel('Không theo tỉ lệ thật', DEFAULT_PRODUCTION_VISIBILITY_POLICY), false);
  assert.equal(shouldRenderNotToScaleLabel('Sơ đồ không theo tỉ lệ', DEFAULT_PRODUCTION_VISIBILITY_POLICY), false);
  assert.equal(
    shouldRenderNotToScaleLabel('Không theo tỉ lệ thật', {
      ...DEFAULT_PRODUCTION_VISIBILITY_POLICY,
      showScaleDisclaimerWhenRequired: true,
    }),
    true,
  );
});

test('16. Semantic Visual QA catches production Clean Visual policy violations and approves clean timelines', () => {
  const cleanBrief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'sem-clean-test',
    title: 'Clean Semantic',
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 5,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    captionMode: 'karaoke',
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 52,
      color: '#FFF6E8',
      highlight: '#FFD42A',
      outline: '#061821',
      outlineWidth: 8,
      safeZone: 'mobile-9x16',
    },
    visibilityPolicy: DEFAULT_PRODUCTION_VISIBILITY_POLICY,
    motionTimeline: {
      runtimeVersion: 'cosmic-motion-1.2.0',
      visualExplanationPlan: {
        schemaVersion: '1.0',
        briefId: 'sem-clean-test',
        centralQuestion: 'Trái Đất có nóng không?',
        beats: [
          {
            beatId: 'b1',
            shotId: 's01',
            narration: 'Trái Đất nhận bức xạ Mặt Trời.',
            scientificClaim: 'Năng lượng Mặt Trời làm ấm Trái Đất.',
            viewerQuestion: 'Vì sao Trái Đất ấm?',
            visualEvidence: 'Mặt Trời và Trái Đất.',
            subject: 'earth',
            subjectAction: 'Quay quanh Mặt Trời.',
            hostAction: 'Ẩn host.',
            hostPresence: 'offscreen',
            cameraIntent: 'Khung toàn cảnh.',
            compositionFamily: 'fullscreen-science-viz',
            transitionMotivation: 'Mở đầu.',
            expectedViewerTakeaway: 'Trái Đất ấm nhờ bức xạ.',
            sourceReference: 'NASA Science',
            requiredVisualKinds: ['earth'],
          },
        ],
      },
      sharedObjects: [],
    },
    shots: [
      {
        id: 's01',
        durationFrames: 90,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'orbit',
        expression: 'focused',
        camera: 'static',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        motionScene: {
          sceneGroupId: 'sg1',
          compositionFamily: 'fullscreen-science-viz',
          objects: [{ id: 'earth', kind: 'earth', isHero: true, position: { x: 540, y: 780 }, baseRadius: 190 }],
          textCues: [{ id: 't1', role: 'scientific-label', text: 'Trái Đất', x: 540, y: 260, fontSize: 46, startFrame: 0, endFrame: 85 }],
        },
      },
    ],
  });

  const cleanTimeline = compileTimeline(buildStoryboard(cleanBrief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const okQa = runSemanticVisualQa({ brief: cleanBrief, timeline: cleanTimeline });
  assert.equal(okQa.status, 'PASS');

  const pollutedBrief = BriefSchema.parse({
    ...cleanBrief,
    visibilityPolicy: { ...DEFAULT_PRODUCTION_VISIBILITY_POLICY, showTechnicalAnnotations: true },
  });
  const pollutedTimeline = compileTimeline(buildStoryboard(pollutedBrief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const failQa = runSemanticVisualQa({ brief: pollutedBrief, timeline: pollutedTimeline });
  assert.equal(failQa.status, 'FAIL');
  assert.ok(failQa.errorCodes.includes(SEMANTIC_QA_ERROR_CODES.CLEAN_VISUAL_VIOLATION));
});

test('17. Publish package emits source-credits.md, titles.json, hashtags.txt, and keeps autoUpload false', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p11a-pub-'));
  try {
    const proj = path.join(dir, 'project');
    const out = path.join(dir, 'out');
    fs.mkdirSync(proj, { recursive: true });
    fs.mkdirSync(out, { recursive: true });
    const brief = BriefSchema.parse({
      schemaVersion: '2.0',
      id: 'pub-demo',
      title: 'Nếu Trái Đất ngừng quay thì sao?',
      width: 1080,
      height: 1920,
      fps: 30,
      seed: 1,
      style: 'cosmic-motion-v1',
      timingSource: 'synthetic',
      captionMode: 'karaoke',
      caption: {
        fontFamily: 'Segoe UI, Arial, sans-serif',
        fontSize: 52,
        color: '#FFF6E8',
        highlight: '#FFD42A',
        outline: '#061821',
        outlineWidth: 8,
        safeZone: 'mobile-9x16',
      },
      shots: [{ id: 's01', durationFrames: 60, background: 'deep-space', character: 'tomhung-cosmic-v1', motion: 'orbit', expression: 'happy', camera: 'static', transitionIn: { type: 'cut', overlapFrames: 0 } }],
    });
    const sourceLedger = SourceLedgerSchema.parse({
      schemaVersion: '1.0',
      projectId: 'pub-demo',
      verifiedAt: '2026-12-10',
      sources: [{ id: 'S1', publisher: 'NASA', title: 'Earth Rotation', url: 'https://science.nasa.gov/earth/', httpStatus: 200, factsSupported: ['Rotation'] }],
    });
    const result = generatePublishPackage({
      root,
      projectDir: proj,
      outDir: out,
      brief,
      sourceLedger,
      visualRegistry,
      audioRegistry,
      durationSec: 50,
      productionState: loadOrCreateProductionState(proj, brief.id),
    });
    assert.equal(result.metadata.autoUpload, false);
    assert.ok(fs.existsSync(path.join(proj, 'publish-package/source-credits.md')));
    assert.ok(fs.existsSync(path.join(proj, 'publish-package/titles.json')));
    assert.ok(fs.existsSync(path.join(proj, 'publish-package/hashtags.txt')));
    assert.ok(fs.existsSync(path.join(proj, 'publish-package/production-report.json')));
    const titles = JSON.parse(fs.readFileSync(path.join(proj, 'publish-package/titles.json'), 'utf8'));
    assert.equal(titles.suggestions.length, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('18. Runtime guardrails preserve no-quota-auto-switch and no-nested-worker standalone instructions', () => {
  const runnerConfig = fs.readFileSync(path.join(root, 'src/runner/config.ts'), 'utf8');
  assert.ok(!runnerConfig.includes('switchAccountOnQuota'), 'Must never auto-switch accounts on quota');
  const skill = fs.readFileSync(path.join(root, '.agents/skills/tomhung-production/SKILL.md'), 'utf8');
  assert.ok(skill.includes('never') && skill.includes('src/runner/'));
});
