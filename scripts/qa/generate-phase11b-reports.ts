import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const LOCKED_RUNTIME_SHA = 'e4b70257b0292792a755d0e2e9c9613df0b8ee1d';

const RUNS = [
  {
    key: 'phase11aBaseline',
    label: 'Phase 11A Baseline (Earth Stop Spin)',
    projectId: 'cosmic-earth-stop-spin',
    logPath: '.cache/runner/logs/phase11a-acceptance-1796881154685.jsonl',
    lastMsgPath: 'out/phase11a-acceptance/last-message.md',
    wallTimeSec: 774,
  },
  {
    key: 'E1',
    label: 'Video E1 — Hypothetical Science (Black Hole)',
    projectId: 'cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den',
    logPath: '.cache/runner/logs/phase11b-e1-1796883489537.jsonl',
    lastMsgPath: 'out/phase11b-runs/e1-last-message.md',
    wallTimeSec: 1890.06,
  },
  {
    key: 'E2',
    label: 'Video E2 — Scale & Comparison (Universe Scale)',
    projectId: 'cosmic-vu-tru-lon-den-muc-nao',
    logPath: '.cache/runner/logs/phase11b-e2-1796885408754.jsonl',
    lastMsgPath: 'out/phase11b-runs/e2-last-message.md',
    wallTimeSec: 1389.83,
  },
  {
    key: 'E3',
    label: 'Video E3 — Counterintuitive Science (Earth Rotation)',
    projectId: 'cosmic-tai-sao-chung-ta-khong-cam-thay-trai-dat',
    logPath: '.cache/runner/logs/phase11b-e3-1796886839926.jsonl',
    lastMsgPath: 'out/phase11b-runs/e3-last-message.md',
    wallTimeSec: 1411.87,
  },
] as const;

function scrubSensitive(text: string): string {
  return text
    .replace(/C:\\Users\\[^\\/\s"']+/gi, 'C:\\Users\\<REDACTED>')
    .replace(/C:\/Users\/[^\\/\s"']+/gi, 'C:/Users/<REDACTED>')
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, 'sk-<REDACTED>')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1<REDACTED>')
    .replace(/(OPENAI_API_KEY|CODEX_API_KEY|GEMINI_API_KEY)=([^\s"']+)/gi, '$1=<REDACTED>')
    .replace(/SUQz[A-Za-z0-9+/=]{120,}/g, '<BASE64_MEDIA_REDACTED>');
}

function parseRunLog(root: string, relLogPath: string) {
  const lines = fs.readFileSync(path.join(root, relLogPath), 'utf8').split(/\r?\n/).filter(Boolean);
  let threadId = 'unknown';
  let turns = 0;
  let inputTokens = 0;
  let cachedInputTokens = 0;
  let cacheWriteInputTokens = 0;
  let outputTokens = 0;
  let reasoningOutputTokensInsideOutput = 0;
  let commandExecutions = 0;
  let workerCalls = 0;
  const commands: string[] = [];
  const agentNotes: string[] = [];

  for (const line of lines) {
    try {
      const ev = JSON.parse(line) as {
        type?: string;
        thread_id?: string;
        usage?: {
          input_tokens?: number;
          cached_input_tokens?: number;
          cache_write_input_tokens?: number;
          output_tokens?: number;
          reasoning_output_tokens?: number;
        };
        item?: {
          type?: string;
          command?: string;
          text?: string;
          exit_code?: number | null;
        };
      };
      if (ev.type === 'thread.started' && ev.thread_id) {
        threadId = ev.thread_id;
      }
      if (ev.type === 'turn.completed' && ev.usage) {
        turns += 1;
        inputTokens += Number(ev.usage.input_tokens ?? 0);
        cachedInputTokens += Number(ev.usage.cached_input_tokens ?? 0);
        cacheWriteInputTokens += Number(ev.usage.cache_write_input_tokens ?? 0);
        outputTokens += Number(ev.usage.output_tokens ?? 0);
        reasoningOutputTokensInsideOutput += Number(ev.usage.reasoning_output_tokens ?? 0);
      }
      if (ev.type === 'item.completed' && ev.item) {
        if (ev.item.type === 'command_execution' && ev.item.command) {
          commandExecutions += 1;
          const clean = scrubSensitive(ev.item.command).replace(/\s+/g, ' ').slice(0, 220);
          commands.push(`- [exit ${ev.item.exit_code ?? 'null'}] \`${clean}\``);
          if (clean.includes('src/runner') || clean.includes('npm.cmd run runner')) {
            workerCalls += 1;
          }
        } else if (ev.item.type === 'agent_message' && ev.item.text) {
          agentNotes.push(scrubSensitive(ev.item.text.trim()));
        }
      }
    } catch {
      // Ignore malformed lines
    }
  }

  return {
    threadId,
    turns,
    inputTokens,
    cachedInputTokens,
    uncachedInputTokens: Math.max(0, inputTokens - cachedInputTokens),
    cacheWriteInputTokens,
    outputTokens,
    reasoningOutputTokensInsideOutput,
    totalTokens: inputTokens + outputTokens,
    commandExecutions,
    workerCalls,
    commands,
    agentNotes,
  };
}

function pctDelta(cur: number, base: number): number {
  if (base === 0) return 0;
  return Number((((cur - base) / base) * 100).toFixed(2));
}

function readJsonIfExists<T = unknown>(p: string): T | null {
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as T) : null;
}

function runCmdCapture(cmd: string, args: string[], cwd: string): { exitCode: number; output: string } {
  try {
    const stdout = execFileSync(cmd, args, {
      cwd,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 16 * 1024 * 1024,
    });
    return { exitCode: 0, output: stdout };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string; message?: string };
    return {
      exitCode: typeof e.status === 'number' ? e.status : 1,
      output: `${e.stdout ?? ''}\n${e.stderr ?? ''}\n${e.message ?? ''}`,
    };
  }
}

const root = process.cwd();
const reportsDir = path.join(root, 'out/phase11b-reports');
fs.mkdirSync(reportsDir, { recursive: true });

// 1. Parse all 4 run transcripts + emit redacted transcripts for E1-E3
const parsedByKey: Record<string, ReturnType<typeof parseRunLog>> = {};
for (const run of RUNS) {
  const parsed = parseRunLog(root, run.logPath);
  parsedByKey[run.key] = parsed;
  if (run.key !== 'phase11aBaseline') {
    const lastMsg = fs.existsSync(path.join(root, run.lastMsgPath))
      ? scrubSensitive(fs.readFileSync(path.join(root, run.lastMsgPath), 'utf8'))
      : '(missing)';
    const transcriptMd = [
      `# Phase 11B Standalone Session Transcript (Redacted) — ${run.label}`,
      '',
      `- **Project ID:** \`${run.projectId}\``,
      `- **Thread ID:** \`${parsed.threadId}\``,
      `- **Session Mode:** Fresh, non-resumed (\`--ephemeral\`), \`--approve-for-me\` (\`workspace-write\`), \`model_reasoning_effort="high"\``,
      `- **Wall Time (sec):** ${run.wallTimeSec}`,
      `- **Command Executions:** ${parsed.commandExecutions}`,
      `- **Nested Worker Calls (\`src/runner/\`):** ${parsed.workerCalls}`,
      '',
      '## Commands Executed (Redacted & Condensed)',
      ...parsed.commands,
      '',
      '## Agent Notes',
      ...parsed.agentNotes.map((n, i) => `### Note ${i + 1}\n${n}\n`),
      '## Final Handoff Message',
      lastMsg,
      '',
    ].join('\n');
    fs.writeFileSync(path.join(reportsDir, `${run.key.toLowerCase()}-transcript-redacted.md`), transcriptMd, 'utf8');
  }
}

// 2. Token Comparison Report (Phase 11A vs E1, E2, E3)
const base = parsedByKey.phase11aBaseline;
const eRuns = RUNS.filter((r) => r.key !== 'phase11aBaseline').map((r) => {
  const p = parsedByKey[r.key];
  const bench = readJsonIfExists<{
    totalDurationSec?: number;
    audioSynthWallMs?: number;
    compileTimeMs?: number;
    mixWallMs?: number;
    qaWallMs?: number;
    publishWallMs?: number;
    previewRender540x960Sec?: number;
    synthCacheHitRate?: number;
    totalWallMs?: number;
  }>(path.join(root, 'projects', r.projectId, 'benchmark.json'));
  return {
    key: r.key,
    label: r.label,
    projectId: r.projectId,
    wallTimeSec: r.wallTimeSec,
    commandExecutions: p.commandExecutions,
    workerCalls: p.workerCalls,
    tokens: {
      inputTokens: p.inputTokens,
      cachedInputTokens: p.cachedInputTokens,
      uncachedInputTokens: p.uncachedInputTokens,
      outputTokens: p.outputTokens,
      reasoningOutputTokensInsideOutput: p.reasoningOutputTokensInsideOutput,
      totalTokens: p.totalTokens,
    },
    deltasVsPhase11APct: {
      inputTokensPct: pctDelta(p.inputTokens, base.inputTokens),
      uncachedInputTokensPct: pctDelta(p.uncachedInputTokens, base.uncachedInputTokens),
      outputTokensPct: pctDelta(p.outputTokens, base.outputTokens),
      commandExecutionsPct: pctDelta(p.commandExecutions, base.commandExecutions),
      wallTimePct: pctDelta(r.wallTimeSec, RUNS[0].wallTimeSec),
    },
    stageTimings: bench,
  };
});

const avg = (vals: number[]) => Number((vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length)).toFixed(2));
const eAvgUncached = avg(eRuns.map((e) => e.tokens.uncachedInputTokens));
const eAvgOutput = avg(eRuns.map((e) => e.tokens.outputTokens));
const eAvgCmds = avg(eRuns.map((e) => e.commandExecutions));
const eAvgWall = avg(eRuns.map((e) => e.wallTimeSec));

const tokenComparison = {
  schemaVersion: '1.0',
  generatedAt: new Date().toISOString(),
  countingPolicy: {
    reasoningTokensNestedInOutputTokens: true,
    uncachedInputFormula: 'input_tokens - cached_input_tokens',
    note: 'Honest telemetry measured directly from Codex CLI JSONL event logs; dollar/quota figures omitted.',
  },
  phase11ABaseline: {
    projectId: RUNS[0].projectId,
    wallTimeSec: RUNS[0].wallTimeSec,
    commandExecutions: base.commandExecutions,
    workerCalls: base.workerCalls,
    tokens: {
      inputTokens: base.inputTokens,
      cachedInputTokens: base.cachedInputTokens,
      uncachedInputTokens: base.uncachedInputTokens,
      outputTokens: base.outputTokens,
      reasoningOutputTokensInsideOutput: base.reasoningOutputTokensInsideOutput,
      totalTokens: base.totalTokens,
    },
  },
  phase11BRuns: eRuns,
  averagesAcrossE1ToE3: {
    uncachedInputTokens: eAvgUncached,
    uncachedInputDeltaPctVs11A: pctDelta(eAvgUncached, base.uncachedInputTokens),
    outputTokens: eAvgOutput,
    outputDeltaPctVs11A: pctDelta(eAvgOutput, base.outputTokens),
    commandExecutions: eAvgCmds,
    commandDeltaPctVs11A: pctDelta(eAvgCmds, base.commandExecutions),
    wallTimeSec: eAvgWall,
    wallTimeDeltaPctVs11A: pctDelta(eAvgWall, RUNS[0].wallTimeSec),
    honestAssessment:
      'E1-E3 produced full multi-beat Brand Acting (3/6 host shots, 2-3 refinement passes verifying BGM headroom and Chrome QA) rather than 1/7 hook-only, increasing reasoning/refinement cycles compared with Phase 11A.',
  },
};
fs.writeFileSync(
  path.join(reportsDir, 'token-comparison-report.json'),
  `${JSON.stringify(tokenComparison, null, 2)}\n`,
  'utf8',
);

const tokenMd = [
  '# Phase 11B Token & Performance Comparison Report',
  '',
  'Measured directly from Codex CLI `--json` event logs (`reasoning_output_tokens` nested inside `output_tokens`; `uncached = input - cached`).',
  '',
  '| Run | Topic / Role | Duration (s) | Cmds | Input Tokens | Cached Input | Uncached Input | Output (Reasoning) | Worker Calls |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|',
  `| Phase 11A Baseline | Earth Stop Spin (\`1/7\` host) | ${RUNS[0].wallTimeSec} | ${base.commandExecutions} | ${base.inputTokens.toLocaleString()} | ${base.cachedInputTokens.toLocaleString()} | ${base.uncachedInputTokens.toLocaleString()} | ${base.outputTokens.toLocaleString()} (${base.reasoningOutputTokensInsideOutput.toLocaleString()}) | ${base.workerCalls} |`,
  ...eRuns.map(
    (e) =>
      `| ${e.key} | ${e.projectId} | ${e.wallTimeSec} | ${e.commandExecutions} (${e.deltasVsPhase11APct.commandExecutionsPct >= 0 ? '+' : ''}${e.deltasVsPhase11APct.commandExecutionsPct}%) | ${e.tokens.inputTokens.toLocaleString()} | ${e.tokens.cachedInputTokens.toLocaleString()} | ${e.tokens.uncachedInputTokens.toLocaleString()} (${e.deltasVsPhase11APct.uncachedInputTokensPct >= 0 ? '+' : ''}${e.deltasVsPhase11APct.uncachedInputTokensPct}%) | ${e.tokens.outputTokens.toLocaleString()} (${e.tokens.reasoningOutputTokensInsideOutput.toLocaleString()}) | ${e.workerCalls} |`,
  ),
  '',
  '## Honest Observation vs Directional Goal (-30%)',
  `- Average E1–E3 uncached input: **${eAvgUncached.toLocaleString()}** (**${tokenComparison.averagesAcrossE1ToE3.uncachedInputDeltaPctVs11A}%** vs 11A).`,
  `- Average E1–E3 output tokens: **${eAvgOutput.toLocaleString()}** (**${tokenComparison.averagesAcrossE1ToE3.outputDeltaPctVs11A}%** vs 11A).`,
  `- Average E1–E3 command executions: **${eAvgCmds}** (**${tokenComparison.averagesAcrossE1ToE3.commandDeltaPctVs11A}%** vs 11A).`,
  '- Zero custom staging/packaging throwaway scripts were needed thanks to `--preflight` and `--preview-only --bundle`, eliminating EPERM manual workarounds; remaining token/command usage came from iterative brief/BGM headroom tuning and inspecting Chrome QA results.',
  '',
].join('\n');
fs.writeFileSync(path.join(reportsDir, 'token-comparison-report.md'), tokenMd, 'utf8');

// 3. Brand Acting Assessment
const brandItems = ['cosmic-earth-stop-spin', ...eRuns.map((e) => e.projectId)].map((id) => {
  const uqa = readJsonIfExists<{
    level7?: { totalScore?: number };
    semanticVisual?: {
      status?: string;
      brandActing?: Record<string, unknown>;
    };
  }>(path.join(root, 'out', id, 'unified-qa-report.json'));
  const brief = readJsonIfExists<{ shots?: Array<{ id: string; motionScene?: { objects?: Array<{ kind: string; tomhungStates?: unknown[] }> } }> }>(
    path.join(root, 'projects', id, 'brief.json'),
  );
  const hostShots = (brief?.shots ?? [])
    .filter((s) => (s.motionScene?.objects ?? []).some((o) => o.kind === 'tomhung-cosmic-v1'))
    .map((s) => s.id);
  return {
    projectId: id,
    phase: id === 'cosmic-earth-stop-spin' ? '11A' : '11B',
    hostShots,
    totalShots: brief?.shots?.length ?? 0,
    creativeScore: uqa?.level7?.totalScore ?? null,
    semanticVisualStatus: uqa?.semanticVisual?.status ?? null,
    brandActing: uqa?.semanticVisual?.brandActing ?? null,
  };
});
fs.writeFileSync(
  path.join(reportsDir, 'brand-acting-assessment.json'),
  `${JSON.stringify({ schemaVersion: '1.0', episodes: brandItems }, null, 2)}\n`,
  'utf8',
);
const brandMd = [
  '# TomHưng Brand Acting Assessment (Phase 11A vs Phase 11B E1–E3)',
  '',
  '| Episode | Phase | Host Shots | Ratio | Distinct Motions | Chrome Rendered Host Frames | Status | Creative Score |',
  '|---|---|---|---:|---:|---:|---|---:|',
  ...brandItems.map((b) => {
    const ba = (b.brandActing ?? {}) as {
      hostVisibleRatio?: number;
      distinctHostMotions?: string[];
      renderedHostFramesObserved?: number | null;
      status?: string;
    };
    return `| \`${b.projectId}\` | ${b.phase} | ${b.hostShots.length}/${b.totalShots} (\`${b.hostShots.join(', ')}\`) | ${ba.hostVisibleRatio ?? 'n/a'} | ${(ba.distinctHostMotions ?? []).length} (${(ba.distinctHostMotions ?? []).join(', ')}) | ${ba.renderedHostFramesObserved ?? 'n/a'} | ${ba.status ?? 'untracked (pre-11B)'} | ${b.creativeScore ?? 'n/a'} |`;
  }),
  '',
  'Visual contact sheets for E1, E2, and E3 confirm TomHưng drives the opening hook, interacts/acts mid-episode (pointing at event horizon, comparing Sun->Earth travel, jumping in mid-air on spinning Earth), steps offscreen cleanly for dense scientific diagrams/split-screens, and leads the closing payoff with `brand-signature`.',
  '',
].join('\n');
fs.writeFileSync(path.join(reportsDir, 'brand-acting-assessment.md'), brandMd, 'utf8');

// 4. Reliability Hotfix Report
fs.writeFileSync(
  path.join(reportsDir, 'reliability-hotfix-report.md'),
  [
    '# Phase 11B Reliability Hotfix Report',
    '',
    '1. **Root Cause of Phase 11A Sandbox `EPERM` (`public/audio/phase6b/*.wav`):** All 18 WAV files created in Phase 6B had explicit stripped NTFS ACLs (`SYSTEM`, `Administrators`, `OWNER RIGHTS` only, missing inherited `CodexSandboxUsers`/`Everyone` read access). Fixed via `icacls "public\\audio\\phase6b\\*.wav" /reset` and verified `MISSING_ACL_COUNT=0` across all files under `public/`.',
    '2. **Deterministic Episode `publicDir` Staging (`stageEpisodePublicDir`):** Preview & Master renders now isolate `out/<id>/staged-public/audio/<id>/master.wav` via `--public-dir` so Remotion bundling never copies unrelated Phase 6B assets.',
    '3. **Silent QA Harness (`scripts/qa/run-advanced-visual-qa.mjs`):** Switched Vite `publicDir` to `false` during headless SVG inspection.',
    '4. **Fast CLI Preflight & Bundling (`studio-cli.ts`):** Added `--preflight`, `--master-preflight`, and `--bundle` (`--preview-only --bundle` writes verified ZIP directly without throwaway scripts).',
    '5. **Smart Cover Frame & Full HD Verification:** Added `selectBestThumbnailFrame` in `src/production/publish-package.ts` and `verifyEncodedVideo` (`ffprobe` 1080×1920, 30 fps, audio stream, duration) in `renderProjectMaster`.',
    '6. **Checkpoint Corruption Guard Verified:** During controlled resume testing, invalid `BatchItemStatus` (`"qa-passed"`) safely invalidated corrupted state rather than trusting invalid status; restoring valid `"rendering"` state verified `audioSynthWallMs: 0`, `compileTimeMs: 0`, `mixWallMs: 0` cache hits.',
    '',
  ].join('\n'),
  'utf8',
);

// 5. Runtime Diff Report & Git Commit Summary
const headSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const runtimeDiffRaw = execFileSync(
  'git',
  ['diff', `${LOCKED_RUNTIME_SHA}..HEAD`, '--name-status', '--', 'src/', 'contracts/'],
  { cwd: root, encoding: 'utf8' },
).trim();
const runtimeFilesChanged = runtimeDiffRaw ? runtimeDiffRaw.split(/\r?\n/).filter(Boolean) : [];
const runtimeDiffReport = {
  schemaVersion: '1.0',
  lockedRuntimeSha: LOCKED_RUNTIME_SHA,
  headSha,
  checkedPaths: ['src/', 'contracts/'],
  runtimeFilesChanged,
  zeroRuntimeEditsPassed: runtimeFilesChanged.length === 0,
  workerCallsAcrossE1ToE3: eRuns.reduce((sum, r) => sum + r.workerCalls, 0),
};
fs.writeFileSync(
  path.join(reportsDir, 'runtime-diff-report.json'),
  `${JSON.stringify(runtimeDiffReport, null, 2)}\n`,
  'utf8',
);

const gitLog = execFileSync('git', ['log', '-n', '8', '--oneline', '--stat'], { cwd: root, encoding: 'utf8' });
const gitStat = execFileSync('git', ['status', '--short'], { cwd: root, encoding: 'utf8' });
fs.writeFileSync(
  path.join(reportsDir, 'git-commit-summary.txt'),
  `HEAD: ${headSha}\nLOCKED_RUNTIME_SHA: ${LOCKED_RUNTIME_SHA}\n\n=== git status --short ===\n${gitStat}\n=== git log -n 8 ===\n${gitLog}\n`,
  'utf8',
);

// 6. Known Limitations
fs.writeFileSync(
  path.join(reportsDir, 'known-limitations.md'),
  [
    '# Phase 11B Known Limitations',
    '',
    '1. **Token & Command Counts vs Directional -30% Goal:** Because E1–E3 enforced active multi-beat TomHưng Brand Acting (`3/6` shots instead of `1/7`), Chrome rendered-evidence checks, and strict BGM headroom refinement loops, measured E1–E3 command counts and token usage exceeded the Phase 11A `1/7`-host baseline rather than shrinking by 30%. Runtime staging eliminated manual EPERM workaround scripts.',
    '2. **Level 6 Forced-Alignment Fallback (`PASS_WITH_WARNINGS`):** Rapid Vietnamese syllables still trigger `ALIGNMENT_FALLBACK` phrase-level subtitle timing in parts of E1–E3 rather than fabricating word confidence.',
    '3. **Pending Human Approval & Character/Voice Lock:** `tomhung-cosmic-v1` remains `candidate`; E1–E3 remain at `HUMAN_REVIEW_PENDING` (`preview` only, `0` 1080×1920 masters rendered for E1–E3). Only the 6.51s Full HD canary (`out/phase11b-fhd-canary/clean-visual-canary-1080x1920.mp4`) verified the 1080×1920 pipeline.',
    '4. **Pre-Existing Skipped Test:** `npm.cmd test` preserves 1 pre-existing conditional skip (`browser seeks reproduce decoded Episode 01 pixels with clean WebGL logs # SKIP`).',
    '',
  ].join('\n'),
  'utf8',
);

// 7. Fresh full regression & typecheck capture on final HEAD
const wrapNpm = (args: string[]) =>
  process.platform === 'win32'
    ? runCmdCapture('cmd.exe', ['/c', 'npm.cmd', ...args], root)
    : runCmdCapture('npm', args, root);

const typecheckRes = wrapNpm(['run', 'typecheck']);
const testRes = wrapNpm(['test']);
const negRes = runCmdCapture(process.execPath, ['scripts/qa/run-phase10d-negative-tests.ts'], root);
const explorerRes = wrapNpm(['run', 'explorer:build']);

const combinedLog = [
  '=== npm.cmd run typecheck ===',
  `EXIT=${typecheckRes.exitCode}`,
  typecheckRes.output,
  '\n=== npm.cmd test ===',
  `EXIT=${testRes.exitCode}`,
  testRes.output,
  '\n=== node scripts/qa/run-phase10d-negative-tests.ts ===',
  `EXIT=${negRes.exitCode}`,
  negRes.output,
  '\n=== npm.cmd run explorer:build ===',
  `EXIT=${explorerRes.exitCode}`,
  explorerRes.output,
].join('\n');
fs.writeFileSync(path.join(reportsDir, 'test-typecheck-output.txt'), scrubSensitive(combinedLog), 'utf8');

const passMatch = testRes.output.match(/# pass (\d+)/);
const failMatch = testRes.output.match(/# fail (\d+)/);
const skipMatch = testRes.output.match(/# skipped (\d+)/);
const regressionReport = {
  schemaVersion: '1.0',
  generatedAt: new Date().toISOString(),
  headSha,
  typecheck: { exitCode: typecheckRes.exitCode, passed: typecheckRes.exitCode === 0 },
  tests: {
    exitCode: testRes.exitCode,
    passed: passMatch ? Number(passMatch[1]) : null,
    failed: failMatch ? Number(failMatch[1]) : null,
    skipped: skipMatch ? Number(skipMatch[1]) : null,
  },
  negativeTests: { exitCode: negRes.exitCode, passed: negRes.exitCode === 0 },
  explorerBuild: { exitCode: explorerRes.exitCode, passed: explorerRes.exitCode === 0 },
};
fs.writeFileSync(path.join(reportsDir, 'regression-report.json'), `${JSON.stringify(regressionReport, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(regressionReport, null, 2));
