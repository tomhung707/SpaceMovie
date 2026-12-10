import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { synthesizeProjectSpeech } from '../../src/production/pipeline.ts';
import { runUnifiedTenLevelQa, type ComprehensionQuestion } from '../../src/qa/advanced-qa.ts';
import { ClaimLedgerSchema, SourceLedgerSchema } from '../../src/qa/space-explainer-qa.ts';
import type { UnifiedQaStatus } from '../../src/qa/unified-qa.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';

function flag(prefix: string): string | undefined {
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

const projectArg = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? flag('--project=');
if (!projectArg) {
  console.error(
    'Usage: node scripts/qa/run-phase10d-benchmark.ts <projectDir> [--scale=0.5] [--out-video=...] [--skip-audio] [--smoke-16x9] [--force]',
  );
  process.exit(2);
}

const root = process.cwd();
const projectDir = path.resolve(root, projectArg);
const scale = flag('--scale=') ?? '0.5';
const skipAudio = process.argv.includes('--skip-audio');
const smoke16x9 = process.argv.includes('--smoke-16x9');
const force = process.argv.includes('--force');

const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(projectDir, 'brief.json'), 'utf8')));
const outDir = path.join(root, 'out', brief.id);
const publicAudioDir = path.join(root, 'public/audio', brief.id);
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(publicAudioDir, { recursive: true });

const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
);
const audioRegistry = AudioRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
);

const tPipeline0 = performance.now();
let ttsStats = { cacheStatus: 'n/a', synthCacheHits: 0, alignCacheHits: 0, wallMs: 0 };
let voManifest;
const voManifestPath = path.join(projectDir, 'vo.manifest.json');
if (fs.existsSync(voManifestPath) && !force) {
  voManifest = VoManifestSchema.parse(JSON.parse(fs.readFileSync(voManifestPath, 'utf8')));
  ttsStats = {
    cacheStatus: 'reused-manifest',
    synthCacheHits: voManifest.utterances.length,
    alignCacheHits: voManifest.utterances.length,
    wallMs: 0,
  };
} else if (brief.shots.some((s) => Boolean(s.dialogueText))) {
  const res = await synthesizeProjectSpeech({ root, projectDir: path.relative(root, projectDir), force });
  voManifest = res.manifest;
  ttsStats = {
    cacheStatus: res.cacheStatus,
    synthCacheHits: res.synthCacheHits,
    alignCacheHits: res.alignCacheHits,
    wallMs: Math.round(res.wallMs),
  };
}

// Compile storyboard & timeline
const tCompile0 = performance.now();
const storyboard = buildStoryboard(brief, voManifest);
const storyboardJson = `${JSON.stringify(storyboard, null, 2)}\n`;
fs.writeFileSync(path.join(projectDir, 'storyboard.json'), storyboardJson, 'utf8');
fs.writeFileSync(path.join(outDir, 'storyboard.json'), storyboardJson, 'utf8');

const timeline = compileTimeline(storyboard, {
  contactExtractor: extractMotionContacts,
  visualRegistry,
  audioRegistry,
});
const timelinePath = path.join(projectDir, 'timeline.json');
const timelineJson = `${JSON.stringify(timeline, null, 2)}\n`;
fs.writeFileSync(timelinePath, timelineJson, 'utf8');
fs.writeFileSync(path.join(outDir, 'timeline.json'), timelineJson, 'utf8');
const compileTimeMs = Math.round(performance.now() - tCompile0);

if (timeline.motionTimeline?.creativeDirectionPlan) {
  const dirJson = `${JSON.stringify(timeline.motionTimeline.creativeDirectionPlan, null, 2)}\n`;
  fs.writeFileSync(path.join(projectDir, 'visual-direction-plan.json'), dirJson, 'utf8');
  fs.writeFileSync(path.join(outDir, 'visual-direction-plan.json'), dirJson, 'utf8');
}
if (timeline.motionTimeline?.visualExplanationPlan) {
  const expJson = `${JSON.stringify(timeline.motionTimeline.visualExplanationPlan, null, 2)}\n`;
  fs.writeFileSync(path.join(projectDir, 'visual-explanation-plan.json'), expJson, 'utf8');
  fs.writeFileSync(path.join(outDir, 'visual-explanation-plan.json'), expJson, 'utf8');
}

// Audio mix (repeat-mix check + common-origin stems + manifest pronunciation + SFX sync)
const audioMasterWav = path.join(publicAudioDir, 'master.wav');
const repeatMixWav = path.join(outDir, 'master-repeat.wav');
const audioMasterM4a = path.join(outDir, 'master-audio.m4a');
const mixReportPath = path.join(outDir, 'mix-report.json');
const stemsDir = path.join(outDir, 'stems');
const srtPrefix = path.join(outDir, 'subtitles');
const propsPath = path.join(outDir, 'render-props.json');

let mixWallMs = 0;
if (!skipAudio || !fs.existsSync(audioMasterWav) || !fs.existsSync(repeatMixWav) || !fs.existsSync(stemsDir)) {
  const tMix0 = performance.now();
  execFileSync(
    process.execPath,
    [path.join(root, 'scripts/audio/mix-cinematic.ts'), timelinePath, repeatMixWav],
    { encoding: 'utf8', windowsHide: true },
  );
  const mixArgs = [
    path.join(root, 'scripts/audio/mix-cinematic.ts'),
    timelinePath,
    audioMasterWav,
    '--aac',
    audioMasterM4a,
    '--stems',
    stemsDir,
    '--subtitles',
    srtPrefix,
    '--repeat-mix',
    repeatMixWav,
  ];
  if (fs.existsSync(voManifestPath)) {
    mixArgs.push('--manifest', voManifestPath);
  }
  const mixOut = execFileSync(process.execPath, mixArgs, { encoding: 'utf8', windowsHide: true });
  mixWallMs = Math.round(performance.now() - tMix0);
  fs.writeFileSync(mixReportPath, mixOut, 'utf8');
}

fs.writeFileSync(
  propsPath,
  `${JSON.stringify({ timeline, masterAudioPath: `audio/${brief.id}/master.wav` }, null, 2)}\n`,
  'utf8',
);

// Render video preview via Remotion CLI
const videoOut = flag('--out-video=')
  ? path.resolve(root, flag('--out-video=')!)
  : path.join(outDir, 'preview.mp4');
fs.mkdirSync(path.dirname(videoOut), { recursive: true });

const tRender0 = performance.now();
const remotionBin = path.join(root, 'node_modules/@remotion/cli/remotion-cli.js');
const chrome =
  process.env.REMOTION_CHROME_EXECUTABLE ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
execFileSync(
  process.execPath,
  [
    remotionBin,
    'render',
    'src/index.ts',
    'Demo',
    videoOut,
    `--props=${propsPath}`,
    `--scale=${scale}`,
    '--concurrency=4',
    `--browser-executable=${chrome}`,
    '--log=error',
  ],
  { stdio: 'inherit', windowsHide: true },
);
const renderWallMs = Math.round(performance.now() - tRender0);

// Generate 4x3 WebP contact sheet
const sheetOut = path.join(outDir, 'contact-sheet.webp');
const stepEvery = Math.max(12, Math.floor(timeline.totalFrames / 12));
execFileSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-i',
    videoOut,
    '-vf',
    `select=not(mod(n\\,${stepEvery})),scale=270:480,tile=4x3:padding=4:margin=4:color=0x09142B`,
    '-frames:v',
    '1',
    '-c:v',
    'libwebp',
    '-quality',
    '90',
    sheetOut,
  ],
  { stdio: 'inherit', windowsHide: true },
);

// Real Chrome L2/L3 + DOM visual-evidence audit
const advChromeOut = path.join(outDir, 'rendered-visual-qa.json');
let chromeStatus: UnifiedQaStatus = 'PASS_WITH_WARNINGS';
let chromeDetails: string[] = [];
let renderedEvidence = null;
try {
  execFileSync(
    process.execPath,
    [
      path.join(root, 'scripts/qa/run-advanced-visual-qa.mjs'),
      timelinePath,
      advChromeOut,
      '--step-frames=3',
      ...(smoke16x9 ? ['--smoke-16x9'] : []),
      '--no-fail-exit',
    ],
    { encoding: 'utf8', windowsHide: true },
  );
  const chromeJson = JSON.parse(fs.readFileSync(advChromeOut, 'utf8'));
  chromeStatus = chromeJson.passed ? 'PASS' : 'FAIL';
  chromeDetails = chromeJson.passed
    ? [
        `Chrome L2/L3 QA PASS across 540x960 (${chromeJson.viewports.preview540.samplingCoveragePct}% coverage) & 720x1280 (${chromeJson.viewports.preview720.samplingCoveragePct}% coverage).`,
      ]
    : [`Chrome QA FAIL: ${chromeJson.errorCodes.join(', ')}`];
  renderedEvidence = chromeJson.viewports?.preview540 ?? null;
} catch (err) {
  chromeStatus = 'FAIL';
  chromeDetails = [err instanceof Error ? err.message : String(err)];
}

const sourceLedgerPath = path.join(projectDir, 'source-ledger.json');
const claimLedgerPath = path.join(projectDir, 'claim-ledger.json');
const questionsPath = path.join(projectDir, 'comprehension-questions.json');
const sourceLedger = fs.existsSync(sourceLedgerPath)
  ? SourceLedgerSchema.parse(JSON.parse(fs.readFileSync(sourceLedgerPath, 'utf8')))
  : undefined;
const claimLedger = fs.existsSync(claimLedgerPath)
  ? ClaimLedgerSchema.parse(JSON.parse(fs.readFileSync(claimLedgerPath, 'utf8')))
  : undefined;
const comprehensionQuestions: ComprehensionQuestion[] | undefined = fs.existsSync(questionsPath)
  ? (() => {
      const parsedQ = JSON.parse(fs.readFileSync(questionsPath, 'utf8'));
      return Array.isArray(parsedQ) ? parsedQ : parsedQ.questions;
    })()
  : undefined;

const unifiedQa = await runUnifiedTenLevelQa({
  brief,
  storyboard,
  timeline,
  visualRegistry,
  audioRegistry,
  sourceLedger,
  claimLedger,
  voManifest,
  renderedVisualQa: { status: chromeStatus, details: chromeDetails },
  renderedEvidence,
  audioMasterPath: audioMasterWav,
  audioStemsDir: stemsDir,
  repeatMixPath: repeatMixWav,
  comprehensionQuestions,
  requireHumanApproval: true,
});

fs.writeFileSync(path.join(outDir, 'unified-qa-report.json'), `${JSON.stringify(unifiedQa, null, 2)}\n`, 'utf8');
fs.writeFileSync(
  path.join(outDir, 'semantic-visual-qa.json'),
  `${JSON.stringify(unifiedQa.semanticVisual, null, 2)}\n`,
  'utf8',
);
fs.writeFileSync(path.join(outDir, 'audio-qa-report.json'), `${JSON.stringify(unifiedQa.level6, null, 2)}\n`, 'utf8');

const benchmarkMeta = {
  briefId: brief.id,
  videoOut: path.relative(root, videoOut).replace(/\\/g, '/'),
  contactSheet: path.relative(root, sheetOut).replace(/\\/g, '/'),
  totalFrames: timeline.totalFrames,
  durationSec: Number((timeline.totalFrames / timeline.fps).toFixed(2)),
  scale,
  tts: ttsStats,
  compileTimeMs,
  mixWallMs,
  renderWallMs,
  totalWallMs: Math.round(performance.now() - tPipeline0),
  automatedStatus: unifiedQa.automatedStatus,
  overallStatus: unifiedQa.overallStatus,
  gates: unifiedQa.gates,
  creativeScore: unifiedQa.level7.totalScore,
  creativeBlockedByHardGate: unifiedQa.level7.blockedByHardGate,
  semanticVisualStatus: unifiedQa.semanticVisual.status,
  semanticErrorCodes: unifiedQa.semanticVisual.errorCodes,
  audioUnverifiedChecks: (unifiedQa.level6 as { unverifiedChecks?: unknown[] }).unverifiedChecks ?? [],
  chromeStatus,
};
fs.writeFileSync(path.join(outDir, 'benchmark-metrics.json'), `${JSON.stringify(benchmarkMeta, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(benchmarkMeta, null, 2));
