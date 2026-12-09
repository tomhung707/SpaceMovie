import { z } from 'zod';

export const StageTimingSchema = z.object({
  stage: z.string().min(1),
  wallMs: z.number().nonnegative(),
  worker: z.enum(['lead', 'visual', 'audio']).default('lead'),
  notes: z.string().optional(),
});

export const OfficialQuotaStatusSchema = z.object({
  source: z.enum(['official-cli', 'unavailable']),
  status: z.enum(['ok', 'quota_exhausted', 'unknown']),
  detail: z.string().optional(),
});

export const TokenUsageSchema = z.object({
  source: z.enum(['codex-cli-json', 'unavailable']),
  inputTokens: z.number().int().nonnegative().nullable(),
  cachedInputTokens: z.number().int().nonnegative().nullable(),
  uncachedInputTokens: z.number().int().nonnegative().nullable().optional(),
  outputTokens: z.number().int().nonnegative().nullable(),
  // Subset already included inside outputTokens; never sum outputTokens + reasoningOutputTokens.
  reasoningOutputTokens: z.number().int().nonnegative().nullable().optional(),
  modelCalls: z.number().int().nonnegative(),
  retries: z.number().int().nonnegative(),
});

export const ProductionTelemetrySchema = z.object({
  schemaVersion: z.literal('1.0'),
  projectId: z.string().min(1),
  createdAt: z.string().min(1),
  model: z.string().min(1),
  reasoningLevel: z.string().min(1),
  tokenUsage: TokenUsageSchema,
  quotaStatus: OfficialQuotaStatusSchema,
  workerRuntimeMs: z.object({
    visual: z.number().nonnegative(),
    audio: z.number().nonnegative(),
  }),
  assets: z.object({
    newAssetsCreated: z.number().int().nonnegative(),
    existingAssetsReused: z.number().int().nonnegative(),
  }),
  cacheRates: z.object({
    renderCacheHitRate: z.number().min(0).max(1),
    ttsCacheHitRate: z.number().min(0).max(1),
    alignmentCacheHitRate: z.number().min(0).max(1),
  }),
  stageTimings: z.array(StageTimingSchema),
  totalWallMs: z.number().nonnegative(),
});

export type ProductionTelemetry = z.infer<typeof ProductionTelemetrySchema>;
