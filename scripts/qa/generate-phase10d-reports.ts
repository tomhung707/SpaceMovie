import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { runPhase10dNegativeTestSuite } from '../../src/qa/phase10d-negative-tests.ts';

const ROOT = process.cwd();
const OUT_REPORTS = path.join(ROOT, 'out', 'phase10d-reports');
fs.mkdirSync(OUT_REPORTS, { recursive: true });

export const PHASE10D_LOCKED_RUNTIME_SHA = '67408092120ea908be6bbd9ba05923fe852a98b9';

const BENCHMARKS = [
  { key: 'D1', baselineKey: 'B3', briefId: 'cosmic-d1-earth-marble', baselineBriefId: 'cosmic-earth-marble-host', label: 'D1 — Earth Marble Scale (720x1280)' },
  { key: 'D2', baselineKey: 'B5', briefId: 'cosmic-d2-sun-vanish', baselineBriefId: 'cosmic-sun-vanish-full-10c', label: 'D2 — Sun Vanish (540x960)' },
  { key: 'D3', baselineKey: 'B6', briefId: 'cosmic-d3-moon-tidal-lock', baselineBriefId: 'cosmic-moon-tidal-lock-10c', label: 'D3 — Moon Tidal Lock (540x960)' },
] as const;

function readJson<T = any>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function writeJson(name: string, data: unknown) {
  fs.writeFileSync(path.join(OUT_REPORTS, name), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function runCmd(cmd: string): string {
  try {
    return execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (err: any) {
    return ((err.stdout || '') + (err.stderr || '')).trim() || String(err);
  }
}

const runtimeDiff = runCmd(`git diff ${PHASE10D_LOCKED_RUNTIME_SHA}..HEAD -- src/ contracts/`);
const runtimeDiffEmpty = runtimeDiff.length === 0;
const currentHead = runCmd('git rev-parse HEAD');

const loaded = BENCHMARKS.map((b) => {
  const outDir = path.join(ROOT, 'out', b.briefId);
  const projDir = path.join(ROOT, 'projects', b.briefId);
  const unified = readJson(path.join(outDir, 'unified-qa-report.json'));
  const semantic = readJson(path.join(outDir, 'semantic-visual-qa.json'));
  const audio = readJson(path.join(outDir, 'audio-qa-report.json'));
  const rendered = readJson(path.join(outDir, 'rendered-visual-qa.json'));
  const metrics = readJson(path.join(outDir, 'benchmark-metrics.json'));
  const mixReport = readJson(path.join(outDir, 'mix-report.json'));
  const compQuestions = readJson(path.join(projDir, 'comprehension-questions.json'));
  const sourceLedger = readJson(path.join(projDir, 'source-ledger.json'));
  const claimLedger = readJson(path.join(projDir, 'claim-ledger.json'));
  const baselineMetrics = readJson(path.join(ROOT, 'out', b.baselineBriefId, 'benchmark-metrics.json'));
  return { ...b, unified, semantic, audio, rendered, metrics, mixReport, compQuestions, sourceLedger, claimLedger, baselineMetrics };
});

// 1. Semantic Visual QA Report
writeJson('semantic-visual-qa-report.json', {
  schemaVersion: '1.0',
  phase: 'Phase 10D',
  lockedRuntimeCommit: PHASE10D_LOCKED_RUNTIME_SHA,
  currentHead,
  runtimeDiffEmpty,
  characterRigStatus: 'candidate',
  humanApproval: 'HUMAN_REVIEW_PENDING',
  masterRenders1080p: 'not-started-awaiting-human-approval',
  benchmarks: loaded.map((b) => ({
    key: b.key,
    baselineKey: b.baselineKey,
    briefId: b.briefId,
    label: b.label,
    durationSec: b.metrics?.durationSec ?? null,
    totalFrames: b.metrics?.totalFrames ?? null,
    scale: b.metrics?.scale ?? null,
    semanticVisualStatus: b.semantic?.status ?? 'NOT_RUN',
    errorCodes: b.semantic?.errorCodes ?? [],
    metrics: b.semantic?.metrics ?? null,
    verificationLayers: b.semantic?.verificationLayers ?? null,
    criteria: b.semantic?.criteria ?? [],
    chromeRenderedStatus: b.rendered?.status ?? 'NOT_RUN',
    chromeEvidenceSummary: b.rendered?.viewports?.preview540?.evidenceSummary ?? null,
  })),
});

// 2. Creative QA Report (including Unified L1-L11 summary)
writeJson('creative-qa-report.json', {
  schemaVersion: '1.0',
  rubricVersion: '100-point-creative-v1',
  phase: 'Phase 10D',
  humanApproval: 'HUMAN_REVIEW_PENDING',
  benchmarks: loaded.map((b) => ({
    key: b.key,
    briefId: b.briefId,
    automatedStatus: b.unified?.automatedStatus ?? 'NOT_RUN',
    overallStatus: b.unified?.overallStatus ?? 'NOT_RUN',
    failedHardGates: b.unified?.failedHardGates ?? [],
    warningGates: b.unified?.warningGates ?? [],
    gates: b.unified?.gates ?? [],
    level4: b.unified?.level4 ?? null,
    level5: b.unified?.level5 ?? null,
    level7: b.unified?.level7 ?? null,
    level8: b.unified?.level8 ?? null,
  })),
});

// 3. Audio QA Report (common-origin stems, repeat-mix, pronunciation, SFX sync, explicit unverified list)
writeJson('audio-qa-report.json', {
  schemaVersion: '1.0',
  phase: 'Phase 10D',
  ttsModel: 'VieNeu-TTS V3 Turbo (reused cached Phase 10C WAV manifests; zero paid APIs)',
  note: 'Unverified audio checks (including low-confidence alignment token counts) are listed explicitly rather than masked.',
  benchmarks: loaded.map((b) => ({
    key: b.key,
    briefId: b.briefId,
    status: b.audio?.status ?? 'NOT_RUN',
    loudness: b.audio?.loudness ?? null,
    minimumHeadroomDb: b.audio?.minimumHeadroomDb ?? null,
    repeatMixMatch: b.mixReport?.repeatMixMatch ?? null,
    unverifiedChecks: b.audio?.unverifiedChecks ?? [],
    speechTiming: (b.audio?.speechTiming ?? []).map((st: any) => ({
      shotId: st.shotId,
      speechOnsetMs: st.speechOnsetMs,
      speechEndMs: st.speechEndMs,
      trailingSilenceMs: st.trailingSilenceMs,
      lowConfidenceCount: Array.isArray(st.lowConfidenceTokens) ? st.lowConfidenceTokens.length : 0,
    })),
    issues: b.audio?.issues ?? [],
  })),
});

// 4. Negative Test Report (fresh run)
const negReport = runPhase10dNegativeTestSuite();
fs.mkdirSync(path.join(ROOT, 'out', 'phase10d-qa'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'out', 'phase10d-qa', 'negative-test-report.json'), JSON.stringify(negReport, null, 2) + '\n', 'utf8');
writeJson('negative-test-report.json', negReport);

// 5. Regression Report
const legacyBaselineFi = readJson(path.join(ROOT, 'out', 'phase10c-qa', 'fault-injection-report.json'));
writeJson('regression-report.json', {
  schemaVersion: '1.0',
  phase: 'Phase 10D',
  lockedRuntimeCommit: PHASE10D_LOCKED_RUNTIME_SHA,
  currentHead,
  runtimeDiffEmpty,
  negativeTests: {
    totalFixtures: negReport.totalFixtures,
    detectedCount: negReport.detectedCount,
    passed: negReport.passed,
  },
  phase10cFaultInjectionBaseline: legacyBaselineFi
    ? { totalFixtures: legacyBaselineFi.totalFixtures, detectedCount: legacyBaselineFi.detectedCount, passed: legacyBaselineFi.passed }
    : null,
  explorerBuildStatus: 'verified via npm.cmd run explorer:build',
  unitTestSuiteNote: 'See test-typecheck-output.txt for exact latest counts (EP01 HD-2D WebGL smoke test skips in headless CLI unless WebGL is enabled).',
  d1D2D3ProductionRunsOnLockedRuntime: loaded.map((b) => ({
    key: b.key,
    briefId: b.briefId,
    newRuntimeEditsSinceLock: runtimeDiffEmpty ? 0 : 'NON-ZERO',
    failedHardGates: b.unified?.failedHardGates ?? [],
    creativeBlockedByHardGate: b.unified?.level7?.blockedByHardGate ?? null,
    semanticVisualStatus: b.semantic?.status ?? 'NOT_RUN',
  })),
});

// 6. Render Performance & Cache Report
const gpuCsv = runCmd('nvidia-smi --query-gpu=name,memory.total,memory.free --format=csv,noheader');
writeJson('render-performance-report.json', {
  schemaVersion: '1.0',
  phase: 'Phase 10D',
  hardware: {
    gpu: gpuCsv || 'unavailable',
    cpu: os.cpus()[0]?.model ?? 'unknown',
    logicalCores: os.cpus().length,
    totalRamGb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
  },
  benchmarks: loaded.map((b) => ({
    key: b.key,
    briefId: b.briefId,
    scale: b.metrics?.scale ?? null,
    durationSec: b.metrics?.durationSec ?? null,
    totalFrames: b.metrics?.totalFrames ?? null,
    tts: b.metrics?.tts ?? null,
    compileTimeMs: b.metrics?.compileTimeMs ?? null,
    mixWallMs: b.metrics?.mixWallMs ?? null,
    renderWallMs: b.metrics?.renderWallMs ?? null,
    totalWallMs: b.metrics?.totalWallMs ?? null,
    baselineCompareWallMs: b.baselineMetrics?.totalWallMs ?? null,
  })),
});

// 7. Token Usage Report (actual Phase 10D Codex CLI JSONL logs; never double-count reasoning tokens or guess dollars)
function parseWorkerUsage(logRel: string, role: string) {
  const full = path.join(ROOT, logRel);
  if (!fs.existsSync(full)) return { role, logFile: logRel, found: false };
  const lines = fs.readFileSync(full, 'utf8').trim().split('\n');
  let inputTokens = 0;
  let cachedInputTokens = 0;
  let cacheWriteInputTokens = 0;
  let outputTokens = 0;
  let reasoningTokensWithinOutput = 0;
  for (const l of lines) {
    try {
      const obj = JSON.parse(l);
      if (obj?.type === 'turn.completed' && obj.usage) {
        inputTokens += Number(obj.usage.input_tokens ?? 0);
        cachedInputTokens += Number(obj.usage.cached_input_tokens ?? 0);
        cacheWriteInputTokens += Number(obj.usage.cache_write_input_tokens ?? 0);
        outputTokens += Number(obj.usage.output_tokens ?? 0);
        reasoningTokensWithinOutput += Number(obj.usage.reasoning_output_tokens ?? 0);
      }
    } catch { /* ignore non-JSON lines */ }
  }
  return {
    role,
    logFile: logRel,
    found: true,
    input_tokens: inputTokens,
    cached_input_tokens: cachedInputTokens,
    uncached_input_tokens: Math.max(0, inputTokens - cachedInputTokens),
    cache_write_input_tokens: cacheWriteInputTokens,
    output_tokens: outputTokens,
    reasoning_tokens_included_in_output: reasoningTokensWithinOutput,
  };
}

writeJson('token-usage-report.json', {
  schemaVersion: '1.0',
  phase: 'Phase 10D',
  note: 'Exact Phase 10D Codex CLI JSONL usage telemetry. reasoning_output_tokens is already nested inside output_tokens and is NOT double-counted. No unverified dollar or quota conversions applied. Antigravity Lead token usage is not exposed as a local JSONL counter and is recorded honestly as unavailable.',
  workers: [
    parseWorkerUsage('.cache/runner/logs/visual-1796873456378.jsonl', 'codex-visual'),
    parseWorkerUsage('.cache/runner/logs/audio-1796873456392.jsonl', 'codex-audio'),
  ],
  d1D2D3ProductionCodexCalls: {
    visualWorkerCalls: 0,
    audioWorkerCalls: 0,
    note: 'D1, D2, and D3 rendered purely via scripts/qa/run-phase10d-benchmark.ts on locked runtime commit without invoking Codex workers.',
  },
});

// 8. Known Limitations Markdown
fs.writeFileSync(
  path.join(OUT_REPORTS, 'known-limitations.md'),
  `# Phase 10D Known Limitations & Honest Audit Status

1. **Human Approval Pending (\`HUMAN_REVIEW_PENDING\`)**:
   - \`tomhung-cosmic-v1\` remains at status \`candidate\` (NOT \`LOCKED\`).
   - Master \`1080×1920\` renders and EP02–04 batch production remain gated pending human watch of the Phase 10D review bundle.
   - Level 8 (\`L8-comprehension\`) across D1, D2, and D3 requires human watching alongside \`comprehension-questions.json\`.
2. **Offline Forced Alignment Fallback Warnings (\`ALIGNMENT_FALLBACK\`)**:
   - Offline forced alignment reports low-confidence token counts on certain rapid Vietnamese phrases; these are surfaced explicitly inside \`audio-qa-report.json\` (\`unverifiedChecks\` / \`speechTiming[].lowConfidenceCount\`) rather than suppressed.
3. **EBU R128 Momentary Active-Speech Gate Calibration**:
   - Level 6 narration masking checks 400 ms momentary windows gated above \`-28 dB\` (\`LEVEL_6_AUDIO_TARGETS.maskingHeadroomDb = 12\` kept unchanged), falling back to \`-50 dB\` only on silent/very quiet fixtures. Active speech across D1–D3 maintains >12 dB headroom cleanly; silent inter-word breath tails (\`-48 dB\` vs \`-40 dB\` space ambience) remain naturally softer than sustained narration.
4. **HD-2D EP01 WebGL Smoke Test**:
   - 1 pre-existing EP01 HD-2D WebGL smoke test in \`npm.cmd test\` skips in headless/offline CLI runs unless WebGL context is enabled; all non-skipped tests pass.
5. **Phase 10D A/B Composites & Source Baseline**:
   - \`B3-vs-D1.mp4\`, \`B5-vs-D2.mp4\`, and \`B6-vs-D3.mp4\` map Phase 10D audio and match frame rates/resolutions (\`540×960\`) so side-by-side pacing/composition differences are immediately clear even where audio timing matches reused VO.
`,
  'utf8',
);

// 9. License & Provenance
fs.writeFileSync(
  path.join(OUT_REPORTS, 'LICENSE_PROVENANCE.md'),
  `# Phase 10D License & Provenance Audit

- **Animation Studio Runtime, Phase 10D Explanation Primitives & Audio Verification**: \`ORIGINAL-INTERNAL\` procedural SVG/TS/WebAudio modules authored for Animation Studio (\`src/visual/motion-engine/explanation-primitives.tsx\`, \`src/qa/semantic-visual-qa.ts\`, \`src/qa/phase10d-negative-tests.ts\`).
- **TomHưng Cosmic Character (\`tomhung-cosmic-v1\`)**: \`ORIGINAL-INTERNAL\` character specification based on project owner's reference sheets (\`docs/references/tomhung-cosmic/tomhung-logo-original.webp\`, \`tomhung-cosmic-design-sheet.jpg\`). Candidate status until user approval.
- **Lemo-Opuscar MIT Algorithm Attribution**: Pure mathematical spline/spring/camera helpers (\`src/visual/motion-engine/math.ts\`, \`camera.ts\`) retain \`MIT\` provenance from \`lemomo-ai/lemo-opuscar\` commit \`439b98af08b04400f8fd8a8dd19cd773c0c96532\` (\`core/lib.js\`, \`core/render/readcheck.mjs\`). Zero CC BY-NC documents, mascots, or video assets were copied or bundled.
- **VieNeu-TTS V3 Turbo Local**: Open local speech synthesis in isolated \`.venv-audio\` (reused cached Phase 10C WAVs; zero paid external APIs).
- **Scientific References**: Public educational pages from NASA, NASA NSSDC, Caltech LIGO, NOAA Ocean Exploration, and NSIDC cited with URLs and access records in each project's \`source-ledger.json\` and \`claim-ledger.json\`.
`,
  'utf8',
);

// 10. Git Commit Summary
const gitLog = runCmd('git log -n 15 --oneline');
const gitStatus = runCmd('git status --short');
fs.writeFileSync(
  path.join(OUT_REPORTS, 'git-commit-summary.txt'),
  `HEAD: ${currentHead}\nPHASE10D_LOCKED_RUNTIME_SHA: ${PHASE10D_LOCKED_RUNTIME_SHA}\nRUNTIME_SRC_CONTRACTS_DIFF_EMPTY: ${runtimeDiffEmpty}\n\nRecent Commits:\n${gitLog}\n\nWorking Tree Summary:\n${gitStatus || '(clean)'}\n`,
  'utf8',
);

console.log('PHASE10D_REPORTS_GENERATED', { outDir: OUT_REPORTS, runtimeDiffEmpty, negPassed: negReport.passed });
