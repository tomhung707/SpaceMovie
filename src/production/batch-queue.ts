import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { z } from 'zod';
import type { AudioMixPreset } from '../../contracts/audio.schema.ts';
import type { ProductionMode } from '../../contracts/memory.schema.ts';
import {
  BatchItemStatusSchema,
  writeFileAtomic,
  type BatchItemStatus,
} from './checkpoint.ts';
import { runFullProduction } from './pipeline.ts';

export const BatchQueueItemSchema = z.object({
  projectId: z.string().min(1),
  projectDir: z.string().min(1),
  status: BatchItemStatusSchema,
  attempts: z.number().int().nonnegative(),
  timeoutMs: z.number().int().positive(),
  heartbeatAt: z.string().nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  wallMs: z.number().nonnegative().nullable(),
  error: z.string().nullable(),
});
export type BatchQueueItem = z.infer<typeof BatchQueueItemSchema>;

export const BatchQueueSchema = z.object({
  schemaVersion: z.literal('1.0'),
  maxGpuConcurrency: z.literal(1),
  autoUpload: z.literal(false),
  updatedAt: z.string().min(1),
  items: z.array(BatchQueueItemSchema),
});
export type BatchQueue = z.infer<typeof BatchQueueSchema>;

export type BatchExecutor = (item: BatchQueueItem) => Promise<{ status: BatchItemStatus }>;

export function loadOrCreateQueue(queuePath: string): BatchQueue {
  if (fs.existsSync(queuePath)) {
    return BatchQueueSchema.parse(JSON.parse(fs.readFileSync(queuePath, 'utf8')));
  }
  const initial: BatchQueue = {
    schemaVersion: '1.0',
    maxGpuConcurrency: 1,
    autoUpload: false,
    updatedAt: new Date().toISOString(),
    items: [],
  };
  writeFileAtomic(queuePath, `${JSON.stringify(initial, null, 2)}\n`);
  return initial;
}

export function saveQueue(queuePath: string, queue: BatchQueue): void {
  queue.updatedAt = new Date().toISOString();
  const validated = BatchQueueSchema.parse(queue);
  writeFileAtomic(queuePath, `${JSON.stringify(validated, null, 2)}\n`);
}

export function enqueueProject(options: {
  root?: string;
  queuePath: string;
  projectDir: string;
  status?: BatchItemStatus;
  timeoutMs?: number;
}): BatchQueue {
  const root = options.root ?? process.cwd();
  const queue = loadOrCreateQueue(options.queuePath);
  const relDir = path.relative(root, path.resolve(root, options.projectDir)).replace(/\\/g, '/');
  const projectId = path.basename(relDir);
  if (!queue.items.some((i) => i.projectId === projectId)) {
    queue.items.push({
      projectId,
      projectDir: relDir,
      status: options.status ?? 'script-ready',
      attempts: 0,
      timeoutMs: options.timeoutMs ?? 600_000,
      heartbeatAt: null,
      startedAt: null,
      finishedAt: null,
      wallMs: null,
      error: null,
    });
    saveQueue(options.queuePath, queue);
  }
  return queue;
}

async function runWithTimeoutAndHeartbeat<T>(
  work: Promise<T>,
  timeoutMs: number,
  onHeartbeat: () => void,
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const beat = setInterval(onHeartbeat, 10_000);
  try {
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Batch item exceeded timeout (${timeoutMs}ms)`)),
        timeoutMs,
      );
    });
    return await Promise.race([work, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
    clearInterval(beat);
  }
}

export async function processBatchQueue(options: {
  root?: string;
  queuePath: string;
  resume?: boolean;
  executor?: BatchExecutor;
  audioPreset?: AudioMixPreset;
  preferredBgmAssetId?: string;
  mode?: ProductionMode;
  concurrency?: number;
}): Promise<BatchQueue> {
  const root = options.root ?? process.cwd();
  const queue = loadOrCreateQueue(options.queuePath);

  const defaultExecutor: BatchExecutor = async (item) => {
    const res = await runFullProduction({
      root,
      projectDir: item.projectDir,
      force: false,
      previewOnly: true,
      bundle: true,
      mode: options.mode ?? 'quality',
      concurrency: options.concurrency ?? 4,
      audioPreset: options.audioPreset,
      preferredBgmAssetId: options.preferredBgmAssetId,
    });
    if (res.qaSummary.overallQaStatus === 'FAIL' || res.qaSummary.overallQaStatus === 'NOT_RUN') {
      throw new Error(`QA failed or incomplete for ${item.projectDir}: ${res.qaSummary.overallQaStatus}`);
    }
    return { status: res.state.status };
  };
  const execute = options.executor ?? defaultExecutor;

  // Enforce sequential GPU execution (maxGpuConcurrency = 1) and fault isolation across items.
  for (const item of queue.items) {
    const runnableOnRun = item.status === 'draft' || item.status === 'researched' || item.status === 'script-ready' || item.status === 'rendering';
    const runnableOnResume = runnableOnRun || item.status === 'failed' || item.status === 'qa-failed';
    if (options.resume ? !runnableOnResume : !runnableOnRun) {
      continue;
    }

    item.status = 'rendering';
    item.attempts += 1;
    item.startedAt = new Date().toISOString();
    item.heartbeatAt = item.startedAt;
    item.error = null;
    saveQueue(options.queuePath, queue);

    const t0 = performance.now();
    try {
      const outcome = await runWithTimeoutAndHeartbeat(
        execute(item),
        item.timeoutMs,
        () => {
          item.heartbeatAt = new Date().toISOString();
          saveQueue(options.queuePath, queue);
        },
      );
      item.status = outcome.status;
      item.finishedAt = new Date().toISOString();
      item.heartbeatAt = item.finishedAt;
      item.wallMs = Math.round(performance.now() - t0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      item.status = msg.includes('QA failed') ? 'qa-failed' : 'failed';
      item.error = msg;
      item.finishedAt = new Date().toISOString();
      item.heartbeatAt = item.finishedAt;
      item.wallMs = Math.round(performance.now() - t0);
    }
    saveQueue(options.queuePath, queue);
  }

  return queue;
}
