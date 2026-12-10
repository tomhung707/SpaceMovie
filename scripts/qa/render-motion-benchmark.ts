import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { buildVideoContactSheet } from '../../src/production/contact-sheet.ts';
import { stageEpisodePublicDir } from '../../src/production/pipeline.ts';
import { runLevel3MotionTrajectoryQa, runLevel4ScientificVisualQa, runLevel5PacingAndDirectorQa, runLevel7CreativeQaRubric, runUnifiedTenLevelQa, type ComprehensionQuestion } from '../../src/qa/advanced-qa.ts';
import { runRenderedMotionQa } from '../../src/qa/rendered-motion-qa.ts';
import { ClaimLedgerSchema, SourceLedgerSchema } from '../../src/qa/space-explainer-qa.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';

const DEFAULT_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const [, , projectRelDir, outVideoRel, scaleArg, qaOnlyFlag] = process.argv;
if (!projectRelDir || !outVideoRel) {
  console.error('Usage: node scripts/qa/render-motion-benchmark.ts <projectDir> <outVideoPath> [scale=0.5] [--qa-only]');
  process.exit(2);
}
const qaOnly = qaOnlyFlag === '--qa-only' || process.argv.includes('--qa-only');

const root = process.cwd();
const projectDir = path.resolve(root, projectRelDir);
const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(projectDir, 'brief.json'), 'utf8')));
const scale = scaleArg ? Number(scaleArg) : 0.5;
const outVideoPath = path.resolve(root, outVideoRel);
const outDir = path.dirname(outVideoPath);
fs.mkdirSync(outDir, { recursive: true });

const visualRegistry = VisualRegistrySchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')));
const audioRegistry = AudioRegistrySchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')));

const voPath = path.join(projectDir, 'vo.manifest.json');
const voManifest = fs.existsSync(voPath)
  ? VoManifestSchema.parse(JSON.parse(fs.readFileSync(voPath, 'utf8')))
  : undefined;

const t0 = performance.now();
const sb = buildStoryboard(brief, voManifest);
const tl = compileTimeline(sb, {
  contactExtractor: extractMotionContacts,
  visualRegistry,
  audioRegistry,
});

fs.writeFileSync(path.join(projectDir, 'storyboard.json'), `${JSON.stringify(sb, null, 2)}\n`, 'utf8');
fs.writeFileSync(path.join(projectDir, 'timeline.json'), `${JSON.stringify(tl, null, 2)}\n`, 'utf8');
fs.writeFileSync(path.join(outDir, 'timeline.json'), `${JSON.stringify(tl, null, 2)}\n`, 'utf8');

const audioMasterWav = path.join(root, 'public/audio', brief.id, 'master.wav');
const audioMasterM4a = path.join(outDir, 'master-audio.m4a');
const repeatMixWav = path.join(outDir, 'master-repeat.wav');
const stemsDir = path.join(outDir, 'stems');
const subtitlesBase = path.join(outDir, 'subtitles');
fs.mkdirSync(path.dirname(audioMasterWav), { recursive: true });

const timelinePath = path.join(projectDir, 'timeline.json');
execFileSync(process.execPath, [path.join(root, 'scripts/audio/mix-cinematic.ts'), timelinePath, repeatMixWav], {
  cwd: root,
  encoding: 'utf8',
  windowsHide: true,
});

const mixArgs = [
  path.join(root, 'scripts/audio/mix-cinematic.ts'),
  timelinePath,
  audioMasterWav,
  '--aac',
  audioMasterM4a,
  '--stems',
  stemsDir,
  '--subtitles',
  subtitlesBase,
  '--repeat-mix',
  repeatMixWav,
];
if (voManifest) mixArgs.push('--manifest', voPath);
execFileSync(process.execPath, mixArgs, { cwd: root, encoding: 'utf8', windowsHide: true });

const propsPath = path.join(outDir, 'render-props.json');
fs.writeFileSync(propsPath, `${JSON.stringify({ timeline: tl, masterAudioPath: `audio/${brief.id}/master.wav` }, null, 2)}\n`, 'utf8');

let renderWallMs = 0;
if (!qaOnly || !fs.existsSync(outVideoPath)) {
  const stagedPublicDir = stageEpisodePublicDir(root, brief.id, outDir);
  const remotionBin = path.join(root, 'node_modules/@remotion/cli/remotion-cli.js');
  const renderArgs = [
    remotionBin,
    'render',
    'src/index.ts',
    'Demo',
    outVideoPath,
    '--props',
    propsPath,
    '--public-dir',
    stagedPublicDir,
    `--scale=${scale}`,
    '--concurrency=3',
  ];
  if (fs.existsSync(DEFAULT_CHROME)) renderArgs.push('--browser-executable', DEFAULT_CHROME);

  const tRender0 = performance.now();
  execFileSync(process.execPath, renderArgs, { cwd: root, stdio: 'inherit' });
  renderWallMs = Math.round(performance.now() - tRender0);

  const contactSheetPath = path.join(outDir, 'contact-sheet.webp');
  buildVideoContactSheet({ root, timeline: tl, videoPath: outVideoPath, outSheetPath: contactSheetPath });
}
const contactSheetPath = path.join(outDir, 'contact-sheet.webp');

const motionQa = runRenderedMotionQa({
  timeline: tl,
  videoPath: outVideoPath,
  outDir: path.join(outDir, 'motion-qa'),
  rootDir: root,
  sampleFps: 6,
});

const l3 = runLevel3MotionTrajectoryQa({ timeline: tl, requireActiveCamera: true });
const srcPath = path.join(projectDir, 'source-ledger.json');
const clmPath = path.join(projectDir, 'claim-ledger.json');
const sourceLedger = fs.existsSync(srcPath) ? SourceLedgerSchema.parse(JSON.parse(fs.readFileSync(srcPath, 'utf8'))) : undefined;
const claimLedger = fs.existsSync(clmPath) ? ClaimLedgerSchema.parse(JSON.parse(fs.readFileSync(clmPath, 'utf8'))) : undefined;
const l4 = runLevel4ScientificVisualQa({ brief, storyboard: sb, timeline: tl, visualRegistry, audioRegistry, sourceLedger, claimLedger, voManifest });
const l5 = runLevel5PacingAndDirectorQa({ brief, timeline: tl, voManifest });
const l7 = runLevel7CreativeQaRubric({ timeline: tl, level3: l3, level4: l4, level5: l5, hardGatesFailed: motionQa.report.status === 'FAIL' });

let unifiedStatus: string | undefined;
if (sourceLedger && claimLedger) {
  const advChromeOut = path.join(outDir, 'rendered-visual-qa.json');
  execFileSync(
    process.execPath,
    [path.join(root, 'scripts/qa/run-advanced-visual-qa.mjs'), timelinePath, advChromeOut, '--step-frames=3', '--no-fail-exit'],
    { cwd: root, encoding: 'utf8', windowsHide: true },
  );
  const chromeJson = JSON.parse(fs.readFileSync(advChromeOut, 'utf8'));
  const qPath = path.join(projectDir, 'comprehension-questions.json');
  const questions: ComprehensionQuestion[] | undefined = fs.existsSync(qPath)
    ? (() => {
        const parsed = JSON.parse(fs.readFileSync(qPath, 'utf8'));
        return Array.isArray(parsed) ? parsed : parsed.questions;
      })()
    : undefined;

  const unified = await runUnifiedTenLevelQa({
    brief,
    storyboard: sb,
    timeline: tl,
    visualRegistry,
    audioRegistry,
    sourceLedger,
    claimLedger,
    voManifest,
    renderedVisualQa: {
      status: chromeJson.passed ? 'PASS' : 'FAIL',
      details: chromeJson.passed
        ? [`Chrome L2/L3 QA PASS across 540x960 (${chromeJson.viewports.preview540.samplingCoveragePct}%) & 720x1280 (${chromeJson.viewports.preview720.samplingCoveragePct}%).`]
        : [`Chrome QA FAIL: ${(chromeJson.errorCodes ?? []).join(', ')}`],
    },
    renderedMotionQa: {
      status: motionQa.report.status,
      details: motionQa.report.issues.length > 0
        ? motionQa.report.issues.map((i) => `[${i.code}] ${i.message}`)
        : [`Rendered motion PASS: camCoverage=${motionQa.report.metrics.cameraMotionCoveragePct}%, maxDwell=${motionQa.report.metrics.maxUnintendedStaticDwellSec}s, subjFlow=${motionQa.report.metrics.meanSubjectFlowPx}px.`],
    },
    renderedEvidence: chromeJson.viewports?.preview540 ?? null,
    audioMasterPath: audioMasterWav,
    audioStemsDir: stemsDir,
    repeatMixPath: repeatMixWav,
    comprehensionQuestions: questions,
    requireHumanApproval: true,
  });
  unifiedStatus = unified.overallStatus;
  fs.writeFileSync(path.join(outDir, 'unified-qa-report.json'), `${JSON.stringify(unified, null, 2)}\n`, 'utf8');
}

const totalWallMs = Math.round(performance.now() - t0);
const summary = {
  briefId: brief.id,
  videoPath: outVideoPath,
  contactSheetPath,
  durationSec: Number((tl.totalDurationMs / 1000).toFixed(2)),
  renderWallSec: Number((renderWallMs / 1000).toFixed(2)),
  totalWallSec: Number((totalWallMs / 1000).toFixed(2)),
  motionQaStatus: motionQa.report.status,
  motionQaErrorCodes: motionQa.report.errorCodes,
  motionMetrics: motionQa.report.metrics,
  creativeScore: l7.totalScore,
  creativeCameraScore: l7.items.find((i) => i.id === 'camera-transitions')?.score,
  ...(unifiedStatus ? { unifiedStatus } : {}),
};
fs.writeFileSync(path.join(outDir, 'benchmark-summary.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(summary, null, 2));
