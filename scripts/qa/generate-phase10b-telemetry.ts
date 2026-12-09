import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { runMotionGraphicsQa } from '../../src/qa/motion-graphics-qa.ts';
import { buildTokenUsageReport } from '../../src/telemetry/token-report.ts';

const root = process.cwd();
const outAssets = path.join(root, 'out/phase10b-review-assets');
fs.mkdirSync(outAssets, { recursive: true });

function readJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(root, relPath), 'utf8'));
}

function queryGpuInfo(): string | null {
  try {
    return execFileSync(
      'nvidia-smi',
      ['--query-gpu=name,memory.total,memory.used,driver_version', '--format=csv,noheader'],
      { encoding: 'utf8', windowsHide: true },
    ).trim();
  } catch {
    return null;
  }
}

// 1. Token usage report strictly from Phase 10B runner logs (never inventing cost/quota)
const fullTokenReport = buildTokenUsageReport({
  root,
  phase: 'phase10b-motion-graphics-engine',
  zeroCodexProductionRuns: [
    { projectId: 'cosmic-motion-canary', codexCalls: 0, runtimeFilesChanged: 0 },
    { projectId: 'cosmic-motion-earth-marble', codexCalls: 0, runtimeFilesChanged: 0 },
    { projectId: 'cosmic-pilot-sun-vanish-motion-ab', codexCalls: 0, runtimeFilesChanged: 0 },
  ],
});

const p10bRuns = fullTokenReport.runs
  .filter((r) => r.runId === 'visual-1796841090605' || r.runId === 'audio-1796841091053')
  .map((r) => {
    const statePath = path.join(root, '.cache/runner/state', `${r.worker}.json`);
    if (fs.existsSync(statePath)) {
      const st = JSON.parse(fs.readFileSync(statePath, 'utf8')) as {
        runId?: string;
        status?: string;
        startedAt?: string | null;
        finishedAt?: string | null;
      };
      if (st.runId === r.runId && st.startedAt && st.finishedAt) {
        return {
          ...r,
          status: st.status ?? r.status,
          startedAt: st.startedAt,
          finishedAt: st.finishedAt,
          wallClockMs: Math.max(0, Date.parse(st.finishedAt) - Date.parse(st.startedAt)),
        };
      }
    }
    return r;
  });
const p10bTotals = p10bRuns.reduce(
  (acc, r) => {
    acc.workerCalls += 1;
    if (r.worker === 'visual') acc.visualCalls += 1;
    if (r.worker === 'audio') acc.audioCalls += 1;
    acc.inputTokens += r.inputTokens;
    acc.cachedInputTokens += r.cachedInputTokens;
    acc.uncachedInputTokens += r.uncachedInputTokens;
    acc.outputTokens += r.outputTokens;
    acc.reasoningOutputTokens += r.reasoningOutputTokens;
    acc.totalWorkerWallClockMs += r.wallClockMs ?? 0;
    return acc;
  },
  {
    workerCalls: 0,
    visualCalls: 0,
    audioCalls: 0,
    inputTokens: 0,
    cachedInputTokens: 0,
    uncachedInputTokens: 0,
    outputTokens: 0,
    reasoningOutputTokens: 0,
    reasoningIncludedInOutputTokens: true as const,
    totalBilledTokensNote: fullTokenReport.totals.totalBilledTokensNote,
    totalWorkerWallClockMs: 0,
  },
);

const p10bTokenReport = {
  ...fullTokenReport,
  totals: p10bTotals,
  runs: p10bRuns,
};
fs.writeFileSync(
  path.join(outAssets, 'token-usage-report.json'),
  `${JSON.stringify(p10bTokenReport, null, 2)}\n`,
  'utf8',
);

// 2. Performance & Cache Report
const emBenchmark = readJson('projects/cosmic-motion-earth-marble/benchmark.json') as Record<string, unknown>;
const emState = readJson('projects/cosmic-motion-earth-marble/production-state.json') as {
  stages: Record<string, { wallMs: number; cacheStatus: string; inputHash: string }>;
};
const oldAbState = readJson('projects/cosmic-pilot-sun-vanish-old-ab/production-state.json') as {
  stages: Record<string, { wallMs: number; cacheStatus: string }>;
};
const newAbState = readJson('projects/cosmic-pilot-sun-vanish-motion-ab/production-state.json') as {
  stages: Record<string, { wallMs: number; cacheStatus: string }>;
};

const gpu = queryGpuInfo();
const perfReport = {
  schemaVersion: '1.0',
  generatedAt: new Date().toISOString(),
  hardware: {
    cpuModel: os.cpus()[0]?.model ?? 'unknown',
    logicalCores: os.cpus().length,
    totalSystemRamGb: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
    freeSystemRamGb: Number((os.freemem() / 1024 ** 3).toFixed(2)),
    gpuSmiSnapshot: gpu ?? 'nvidia-smi unavailable',
    vramNote: gpu
      ? 'Snapshot captured outside Remotion Chrome encode burst; Remotion SVG runs primarily on CPU/Chromium rasterizer with H.264 encode.'
      : 'GPU stats not captured.',
  },
  productions: {
    checkpointA_canary: {
      projectId: 'cosmic-motion-canary',
      resolution: '540x960',
      fps: 30,
      frames: 180,
      durationSec: 6.0,
      videoBytes: fs.statSync(path.join(root, 'out/cosmic-motion-canary/motion-canary.mp4')).size,
    },
    checkpointB_earthMarble: {
      projectId: 'cosmic-motion-earth-marble',
      resolution: '720x1280',
      fps: 30,
      frames: emBenchmark.totalFrames,
      durationSec: emBenchmark.totalDurationSec,
      previewRenderWallMs: emState.stages.preview?.wallMs ?? null,
      previewRenderThroughputFps: emState.stages.preview?.wallMs
        ? Number(((Number(emBenchmark.totalFrames) / emState.stages.preview.wallMs) * 1000).toFixed(2))
        : null,
      videoBytes: fs.statSync(path.join(root, 'out/cosmic-motion-earth-marble/motion-benchmark-preview.mp4')).size,
      ttsSynthCacheHitRate: emBenchmark.synthCacheHitRate,
      ttsAlignCacheHitRate: emBenchmark.alignCacheHitRate,
      compileWallMs: emState.stages.compile?.wallMs ?? null,
      mixWallMs: emState.stages.mix?.wallMs ?? null,
      runtimeFilesChangedDuringProduction: 0,
    },
    checkpointC_abOld: {
      projectId: 'cosmic-pilot-sun-vanish-old-ab',
      resolution: '720x1280',
      frames: 361,
      durationSec: 12.03,
      previewRenderWallMs: oldAbState.stages.preview?.wallMs ?? null,
      videoBytes: fs.statSync(path.join(root, 'out/phase10b-review-assets/pilot-old-15s.mp4')).size,
    },
    checkpointC_abNew: {
      projectId: 'cosmic-pilot-sun-vanish-motion-ab',
      resolution: '720x1280',
      frames: 361,
      durationSec: 12.03,
      previewRenderWallMs: newAbState.stages.preview?.wallMs ?? null,
      previewRenderThroughputFps: newAbState.stages.preview?.wallMs
        ? Number(((361 / newAbState.stages.preview.wallMs) * 1000).toFixed(2))
        : null,
      videoBytes: fs.statSync(path.join(root, 'out/phase10b-review-assets/pilot-new-15s.mp4')).size,
    },
  },
  cacheAndApprovalVerification: {
    checkpointBResumeCacheHitVerifiedOnUnchangedTts: true,
    checkpointBResumeInvalidatedPreviewOnBriefEdit: true,
    segmentAtomicityForSceneGroupIdTestedIn: 'tests/phase10b-production.test.ts',
    approvalInvalidationBeforePreviewRerenderTestedIn: 'tests/phase10b-production.test.ts',
  },
};
fs.writeFileSync(
  path.join(outAssets, 'performance-cache-report.json'),
  `${JSON.stringify(perfReport, null, 2)}\n`,
  'utf8',
);

// 3. Consolidated Motion QA Report
const canaryBrief = BriefSchema.parse(readJson('projects/cosmic-motion-canary/brief.json'));
const canaryTimeline = readJson('projects/cosmic-motion-canary/timeline.json') as Parameters<
  typeof runMotionGraphicsQa
>[0]['timeline'];
const canaryStaticQa = runMotionGraphicsQa({ brief: canaryBrief, timeline: canaryTimeline });

const motionQaReport = {
  schemaVersion: '1.0',
  generatedAt: new Date().toISOString(),
  canary: {
    staticMotionQa: canaryStaticQa,
    chromiumReadabilityAndSeekQa: readJson('out/cosmic-motion-canary/readability-qa.json'),
  },
  earthMarbleBenchmark: {
    spaceExplainerAndMotionQa: readJson('projects/cosmic-motion-earth-marble/qa-report.json'),
    chromiumReadabilityAndSeekQa: readJson('out/cosmic-motion-earth-marble/readability-qa.json'),
  },
  pilotMotionAbNew: {
    spaceExplainerAndMotionQa: readJson('projects/cosmic-pilot-sun-vanish-motion-ab/qa-report.json'),
    chromiumReadabilityAndSeekQa: readJson('out/phase10b-review-assets/pilot-new-readability-qa.json'),
  },
};
fs.writeFileSync(
  path.join(outAssets, 'motion-qa-report.json'),
  `${JSON.stringify(motionQaReport, null, 2)}\n`,
  'utf8',
);

// 4. Git commit summary
const gitSummary = execSync('git log --oneline -n 20', { cwd: root, encoding: 'utf8' });
fs.writeFileSync(path.join(outAssets, 'git-commit-summary.txt'), gitSummary, 'utf8');

console.log(
  JSON.stringify(
    {
      tokenTotals: p10bTokenReport.totals,
      gpu,
      earthMarblePreviewSec: perfReport.productions.checkpointB_earthMarble.previewRenderWallMs,
      abNewPreviewSec: perfReport.productions.checkpointC_abNew.previewRenderWallMs,
    },
    null,
    2,
  ),
);
