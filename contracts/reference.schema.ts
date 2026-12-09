import { z } from 'zod';
import { HexColorSchema } from './registry.schema.ts';
import { StyleDimensionSchema } from './style.schema.ts';

export const ReferenceVideoMetaSchema = z.object({
  id: z.string().min(1),
  sourcePathOrUrl: z.string().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  durationSec: z.number().positive(),
  fps: z.number().positive(),
});

export const ReaVideoShotSchema = z.object({
  shotId: z.string().min(1),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  productionType: z.enum([
    'code-motion',
    '2d-animation',
    'live-action',
    '3d',
    'screen-recording',
    'hybrid',
  ]),
  cameraNote: z.string(),
  captionDensityWps: z.number().nonnegative().optional(),
});

export const ReaVideoSummarySchema = z.object({
  schemaVersion: z.literal('1.0'),
  video: ReferenceVideoMetaSchema,
  shots: z.array(ReaVideoShotSchema).min(1),
  medianShotDurationSec: z.number().positive(),
  reportPath: z.string().min(1),
});

export const StyleDnaSchema = z.object({
  schemaVersion: z.literal('1.0'),
  dnaId: z.string().min(1),
  targetDimension: StyleDimensionSchema,
  sourceVideoHashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)).min(1),
  pacing: z.object({
    avgShotSec: z.number().positive(),
    cutCadence: z.enum(['fast', 'medium', 'calm']),
    transitionBias: z.enum(['cut', 'fade', 'slide', 'wipe']),
  }),
  colorPalette: z.array(HexColorSchema).min(3).max(8),
  lineTreatment: z.string().min(1),
  motionPrinciples: z.array(z.string().min(1)).min(1),
  captionLayout: z.object({
    position: z.enum(['mobile-safe-bottom', 'landscape-safe-bottom']),
    wordsPerPage: z.number().int().min(1).max(12),
  }),
  auditStatus: z.enum(['unverified', 'verified-cleared', 'restricted-nc', 'rejected']).default('unverified'),
  ipCleared: z.boolean().default(false),
  licenseAuditPassed: z.boolean().default(false),
  evidenceTiers: z
    .object({
      measured: z.array(z.string()),
      visualSemanticReview: z.array(z.string()).optional(),
      inferred: z.array(z.string()),
      humanApproved: z.array(z.string()),
    })
    .optional(),
});

export const ReferenceCacheRecordSchema = z.object({
  schemaVersion: z.literal('1.0'),
  cacheKey: z.string().min(1),
  dependencyHash: z.string().regex(/^[0-9a-f]{64}$/),
  reaVideoSummary: ReaVideoSummarySchema,
  styleDna: StyleDnaSchema.optional(),
});

export type ReferenceVideoMeta = z.infer<typeof ReferenceVideoMetaSchema>;
export type ReaVideoSummary = z.infer<typeof ReaVideoSummarySchema>;
export type StyleDna = z.infer<typeof StyleDnaSchema>;
export type ReferenceCacheRecord = z.infer<typeof ReferenceCacheRecordSchema>;
