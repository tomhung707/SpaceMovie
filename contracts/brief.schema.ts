import { z } from 'zod';
import { TimingSourceSchema } from './audio.schema.ts';
import { HexColorSchema } from './registry.schema.ts';

const nonNegInt = z.number().int().nonnegative();
const posInt = z.number().int().positive();

export const CaptionStyleSchema = z.object({
  fontFamily: z.string().min(1),
  fontSize: z.number().min(30).max(100),
  color: HexColorSchema,
  highlight: HexColorSchema,
  outline: HexColorSchema,
  outlineWidth: z.number().min(0).max(20),
});

export type CaptionStyle = z.infer<typeof CaptionStyleSchema>;

export const TransitionSpecSchema = z.object({
  type: z.enum(['cut', 'fade', 'slide', 'wipe']),
  overlapFrames: nonNegInt,
});

export type TransitionSpec = z.infer<typeof TransitionSpecSchema>;

export const SyntheticWordSchema = z.object({
  text: z.string().min(1),
  startFrame: nonNegInt,
  endFrame: posInt,
});

export type SyntheticWord = z.infer<typeof SyntheticWordSchema>;

export const BriefEventSchema = z.object({
  type: z.string().min(1),
  frame: nonNegInt,
  volume: z.number().min(0).max(1).optional(),
});

export type BriefEvent = z.infer<typeof BriefEventSchema>;

export const BriefShotSchema = z.object({
  id: z.string().min(1),
  durationFrames: posInt.optional(),
  minDurationFrames: posInt.optional(),
  padStartFrames: nonNegInt.default(0),
  padEndFrames: nonNegInt.default(0),
  background: z.string().min(1),
  character: z.string().min(1),
  motion: z.string().min(1),
  expression: z.string().min(1),
  camera: z.enum(['static', 'push', 'pull', 'pan-left', 'pan-right']),
  transitionIn: TransitionSpecSchema.default({ type: 'cut', overlapFrames: 0 }),
  dialogueText: z.string().optional(),
  voiceId: z.string().min(1).optional(),
  caption: z.array(SyntheticWordSchema).default([]),
  events: z.array(BriefEventSchema).default([]),
});

export type BriefShot = z.infer<typeof BriefShotSchema>;

export const BriefSchema = z
  .object({
    schemaVersion: z.literal('2.0'),
    id: z.string().min(1),
    title: z.string().min(1).max(60),
    width: z.literal(1080),
    height: z.literal(1920),
    fps: z.literal(30),
    seed: z.number().int().default(42),
    style: z.string().min(1),
    timingSource: TimingSourceSchema,
    caption: CaptionStyleSchema,
    shots: z.array(BriefShotSchema).min(1),
  })
  .superRefine((brief, ctx) => {
    const seenIds = new Set<string>();
    for (const [i, shot] of brief.shots.entries()) {
      if (seenIds.has(shot.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['shots', i, 'id'],
          message: `Duplicate shot id: ${shot.id}`,
        });
      }
      seenIds.add(shot.id);

      if (i === 0 && shot.transitionIn.overlapFrames !== 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['shots', i, 'transitionIn', 'overlapFrames'],
          message: 'First shot cannot have transitionIn overlapFrames > 0',
        });
      }

      if (brief.timingSource === 'synthetic' && shot.durationFrames === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['shots', i, 'durationFrames'],
          message: 'durationFrames is required when timingSource is synthetic',
        });
      }

      if (shot.durationFrames !== undefined) {
        let prevEnd = 0;
        for (const [j, word] of shot.caption.entries()) {
          if (
            word.startFrame < prevEnd ||
            word.endFrame <= word.startFrame ||
            word.endFrame > shot.durationFrames
          ) {
            ctx.addIssue({
              code: 'custom',
              path: ['shots', i, 'caption', j],
              message: 'Invalid or overlapping synthetic word timing',
            });
          }
          prevEnd = word.endFrame;
        }
        for (const [k, ev] of shot.events.entries()) {
          if (ev.frame >= shot.durationFrames) {
            ctx.addIssue({
              code: 'custom',
              path: ['shots', i, 'events', k, 'frame'],
              message: 'Event frame must be strictly inside shot durationFrames',
            });
          }
        }
      }
    }
  });

export type Brief = z.infer<typeof BriefSchema>;
