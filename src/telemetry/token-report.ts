import fs from 'node:fs';
import path from 'node:path';

export interface WorkerTurnTokenSummary {
  worker: 'visual' | 'audio' | 'unknown';
  runId: string;
  logFile: string;
  status: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  wallClockMs: number | null;
  turnCount: number;
  inputTokens: number;
  cachedInputTokens: number;
  uncachedInputTokens: number;
  outputTokens: number;
  reasoningOutputTokens: number;
  reasoningIncludedInOutputTokens: true;
  zeroCostQuotaNote: string;
}

export interface TokenUsageReport {
  schemaVersion: '1.0';
  generatedAt: string;
  phase: string;
  costAndQuotaConversion: 'not_computed_missing_official_pricing_or_quota_api';
  totals: {
    workerCalls: number;
    visualCalls: number;
    audioCalls: number;
    inputTokens: number;
    cachedInputTokens: number;
    uncachedInputTokens: number;
    outputTokens: number;
    reasoningOutputTokens: number;
    reasoningIncludedInOutputTokens: true;
    totalBilledTokensNote: string;
    totalWorkerWallClockMs: number;
  };
  zeroCodexProductionRuns: Array<{
    projectId: string;
    codexCalls: number;
    runtimeFilesChanged: number;
  }>;
  runs: WorkerTurnTokenSummary[];
}

export function inferWorkerFromLogName(filename: string): 'visual' | 'audio' | 'unknown' {
  const base = path.basename(filename).toLowerCase();
  if (base.startsWith('visual-')) return 'visual';
  if (base.startsWith('audio-')) return 'audio';
  return 'unknown';
}

export function parseCodexJsonlUsage(logPath: string): {
  turnCount: number;
  inputTokens: number;
  cachedInputTokens: number;
  uncachedInputTokens: number;
  outputTokens: number;
  reasoningOutputTokens: number;
} {
  if (!fs.existsSync(logPath)) {
    return {
      turnCount: 0,
      inputTokens: 0,
      cachedInputTokens: 0,
      uncachedInputTokens: 0,
      outputTokens: 0,
      reasoningOutputTokens: 0,
    };
  }
  const lines = fs.readFileSync(logPath, 'utf8').split(/\r?\n/);
  let turnCount = 0;
  let inputTokens = 0;
  let cachedInputTokens = 0;
  let outputTokens = 0;
  let reasoningOutputTokens = 0;

  for (const line of lines) {
    if (!line.includes('turn.completed')) continue;
    try {
      const parsed = JSON.parse(line) as {
        type?: string;
        usage?: {
          input_tokens?: number;
          cached_input_tokens?: number;
          output_tokens?: number;
          reasoning_output_tokens?: number;
        };
      };
      if (parsed.type !== 'turn.completed' || !parsed.usage) continue;
      turnCount += 1;
      inputTokens += Math.max(0, Math.trunc(parsed.usage.input_tokens ?? 0));
      cachedInputTokens += Math.max(0, Math.trunc(parsed.usage.cached_input_tokens ?? 0));
      outputTokens += Math.max(0, Math.trunc(parsed.usage.output_tokens ?? 0));
      reasoningOutputTokens += Math.max(0, Math.trunc(parsed.usage.reasoning_output_tokens ?? 0));
    } catch {
      // Ignore malformed lines cleanly
    }
  }

  return {
    turnCount,
    inputTokens,
    cachedInputTokens,
    uncachedInputTokens: Math.max(0, inputTokens - cachedInputTokens),
    outputTokens,
    reasoningOutputTokens,
  };
}

export function buildTokenUsageReport(options: {
  root: string;
  phase: string;
  sinceIso?: string;
  zeroCodexProductionRuns?: TokenUsageReport['zeroCodexProductionRuns'];
}): TokenUsageReport {
  const logsDir = path.join(options.root, '.cache/runner/logs');
  const sinceMs = options.sinceIso ? Date.parse(options.sinceIso) : 0;
  const runs: WorkerTurnTokenSummary[] = [];

  if (fs.existsSync(logsDir)) {
    const files = fs
      .readdirSync(logsDir)
      .filter((f) => f.endsWith('.jsonl'))
      .sort();

    for (const file of files) {
      const fullPath = path.join(logsDir, file);
      const stat = fs.statSync(fullPath);
      if (sinceMs > 0 && stat.mtimeMs < sinceMs) continue;

      const parsed = parseCodexJsonlUsage(fullPath);
      const runId = file.replace(/\.jsonl$/i, '');
      const stateMetaPath = path.join(options.root, '.cache/runner/runs', `${runId}.json`);
      let status: string | null = null;
      let startedAt: string | null = null;
      let finishedAt: string | null = null;
      let wallClockMs: number | null = null;

      if (fs.existsSync(stateMetaPath)) {
        try {
          const meta = JSON.parse(fs.readFileSync(stateMetaPath, 'utf8')) as {
            status?: string;
            startedAt?: string;
            finishedAt?: string;
          };
          status = meta.status ?? null;
          startedAt = meta.startedAt ?? null;
          finishedAt = meta.finishedAt ?? null;
          if (startedAt && finishedAt) {
            wallClockMs = Math.max(0, Date.parse(finishedAt) - Date.parse(startedAt));
          }
        } catch {
          // Ignore invalid run metadata
        }
      }

      runs.push({
        worker: inferWorkerFromLogName(file),
        runId,
        logFile: path.relative(options.root, fullPath).replace(/\\/g, '/'),
        status,
        startedAt,
        finishedAt,
        wallClockMs,
        turnCount: parsed.turnCount,
        inputTokens: parsed.inputTokens,
        cachedInputTokens: parsed.cachedInputTokens,
        uncachedInputTokens: parsed.uncachedInputTokens,
        outputTokens: parsed.outputTokens,
        reasoningOutputTokens: parsed.reasoningOutputTokens,
        reasoningIncludedInOutputTokens: true,
        zeroCostQuotaNote: 'Token-to-cost and quota percentage conversion intentionally omitted (no official quota API).',
      });
    }
  }

  const totals = runs.reduce(
    (acc, run) => {
      acc.workerCalls += 1;
      if (run.worker === 'visual') acc.visualCalls += 1;
      if (run.worker === 'audio') acc.audioCalls += 1;
      acc.inputTokens += run.inputTokens;
      acc.cachedInputTokens += run.cachedInputTokens;
      acc.uncachedInputTokens += run.uncachedInputTokens;
      acc.outputTokens += run.outputTokens;
      acc.reasoningOutputTokens += run.reasoningOutputTokens;
      acc.totalWorkerWallClockMs += run.wallClockMs ?? 0;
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
      totalWorkerWallClockMs: 0,
    },
  );

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    phase: options.phase,
    costAndQuotaConversion: 'not_computed_missing_official_pricing_or_quota_api',
    totals: {
      ...totals,
      reasoningIncludedInOutputTokens: true,
      totalBilledTokensNote:
        'Total tokens = inputTokens (cachedInputTokens + uncachedInputTokens) + outputTokens. reasoningOutputTokens is a subset of outputTokens and is never added twice.',
    },
    zeroCodexProductionRuns: options.zeroCodexProductionRuns ?? [],
    runs,
  };
}
