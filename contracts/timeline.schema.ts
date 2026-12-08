import { z } from 'zod';
import {
  DuckingConfigSchema,
  RemotionCaptionSchema,
  SfxCueSchema,
  TimingSourceSchema,
} from './audio.schema.ts';
import { CaptionStyleSchema, TransitionSpecSchema } from './brief.schema.ts';

const nonNegInt = z.number().int().nonnegative();
const posInt = z.number().int().positive();

export const ContactEventSchema = z.object({
  type: z.string().min(1),
  localFrame: nonNegInt,
  intensity: z.number().min(0).max(1).default(1),
});

export type ContactEvent = z.infer<typeof ContactEventSchema>;

export const CompiledCaptionTokenSchema = RemotionCaptionSchema.extend({
  startFrame: nonNegInt,
  endFrame: posInt,
  globalStartFrame: nonNegInt,
  globalEndFrame: posInt,
});

export type CompiledCaptionToken = z.infer<typeof CompiledCaptionTokenSchema>;

export const VoSpanSchema = z.object({
  shotId: z.string().min(1),
  audioPath: z.string().min(1),
  globalStartFrame: nonNegInt,
  globalEndFrame: posInt,
  durationFrames: posInt,
});

export type VoSpan = z.infer<typeof VoSpanSchema>;

export const CompiledShotSchema = z.object({
  id: z.string().min(1),
  index: nonNegInt,
  localDurationFrames: posInt,
  globalStartFrame: nonNegInt,
  globalEndFrame: posInt,
  transitionIn: TransitionSpecSchema,
  background: z.string().min(1),
  character: z.string().min(1),
  motion: z.string().min(1),
  expression: z.string().min(1),
  camera: z.enum(['static', 'push', 'pull', 'pan-left', 'pan-right']),
  seed: z.number().int(),
  captions: z.array(CompiledCaptionTokenSchema),
  contactEvents: z.array(ContactEventSchema),
});

export type CompiledShot = z.infer<typeof CompiledShotSchema>;

export const CompiledTimelineSchema = z
  .object({
    schemaVersion: z.literal('2.0'),
    briefId: z.string().min(1),
    title: z.string().min(1),
    width: z.literal(1080),
    height: z.literal(1920),
    fps: z.literal(30),
    totalFrames: posInt,
    totalDurationMs: posInt,
    style: z.string().min(1),
    timingSource: TimingSourceSchema,
    captionStyle: CaptionStyleSchema,
    shots: z.array(CompiledShotSchema).min(1),
    voSpans: z.array(VoSpanSchema),
    sfxCues: z.array(SfxCueSchema),
    ducking: DuckingConfigSchema,
  })
  .superRefine((tl, ctx) => {
    const shotMap = new Map<string, CompiledShot>();
    for (const [i, shot] of tl.shots.entries()) {
      if (shotMap.has(shot.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['shots', i, 'id'],
          message: `Duplicate compiled shot id: ${shot.id}`,
        });
      }
      shotMap.set(shot.id, shot);

      if (shot.globalEndFrame - shot.globalStartFrame !== shot.localDurationFrames) {
        ctx.addIssue({
          code: 'custom',
          path: ['shots', i, 'globalEndFrame'],
          message: 'Shot global span must match localDurationFrames',
        });
      }

      if (shot.globalEndFrame > tl.totalFrames) {
        ctx.addIssue({
          code: 'custom',
          path: ['shots', i, 'globalEndFrame'],
          message: 'Shot globalEndFrame exceeds totalFrames',
        });
      }

      if (i === 0 && shot.transitionIn.overlapFrames !== 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['shots', i, 'transitionIn', 'overlapFrames'],
          message: 'First shot overlapFrames must be 0',
        });
      }

      if (i > 0) {
        const prev = tl.shots[i - 1];
        const maxOverlap = Math.min(prev.localDurationFrames, shot.localDurationFrames);
        if (shot.transitionIn.overlapFrames >= maxOverlap) {
          ctx.addIssue({
            code: 'custom',
            path: ['shots', i, 'transitionIn', 'overlapFrames'],
            message: 'Transition overlapFrames must be shorter than adjacent shots',
          });
        }
        const expectedStart = prev.globalEndFrame - shot.transitionIn.overlapFrames;
        if (shot.globalStartFrame !== expectedStart) {
          ctx.addIssue({
            code: 'custom',
            path: ['shots', i, 'globalStartFrame'],
            message: `Expected globalStartFrame ${expectedStart}, got ${shot.globalStartFrame}`,
          });
        }
      }

      for (const [j, cap] of shot.captions.entries()) {
        if (
          cap.endFrame <= cap.startFrame ||
          cap.endFrame > shot.localDurationFrames ||
          cap.globalStartFrame !== shot.globalStartFrame + cap.startFrame ||
          cap.globalEndFrame !== shot.globalStartFrame + cap.endFrame ||
          cap.globalEndFrame > tl.totalFrames
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['shots', i, 'captions', j],
            message: 'Caption local/global frame bounds invalid',
          });
        }
      }

      for (const [k, ev] of shot.contactEvents.entries()) {
        if (ev.localFrame >= shot.localDurationFrames) {
          ctx.addIssue({
            code: 'custom',
            path: ['shots', i, 'contactEvents', k, 'localFrame'],
            message: 'Contact event localFrame outside shot bounds',
          });
        }
      }
    }

    const lastShot = tl.shots[tl.shots.length - 1];
    if (lastShot.globalEndFrame !== tl.totalFrames) {
      ctx.addIssue({
        code: 'custom',
        path: ['totalFrames'],
        message: `totalFrames (${tl.totalFrames}) must equal last shot globalEndFrame (${lastShot.globalEndFrame})`,
      });
    }

    for (const [i, span] of tl.voSpans.entries()) {
      if (span.globalEndFrame > tl.totalFrames || span.globalEndFrame <= span.globalStartFrame) {
        ctx.addIssue({
          code: 'custom',
          path: ['voSpans', i],
          message: 'VO span outside timeline bounds',
        });
      }
    }

    for (const [i, cue] of tl.sfxCues.entries()) {
      const parentShot = shotMap.get(cue.shotId);
      if (!parentShot) {
        ctx.addIssue({
          code: 'custom',
          path: ['sfxCues', i, 'shotId'],
          message: `SFX cue references unknown shot ${cue.shotId}`,
        });
        continue;
      }
      if (
        cue.localFrame >= parentShot.localDurationFrames ||
        cue.globalFrame !== parentShot.globalStartFrame + cue.localFrame ||
        cue.globalFrame >= tl.totalFrames ||
        cue.globalFrame + cue.durationFrames > tl.totalFrames
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['sfxCues', i],
          message: 'SFX cue local/global frame bounds invalid',
        });
      }
    }
  });

export type CompiledTimeline = z.infer<typeof CompiledTimelineSchema>;
