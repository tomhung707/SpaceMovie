import { z } from 'zod';

export const WorkerNameSchema = z.enum(['visual', 'audio']);
export type WorkerName = z.infer<typeof WorkerNameSchema>;

/**
 * Structurally forbids `danger-full-access` and any sandbox bypass flags.
 */
export const SafeSandboxModeSchema = z.enum(['read-only', 'workspace-write']);
export type SafeSandboxMode = z.infer<typeof SafeSandboxModeSchema>;

export const ReasoningEffortSchema = z.enum(['low', 'medium', 'high']);
export type ReasoningEffort = z.infer<typeof ReasoningEffortSchema>;

export const WorkerRunStatusSchema = z.enum([
  'idle',
  'running',
  'completed',
  'failed',
  'stopped',
  'quota_exhausted',
]);
export type WorkerRunStatus = z.infer<typeof WorkerRunStatusSchema>;

export type WorkerConfig = {
  name: WorkerName;
  role: string;
  worktree: string;
  branch: string;
  codexHome: string;
  taskQueue: string;
  allowedPrefixes: string[];
};

export const WorkerRunStateSchema = z.object({
  schemaVersion: z.literal('1.0'),
  worker: WorkerNameSchema,
  runId: z.string().min(1),
  status: WorkerRunStatusSchema,
  pid: z.number().int().positive().nullable(),
  sandbox: SafeSandboxModeSchema,
  reasoning: ReasoningEffortSchema,
  sessionId: z.string().nullable(),
  startedAt: z.string().min(1),
  finishedAt: z.string().nullable(),
  exitCode: z.number().int().nullable(),
  worktree: z.string().min(1),
  branch: z.string().min(1),
  taskQueue: z.string().min(1),
  logPath: z.string().min(1),
  stderrPath: z.string().min(1),
  lastMessagePath: z.string().min(1),
  errorSummary: z.string().nullable(),
});
export type WorkerRunState = z.infer<typeof WorkerRunStateSchema>;

export type WorkerReviewResult = {
  worker: WorkerName;
  branch: string;
  baseCommit: string;
  headCommit: string;
  commitsAhead: number;
  changedFiles: string[];
  unauthorizedFiles: string[];
  forbiddenArtifacts: string[];
  dirtyWorktreeFiles: string[];
  passed: boolean;
  reportPath: string;
};
