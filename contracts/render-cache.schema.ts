import { z } from 'zod';
import { QualityProfileSchema } from './brief.schema.ts';

export const RenderSegmentStatusSchema = z.enum(['cached', 'rendered', 'failed']);

export const RenderSegmentRecordSchema = z.object({
  segmentId: z.string().min(1),
  chapterId: z.string().optional(),
  shotIds: z.array(z.string().min(1)).min(1),
  startFrame: z.number().int().nonnegative(),
  endFrame: z.number().int().positive(),
  frameCount: z.number().int().positive(),
  dependencyHash: z.string().regex(/^[0-9a-f]{64}$/),
  outputPath: z.string().min(1),
  status: RenderSegmentStatusSchema,
  renderWallMs: z.number().nonnegative(),
  renderedAt: z.string().min(1),
});

export const RenderManifestSchema = z.object({
  schemaVersion: z.literal('1.0'),
  briefId: z.string().min(1),
  engineVersion: z.string().min(1),
  qualityProfile: QualityProfileSchema,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  fps: z.number().int().positive(),
  segments: z.array(RenderSegmentRecordSchema),
  cacheHits: z.number().int().nonnegative(),
  cacheMisses: z.number().int().nonnegative(),
  finalOutputPath: z.string().optional(),
  updatedAt: z.string().min(1),
});

export type RenderSegmentRecord = z.infer<typeof RenderSegmentRecordSchema>;
export type RenderManifest = z.infer<typeof RenderManifestSchema>;
