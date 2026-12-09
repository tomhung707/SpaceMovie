import fs from 'node:fs';
import path from 'node:path';
import {
  WorkerRunStateSchema,
  type WorkerName,
  type WorkerRunState,
} from './types.ts';

export function getRunnerDirs(repoRoot: string = process.cwd()) {
  const root = path.resolve(repoRoot, '.cache', 'runner');
  return {
    root,
    stateDir: path.join(root, 'state'),
    logsDir: path.join(root, 'logs'),
    reviewsDir: path.join(root, 'reviews'),
  };
}

export function getWorkerStatePath(worker: WorkerName, repoRoot: string = process.cwd()): string {
  return path.join(getRunnerDirs(repoRoot).stateDir, `${worker}.json`);
}

export function readWorkerState(
  worker: WorkerName,
  repoRoot: string = process.cwd(),
): WorkerRunState | null {
  const filePath = getWorkerStatePath(worker, repoRoot);
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const parsed = WorkerRunStateSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeWorkerState(
  state: WorkerRunState,
  repoRoot: string = process.cwd(),
): WorkerRunState {
  const validated = WorkerRunStateSchema.parse(state);
  const filePath = getWorkerStatePath(validated.worker, repoRoot);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(validated, null, 2)}\n`, 'utf8');
  return validated;
}

export function isPidAlive(pid: number | null): boolean {
  if (!pid || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function parseSessionIdFromJsonl(jsonlText: string): string | null {
  for (const line of jsonlText.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;
    try {
      const obj = JSON.parse(trimmed) as {
        thread_id?: string;
        session_id?: string;
        thread?: { id?: string };
      };
      const found = obj.thread_id ?? obj.session_id ?? obj.thread?.id;
      if (typeof found === 'string' && found.length > 0) {
        return found;
      }
    } catch {
      // Ignore non-JSON lines
    }
  }
  return null;
}

export function tailFileLines(filePath: string, maxLines: number = 20): string[] {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs
    .readFileSync(filePath, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.length > 0);
  return lines.slice(-Math.max(1, maxLines));
}
