import fs from 'node:fs';
import path from 'node:path';
import { getWorkerConfigs } from '../../src/runner/config.ts';
import {
  getWorkerStatuses,
  resumeWorker,
  startWorkers,
  stopWorkers,
} from '../../src/runner/orchestrator.ts';
import { reviewWorkerBranch } from '../../src/runner/review.ts';
import {
  ReasoningEffortSchema,
  SafeSandboxModeSchema,
  type WorkerName,
} from '../../src/runner/types.ts';

function getArg(args: string[], prefix: string): string | undefined {
  return args.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

function parseTargets(arg: string | undefined): WorkerName[] {
  if (!arg || arg === 'all') return ['visual', 'audio'];
  if (arg === 'visual' || arg === 'audio') return [arg];
  throw new Error(`Invalid target "${arg}". Expected visual, audio, or all.`);
}

async function main() {
  const [command, rawTarget, ...rest] = process.argv.slice(2);
  const allArgs = [rawTarget, ...rest].filter((x): x is string => Boolean(x));

  if (!command || command === '--help' || command === '-h') {
    console.log(
      [
        'Usage:',
        '  codex-runner start <visual|audio|all> [--mode=read-only|workspace-write] [--reasoning=high|medium|low] [--prompt="..."] [--prompt-file=...] [--wait]',
        '  codex-runner status [visual|audio|all] [--tail=15]',
        '  codex-runner stop <visual|audio|all>',
        '  codex-runner review [visual|audio|all]',
        '  codex-runner resume <visual|audio> [--session=<id>] [--reasoning=high] [--prompt="..."] [--wait]',
      ].join('\n'),
    );
    return;
  }

  const targets = parseTargets(rawTarget?.startsWith('--') ? 'all' : rawTarget);

  if (command === 'start') {
    const mode = SafeSandboxModeSchema.parse(getArg(allArgs, '--mode=') ?? 'read-only');
    const reasoning = ReasoningEffortSchema.parse(getArg(allArgs, '--reasoning=') ?? 'high');
    const wait = allArgs.includes('--wait');
    const promptFile = getArg(allArgs, '--prompt-file=');
    const prompt = promptFile
      ? fs.readFileSync(path.resolve(process.cwd(), promptFile), 'utf8')
      : getArg(allArgs, '--prompt=');

    const results = await startWorkers(targets, {
      sandbox: mode,
      reasoning,
      prompt,
      wait,
    });
    console.log(JSON.stringify(results, null, 2));
    if (wait && results.some((r) => r.status === 'failed' || r.status === 'quota_exhausted')) {
      process.exit(1);
    }
    return;
  }

  if (command === 'status') {
    const tail = Number(getArg(allArgs, '--tail=') ?? 15);
    const statuses = getWorkerStatuses(targets, { tailLines: tail });
    console.log(JSON.stringify(statuses, null, 2));
    return;
  }

  if (command === 'stop') {
    const stopped = stopWorkers(targets);
    console.log(JSON.stringify(stopped, null, 2));
    return;
  }

  if (command === 'review') {
    const configs = getWorkerConfigs();
    const reports = targets.map((w) => reviewWorkerBranch(configs[w]));
    console.log(JSON.stringify(reports, null, 2));
    if (reports.some((r) => !r.passed)) {
      process.exit(1);
    }
    return;
  }

  if (command === 'resume') {
    if (targets.length !== 1) {
      throw new Error('resume requires a single worker target: visual or audio.');
    }
    const reasoning = ReasoningEffortSchema.parse(getArg(allArgs, '--reasoning=') ?? 'high');
    const sessionId = getArg(allArgs, '--session=');
    const wait = allArgs.includes('--wait');
    const promptFile = getArg(allArgs, '--prompt-file=');
    const prompt = promptFile
      ? fs.readFileSync(path.resolve(process.cwd(), promptFile), 'utf8')
      : getArg(allArgs, '--prompt=') ?? 'Continue your assigned task queue and report status.';

    const result = await resumeWorker(targets[0], {
      sessionId,
      reasoning,
      prompt,
      wait,
    });
    console.log(JSON.stringify(result, null, 2));
    if (wait && (result.status === 'failed' || result.status === 'quota_exhausted')) {
      process.exit(1);
    }
    return;
  }

  throw new Error(`Unknown command "${command}".`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
