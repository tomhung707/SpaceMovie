import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertWorkerEnvironment,
  getWorkerConfigs,
  resolveCodexEntry,
} from './config.ts';
import {
  buildExecArgs,
  buildResumeArgs,
  buildWorkerEnv,
  detectQuotaExhaustion,
  redactSecrets,
} from './security.ts';
import {
  getRunnerDirs,
  isPidAlive,
  parseSessionIdFromJsonl,
  readWorkerState,
  tailFileLines,
  writeWorkerState,
} from './state.ts';
import type {
  ReasoningEffort,
  SafeSandboxMode,
  WorkerName,
  WorkerRunState,
} from './types.ts';

export type StartWorkerOptions = {
  sandbox: SafeSandboxMode;
  reasoning?: ReasoningEffort;
  prompt?: string;
  wait?: boolean;
  repoRoot?: string;
};

export type ResumeWorkerOptions = {
  sessionId?: string;
  reasoning?: ReasoningEffort;
  prompt: string;
  wait?: boolean;
  repoRoot?: string;
};

function buildDefaultTaskPrompt(workerName: WorkerName, taskQueueRelPath: string): string {
  return [
    `You are Codex ${workerName === 'visual' ? 'A (Visual)' : 'B (Audio)'}.`,
    `Read AGENTS.md, docs/ARCHITECTURE.md, docs/TEAM.md, and ${taskQueueRelPath}.`,
    'Work strictly inside your owned paths. Do NOT edit contracts/ or another worker directory.',
    'Report branch, commit SHA, modified files, test/typecheck results, and anything unverified.',
  ].join('\n');
}

function runCodexProcess(options: {
  worker: WorkerName;
  args: string[];
  prompt: string;
  sandbox: SafeSandboxMode;
  reasoning: ReasoningEffort;
  wait: boolean;
  repoRoot: string;
}): Promise<WorkerRunState> {
  const { worker, args, prompt, sandbox, reasoning, wait, repoRoot } = options;
  const config = getWorkerConfigs(repoRoot)[worker];
  assertWorkerEnvironment(config);

  const existing = readWorkerState(worker, repoRoot);
  if (existing && existing.status === 'running' && isPidAlive(existing.pid)) {
    throw new Error(
      `Worker "${worker}" is already running (PID ${existing.pid}). Stop it before starting a new run.`,
    );
  }

  const { logsDir } = getRunnerDirs(repoRoot);
  fs.mkdirSync(logsDir, { recursive: true });

  const runId = `${worker}-${Date.now()}`;
  const logPath = path.join(logsDir, `${runId}.jsonl`);
  const stderrPath = path.join(logsDir, `${runId}.stderr.log`);
  const lastMessagePath = path.join(logsDir, `${runId}.last.md`);

  // Replace placeholder last-message arg with real run path
  const resolvedArgs = args.map((a) => (a === '__LAST_MSG__' ? lastMessagePath : a));
  const { command, prefixArgs } = resolveCodexEntry();
  const env = buildWorkerEnv(config.codexHome);

  if (!wait) {
    // Background detached monitor: spawns Node detached helper? No — write prompt file in .cache/runner/logs and spawn codex directly with stdio file descriptors!
    const promptFile = path.join(logsDir, `${runId}.prompt.txt`);
    fs.writeFileSync(promptFile, prompt, 'utf8');
    const inFd = fs.openSync(promptFile, 'r');
    const outFd = fs.openSync(logPath, 'w');
    const errFd = fs.openSync(stderrPath, 'w');

    const child = spawn(command, [...prefixArgs, ...resolvedArgs], {
      cwd: config.worktree,
      env,
      detached: true,
      shell: false,
      stdio: [inFd, outFd, errFd],
    });
    child.unref();

    fs.closeSync(inFd);
    fs.closeSync(outFd);
    fs.closeSync(errFd);

    const state = writeWorkerState(
      {
        schemaVersion: '1.0',
        worker,
        runId,
        status: 'running',
        pid: child.pid ?? null,
        sandbox,
        reasoning,
        sessionId: existing?.sessionId ?? null,
        startedAt: new Date().toISOString(),
        finishedAt: null,
        exitCode: null,
        worktree: config.worktree,
        branch: config.branch,
        taskQueue: config.taskQueue,
        logPath,
        stderrPath,
        lastMessagePath,
        errorSummary: null,
      },
      repoRoot,
    );
    return Promise.resolve(state);
  }

  return new Promise((resolve) => {
    const outStream = fs.createWriteStream(logPath, { encoding: 'utf8' });
    const errStream = fs.createWriteStream(stderrPath, { encoding: 'utf8' });

    const child = spawn(command, [...prefixArgs, ...resolvedArgs], {
      cwd: config.worktree,
      env,
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const initialState = writeWorkerState(
      {
        schemaVersion: '1.0',
        worker,
        runId,
        status: 'running',
        pid: child.pid ?? null,
        sandbox,
        reasoning,
        sessionId: existing?.sessionId ?? null,
        startedAt: new Date().toISOString(),
        finishedAt: null,
        exitCode: null,
        worktree: config.worktree,
        branch: config.branch,
        taskQueue: config.taskQueue,
        logPath,
        stderrPath,
        lastMessagePath,
        errorSummary: null,
      },
      repoRoot,
    );

    let combinedOut = '';
    let combinedErr = '';

    child.stdout.on('data', (chunk: Buffer) => {
      const safe = redactSecrets(chunk.toString('utf8'));
      combinedOut += safe;
      outStream.write(safe);
    });

    child.stderr.on('data', (chunk: Buffer) => {
      const safe = redactSecrets(chunk.toString('utf8'));
      combinedErr += safe;
      errStream.write(safe);
    });

    child.stdin.write(prompt, 'utf8');
    child.stdin.end();

    child.on('close', (code) => {
      outStream.end();
      errStream.end();

      const parsedSessionId =
        parseSessionIdFromJsonl(combinedOut) ?? initialState.sessionId;
      const quotaHit =
        detectQuotaExhaustion(combinedOut) || detectQuotaExhaustion(combinedErr);

      const finalStatus = quotaHit
        ? 'quota_exhausted'
        : code === 0
          ? 'completed'
          : 'failed';

      if (fs.existsSync(lastMessagePath)) {
        const safeMsg = redactSecrets(fs.readFileSync(lastMessagePath, 'utf8'));
        fs.writeFileSync(lastMessagePath, safeMsg, 'utf8');
      }

      const finalState = writeWorkerState(
        {
          ...initialState,
          status: finalStatus,
          pid: null,
          sessionId: parsedSessionId,
          finishedAt: new Date().toISOString(),
          exitCode: code ?? 1,
          errorSummary: quotaHit
            ? 'Quota exhausted or rate limited; stopped cleanly without account switching.'
            : code === 0
              ? null
              : combinedErr.trim().split(/\r?\n/).slice(-3).join(' | ') || `Exited with code ${code}`,
        },
        repoRoot,
      );
      resolve(finalState);
    });
  });
}

export async function startWorkers(
  targets: WorkerName[],
  options: StartWorkerOptions,
): Promise<WorkerRunState[]> {
  const repoRoot = options.repoRoot ?? process.cwd();
  const reasoning = options.reasoning ?? 'high';
  const configs = getWorkerConfigs(repoRoot);

  return Promise.all(
    targets.map((worker) => {
      const cfg = configs[worker];
      const prompt = options.prompt ?? buildDefaultTaskPrompt(worker, cfg.taskQueue);
      const args = buildExecArgs({
        sandbox: options.sandbox,
        reasoning,
        worktree: cfg.worktree,
        lastMessagePath: '__LAST_MSG__',
      });
      return runCodexProcess({
        worker,
        args,
        prompt,
        sandbox: options.sandbox,
        reasoning,
        wait: Boolean(options.wait),
        repoRoot,
      });
    }),
  );
}

export async function resumeWorker(
  worker: WorkerName,
  options: ResumeWorkerOptions,
): Promise<WorkerRunState> {
  const repoRoot = options.repoRoot ?? process.cwd();
  const reasoning = options.reasoning ?? 'high';
  const existing = readWorkerState(worker, repoRoot);
  const sessionId = options.sessionId ?? existing?.sessionId ?? null;
  const sandbox = existing?.sandbox ?? 'read-only';

  const args = buildResumeArgs({
    sessionId,
    reasoning,
    lastMessagePath: '__LAST_MSG__',
  });

  return runCodexProcess({
    worker,
    args,
    prompt: options.prompt,
    sandbox,
    reasoning,
    wait: Boolean(options.wait),
    repoRoot,
  });
}

export function getWorkerStatuses(
  targets: WorkerName[],
  options: { repoRoot?: string; tailLines?: number } = {},
) {
  const repoRoot = options.repoRoot ?? process.cwd();
  const tailLines = options.tailLines ?? 15;
  const configs = getWorkerConfigs(repoRoot);

  return targets.map((worker) => {
    const cfg = configs[worker];
    let state = readWorkerState(worker, repoRoot);
    if (!state) {
      return {
        worker,
        status: 'idle' as const,
        worktree: cfg.worktree,
        branch: cfg.branch,
        taskQueue: cfg.taskQueue,
        codexHomeExists: fs.existsSync(cfg.codexHome),
        sessionId: null,
        lastMessage: null,
        logTail: [] as string[],
      };
    }

    if (state.status === 'running' && !isPidAlive(state.pid)) {
      const logText = fs.existsSync(state.logPath)
        ? redactSecrets(fs.readFileSync(state.logPath, 'utf8'))
        : '';
      const errText = fs.existsSync(state.stderrPath)
        ? redactSecrets(fs.readFileSync(state.stderrPath, 'utf8'))
        : '';
      const quotaHit =
        detectQuotaExhaustion(logText) || detectQuotaExhaustion(errText);
      const hasLastMsg = fs.existsSync(state.lastMessagePath);
      const sessionId = parseSessionIdFromJsonl(logText) ?? state.sessionId;
      state = writeWorkerState(
        {
          ...state,
          status: quotaHit
            ? 'quota_exhausted'
            : hasLastMsg
              ? 'completed'
              : 'failed',
          pid: null,
          sessionId,
          finishedAt: new Date().toISOString(),
        },
        repoRoot,
      );
    }

    const lastMessage = fs.existsSync(state.lastMessagePath)
      ? redactSecrets(fs.readFileSync(state.lastMessagePath, 'utf8')).trim()
      : null;

    return {
      ...state,
      codexHomeExists: fs.existsSync(cfg.codexHome),
      lastMessage,
      logTail: tailFileLines(state.logPath, tailLines).map(redactSecrets),
    };
  });
}

export function stopWorkers(
  targets: WorkerName[],
  repoRoot: string = process.cwd(),
): WorkerRunState[] {
  const results: WorkerRunState[] = [];
  for (const worker of targets) {
    const state = readWorkerState(worker, repoRoot);
    if (!state) continue;
    if (state.pid && isPidAlive(state.pid)) {
      if (process.platform === 'win32') {
        try {
          execFileSync('taskkill', ['/PID', String(state.pid), '/T', '/F'], {
            stdio: 'ignore',
          });
        } catch {
          // Process may have exited between check and taskkill
        }
      } else {
        try {
          process.kill(state.pid, 'SIGTERM');
        } catch {
          // ignore
        }
      }
    }
    results.push(
      writeWorkerState(
        {
          ...state,
          status: 'stopped',
          pid: null,
          finishedAt: new Date().toISOString(),
          errorSummary: 'Stopped manually by Lead runner.',
        },
        repoRoot,
      ),
    );
  }
  return results;
}
