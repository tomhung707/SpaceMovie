import { z } from 'zod';

export const TimingSourceSchema = z.enum(['synthetic', 'aligned-vo']);
export type TimingSource = z.infer<typeof TimingSourceSchema>;

/**
 * Compatible with `@remotion/captions` `Caption` type.
 */
export const RemotionCaptionSchema = z.object({
  text: z.string().min(1),
  startMs: z.number().nonnegative(),
  endMs: z.number().positive(),
  timestampMs: z.number().nullable(),
  confidence: z.number().min(0).max(1).nullable(),
}).superRefine((c, ctx) => {
  if (c.endMs <= c.startMs) {
    ctx.addIssue({
      code: 'custom',
      path: ['endMs'],
      message: 'Caption endMs must be strictly greater than startMs',
    });
  }
});

export type RemotionCaption = z.infer<typeof RemotionCaptionSchema>;

export const VoUtteranceSchema = z.object({
  shotId: z.string().min(1),
  text: z.string().min(1),
  normalizedText: z.string().min(1),
  voiceId: z.string().min(1),
  model: z.string().min(1),
  paramsHash: z.string().regex(/^[0-9a-f]{64}$/),
  audioPath: z.string().min(1),
  durationMs: z.number().int().positive(),
  sampleRate: z.number().int().positive().default(48000),
  timingSource: z.literal('aligned-vo'),
  captions: z.array(RemotionCaptionSchema),
});

export type VoUtterance = z.infer<typeof VoUtteranceSchema>;

export const VoManifestSchema = z.object({
  schemaVersion: z.literal('2.0'),
  briefId: z.string().min(1),
  timingSource: z.literal('aligned-vo'),
  utterances: z.array(VoUtteranceSchema).min(1),
  audioHash: z.string().regex(/^[0-9a-f]{64}$/),
});

export type VoManifest = z.infer<typeof VoManifestSchema>;

export const DuckingConfigSchema = z.object({
  baseGain: z.number().min(0).max(1).default(0.65),
  duckedGain: z.number().min(0).max(1).default(0.25),
  attackFrames: z.number().int().nonnegative().default(3),
  releaseFrames: z.number().int().nonnegative().default(6),
});

export type DuckingConfig = z.infer<typeof DuckingConfigSchema>;

export const SfxCueSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  sfxAssetId: z.string().min(1),
  shotId: z.string().min(1),
  localFrame: z.number().int().nonnegative(),
  globalFrame: z.number().int().nonnegative(),
  durationFrames: z.number().int().positive(),
  volume: z.number().min(0).max(1),
  source: z.enum(['motion-contact', 'manual-brief']),
});

export type SfxCue = z.infer<typeof SfxCueSchema>;
