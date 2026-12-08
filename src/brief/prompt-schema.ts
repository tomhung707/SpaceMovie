import { z } from 'zod';
import {
  CaptionStyleSchema,
  TransitionSpecSchema,
} from '../../contracts/brief.schema.ts';

export const LlmSceneInputSchema = z.object({
  id: z.string().min(1).optional(),
  narration: z.string().min(1),
  background: z.string().min(1),
  character: z.string().min(1),
  motion: z.string().min(1),
  expression: z.string().min(1),
  camera: z.enum(['static', 'push', 'pull', 'pan-left', 'pan-right']).default('static'),
  transitionIn: TransitionSpecSchema.default({ type: 'cut', overlapFrames: 0 }),
  targetSec: z.number().positive().optional(),
  sfxHints: z
    .array(
      z.object({
        type: z.string().min(1),
        atProgress: z.number().min(0).max(0.95).default(0.5),
        volume: z.number().min(0).max(1).optional(),
      }),
    )
    .default([]),
});

export const LlmBriefInputSchema = z.object({
  schemaVersion: z.literal('1.0').default('1.0'),
  id: z.string().min(1),
  title: z.string().min(1).max(60),
  targetDurationSec: z.number().min(10).max(90).default(60),
  style: z.string().min(1).default('stickman-original-v1'),
  seed: z.number().int().default(42),
  speakingRateWps: z.number().min(1.5).max(4.5).default(2.6),
  captionStyle: CaptionStyleSchema.default({
    fontFamily: 'Arial, sans-serif',
    fontSize: 64,
    color: '#FFFFFF',
    highlight: '#FFE46A',
    outline: '#24313C',
    outlineWidth: 8,
  }),
  scenes: z.array(LlmSceneInputSchema).min(1),
});

export type LlmSceneInput = z.infer<typeof LlmSceneInputSchema>;
export type LlmBriefInput = z.infer<typeof LlmBriefInputSchema>;
