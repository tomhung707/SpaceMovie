import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { ProductionModeSchema } from '../../contracts/memory.schema.ts';

export const ProductionStageNameSchema = z.enum([
  'validate',
  'asset-plan',
  'speech',
  'compile',
  'mix',
  'qa',
  'preview',
  'contact-sheet',
  'publish-package',
  'master',
]);
export type ProductionStageName = z.infer<typeof ProductionStageNameSchema>;

export const BatchItemStatusSchema = z.enum([
  'draft',
  'researched',
  'script-ready',
  'rendering',
  'qa-failed',
  'awaiting-approval',
  'approved',
  'master-rendered',
  'failed',
]);
export type BatchItemStatus = z.infer<typeof BatchItemStatusSchema>;

export const StageCheckpointSchema = z.object({
  status: z.enum(['pending', 'completed', 'failed']),
  inputHash: z.string().min(1),
  completedAt: z.string().nullable(),
  wallMs: z.number().nonnegative(),
  cacheStatus: z.enum(['hit', 'miss', 'reused']),
  outputs: z.array(z.string()),
  error: z.string().optional(),
});
export type StageCheckpoint = z.infer<typeof StageCheckpointSchema>;

export const ProductionApprovalSchema = z.object({
  status: z.enum(['pending', 'approved', 'changes-requested']),
  approvedBy: z.string().nullable(),
  approvedAt: z.string().nullable(),
  previewHash: z.string().nullable(),
  briefHash: z.string().nullable().optional(),
  runtimeVersion: z.string().nullable().optional(),
  notes: z.string(),
});

export const ProductionStateSchema = z.object({
  schemaVersion: z.literal('1.0'),
  projectId: z.string().min(1),
  topic: z.string().min(1).optional(),
  mode: ProductionModeSchema.optional(),
  targetDurationSec: z
    .object({
      min: z.number().int().positive(),
      max: z.number().int().positive(),
    })
    .optional(),
  status: BatchItemStatusSchema,
  updatedAt: z.string().min(1),
  heartbeatAt: z.string().min(1),
  lastError: z.string().nullable(),
  stages: z.record(z.string(), StageCheckpointSchema),
  pendingStages: z.array(z.string()).optional(),
  failedStages: z.array(z.string()).optional(),
  runtimeLock: z
    .object({
      sha: z.string().optional(),
      version: z.string().min(1),
    })
    .optional(),
  cacheMetadata: z.record(z.string(), z.unknown()).optional(),
  tokenTelemetry: z.record(z.string(), z.unknown()).optional(),
  preferredBgmAssetId: z.string().min(1).optional(),
  productionLockTag: z.string().min(1).optional(),
  approval: ProductionApprovalSchema,
});
export type ProductionState = z.infer<typeof ProductionStateSchema>;

export function writeFileAtomic(targetPath: string, content: string): void {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.${crypto.randomBytes(5).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  let lastErr: unknown;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      fs.renameSync(tmpPath, targetPath);
      return;
    } catch (err) {
      lastErr = err;
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES') break;
      const waitBuf = new Int32Array(new SharedArrayBuffer(4));
      Atomics.wait(waitBuf, 0, 0, 15 * (attempt + 1));
    }
  }
  try {
    fs.rmSync(tmpPath, { force: true });
  } catch {
    // Ignore cleanup error before rethrowing original rename failure.
  }
  throw lastErr;
}

export function stableHash(value: unknown): string {
  const canonical = JSON.stringify(value, (_key, v) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
      );
    }
    return v;
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function hashFileIfExists(filePath: string): string | null {
  if (!fs.existsSync(filePath)) return null;
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(filePath));
  return h.digest('hex');
}

export function productionStatePath(projectDir: string): string {
  return path.join(projectDir, 'production-state.json');
}

export function loadOrCreateProductionState(projectDir: string, projectId: string): ProductionState {
  const stateFile = productionStatePath(projectDir);
  if (fs.existsSync(stateFile)) {
    try {
      const parsed = ProductionStateSchema.safeParse(JSON.parse(fs.readFileSync(stateFile, 'utf8')));
      if (parsed.success) return parsed.data;
    } catch {
      // Corrupted checkpoint JSON: safely invalidate and regenerate fresh state instead of trusting garbage.
    }
  }
  const now = new Date().toISOString();
  return {
    schemaVersion: '1.0',
    projectId,
    status: 'draft',
    updatedAt: now,
    heartbeatAt: now,
    lastError: null,
    stages: {},
    approval: {
      status: 'pending',
      approvedBy: null,
      approvedAt: null,
      previewHash: null,
      briefHash: null,
      runtimeVersion: null,
      notes: 'Awaiting human review of preview video.',
    },
  };
}

export function saveProductionState(projectDir: string, state: ProductionState): void {
  state.updatedAt = new Date().toISOString();
  state.heartbeatAt = state.updatedAt;
  const validated = ProductionStateSchema.parse(state);
  writeFileAtomic(productionStatePath(projectDir), `${JSON.stringify(validated, null, 2)}\n`);
}

export function canSkipStage(
  state: ProductionState,
  stage: ProductionStageName,
  inputHash: string,
  root: string,
): boolean {
  const rec = state.stages[stage];
  if (!rec || rec.status !== 'completed' || rec.inputHash !== inputHash) return false;
  return rec.outputs.every((rel) => {
    const p = path.isAbsolute(rel) ? rel : path.join(root, rel);
    return fs.existsSync(p) && fs.statSync(p).size > 0;
  });
}

export function recordStageCompletion(
  state: ProductionState,
  stage: ProductionStageName,
  data: {
    inputHash: string;
    wallMs: number;
    cacheStatus: 'hit' | 'miss' | 'reused';
    outputs: string[];
  },
): void {
  state.stages[stage] = {
    status: 'completed',
    inputHash: data.inputHash,
    completedAt: new Date().toISOString(),
    wallMs: Math.round(data.wallMs),
    cacheStatus: data.cacheStatus,
    outputs: data.outputs,
  };
  if (state.pendingStages) {
    state.pendingStages = state.pendingStages.filter((s) => s !== stage);
  }
  if (state.failedStages) {
    state.failedStages = state.failedStages.filter((s) => s !== stage);
  }
}

export function recordStageFailure(
  state: ProductionState,
  stage: ProductionStageName,
  errorMessage: string,
  inputHash = 'error',
): void {
  const prev = state.stages[stage];
  state.stages[stage] = {
    status: 'failed',
    inputHash: prev?.inputHash ?? inputHash,
    completedAt: prev?.completedAt ?? null,
    wallMs: prev?.wallMs ?? 0,
    cacheStatus: prev?.cacheStatus ?? 'miss',
    outputs: prev?.outputs ?? [],
    error: errorMessage,
  };
  state.lastError = errorMessage;
  state.status = 'failed';
  const failed = new Set(state.failedStages ?? []);
  failed.add(stage);
  state.failedStages = Array.from(failed);
  state.updatedAt = new Date().toISOString();
}
