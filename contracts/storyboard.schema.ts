import { z } from 'zod';
import { RemotionCaptionSchema, TimingSourceSchema } from './audio.schema.ts';
import { BriefEventSchema, CaptionStyleSchema, TransitionSpecSchema } from './brief.schema.ts';

export const StoryboardShotSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().nonnegative(),
  durationFrames: z.number().int().positive(),
  durationSource: z.enum(['audio-vo', 'brief-manual']),
  padStartFrames: z.number().int().nonnegative().default(0),
  padEndFrames: z.number().int().nonnegative().default(0),
  background: z.string().min(1),
  character: z.string().min(1),
  motion: z.string().min(1),
  expression: z.string().min(1),
  camera: z.enum(['static', 'push', 'pull', 'pan-left', 'pan-right']),
  transitionIn: TransitionSpecSchema,
  dialogueText: z.string().optional(),
  voiceId: z.string().min(1).optional(),
  voPath: z.string().min(1).optional(),
  captions: z.array(RemotionCaptionSchema),
  manualEvents: z.array(BriefEventSchema),
});

export type StoryboardShot = z.infer<typeof StoryboardShotSchema>;

export const StoryboardSchema = z.object({
  schemaVersion: z.literal('2.0'),
  briefId: z.string().min(1),
  title: z.string().min(1),
  width: z.literal(1080),
  height: z.literal(1920),
  fps: z.literal(30),
  seed: z.number().int(),
  style: z.string().min(1),
  timingSource: TimingSourceSchema,
  captionStyle: CaptionStyleSchema,
  shots: z.array(StoryboardShotSchema).min(1),
});

export type Storyboard = z.infer<typeof StoryboardSchema>;
