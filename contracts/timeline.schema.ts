import { z } from 'zod';
import {
  AudioTrackNameSchema,
  DuckingConfigSchema,
  RemotionCaptionSchema,
  RhythmicAudioPlanSchema,
  SfxCueSchema,
  TimingSourceSchema,
} from './audio.schema.ts';
import { MotionSceneSpecSchema, MotionTimelineSpecSchema } from './motion.schema.ts';
import { ProductionVisibilityPolicySchema } from './visibility.ts';
import {
  CameraPresetSchema,
  CaptionModeSchema,
  CaptionStyleSchema,
  CosmicSceneSpecSchema,
  isSupportedResolution,
  LightingPresetSchema,
  QualityProfileSchema,
  ShotAudioCuesSchema,
  ShotCharacterPlacementSchema,
  ShotEditingSpecSchema,
  ShotInteractionSchema,
  ShotPropPlacementSchema,
  TransitionSpecSchema,
  VfxPresetSchema,
} from './brief.schema.ts';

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
  sourceStartMs: nonNegInt.optional(),
  sourceEndMs: posInt.optional(),
  speakerId: z.string().min(1).optional(),
  track: AudioTrackNameSchema.optional(),
});

export type VoSpan = z.infer<typeof VoSpanSchema>;

export const ContinuousAudioSpanSchema = z.object({
  id: z.string().min(1),
  assetId: z.string().min(1),
  track: z.enum(['ambience', 'score']),
  chapterId: z.string().min(1).optional(),
  mood: z.string().min(1).optional(),
  globalStartFrame: nonNegInt,
  globalEndFrame: posInt,
  volume: z.number().min(0).max(1).default(0.45),
  fadeInFrames: nonNegInt.default(15),
  fadeOutFrames: nonNegInt.default(15),
});

export type ContinuousAudioSpan = z.infer<typeof ContinuousAudioSpanSchema>;

export const CompiledShotSchema = z.object({
  id: z.string().min(1),
  index: nonNegInt,
  chapterId: z.string().min(1).optional(),
  chapterTitle: z.string().min(1).optional(),
  sceneId: z.string().min(1).optional(),
  narrativePurpose: z.string().min(1).optional(),
  localDurationFrames: posInt,
  globalStartFrame: nonNegInt,
  globalEndFrame: posInt,
  transitionIn: TransitionSpecSchema,
  background: z.string().min(1),
  character: z.string().min(1),
  motion: z.string().min(1),
  expression: z.string().min(1),
  characters: z.array(ShotCharacterPlacementSchema).optional(),
  props: z.array(ShotPropPlacementSchema).optional(),
  interaction: ShotInteractionSchema.optional(),
  lighting: LightingPresetSchema.optional(),
  vfx: z.array(VfxPresetSchema).optional(),
  audioCues: ShotAudioCuesSchema.optional(),
  entryState: z.string().min(1).optional(),
  exitState: z.string().min(1).optional(),
  camera: CameraPresetSchema,
  editing: ShotEditingSpecSchema.optional(),
  cosmicScene: CosmicSceneSpecSchema.optional(),
  motionScene: MotionSceneSpecSchema.optional(),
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
    width: z.union([z.literal(1080), z.literal(1920)]),
    height: z.union([z.literal(1920), z.literal(1080)]),
    fps: z.literal(30),
    totalFrames: posInt,
    totalDurationMs: posInt,
    style: z.string().min(1),
    timingSource: TimingSourceSchema,
    captionStyle: CaptionStyleSchema,
    captionMode: CaptionModeSchema.optional(),
    qualityProfile: QualityProfileSchema.optional(),
    showProgressBar: z.boolean().optional(),
    showTitleBanner: z.boolean().optional(),
    visibilityPolicy: ProductionVisibilityPolicySchema.optional(),
    motionTimeline: MotionTimelineSpecSchema.optional(),
    rhythmicAudio: RhythmicAudioPlanSchema.optional(),
    shots: z.array(CompiledShotSchema).min(1),
    voSpans: z.array(VoSpanSchema),
    sfxCues: z.array(SfxCueSchema),
    ambienceSpans: z.array(ContinuousAudioSpanSchema).optional(),
    scoreSpans: z.array(ContinuousAudioSpanSchema).optional(),
    ducking: DuckingConfigSchema,
  })
  .superRefine((tl, ctx) => {
    if (!isSupportedResolution(tl.width, tl.height)) {
      ctx.addIssue({
        code: 'custom',
        path: ['width'],
        message: `Unsupported resolution ${tl.width}x${tl.height}.`,
      });
    }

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

    for (const [i, span] of [...(tl.ambienceSpans ?? []), ...(tl.scoreSpans ?? [])].entries()) {
      if (span.globalEndFrame > tl.totalFrames || span.globalEndFrame <= span.globalStartFrame) {
        ctx.addIssue({
          code: 'custom',
          path: ['ambienceSpans', i],
          message: 'Continuous audio span outside timeline bounds',
        });
      }
    }
  });

export type CompiledTimeline = z.infer<typeof CompiledTimelineSchema>;
