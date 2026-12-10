import { z } from 'zod';
import { RemotionCaptionSchema, RhythmicAudioPlanSchema, TimingSourceSchema } from './audio.schema.ts';
import { MotionSceneSpecSchema, MotionTimelineSpecSchema } from './motion.schema.ts';
import { ProductionVisibilityPolicySchema } from './visibility.ts';
import {
  BriefEventSchema,
  CameraPresetSchema,
  CaptionModeSchema,
  CaptionStyleSchema,
  CosmicSceneSpecSchema,
  DurationConstraintsSchema,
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

export const StoryboardShotSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().nonnegative(),
  chapterId: z.string().min(1).optional(),
  chapterTitle: z.string().min(1).optional(),
  sceneId: z.string().min(1).optional(),
  narrativePurpose: z.string().min(1).optional(),
  durationFrames: z.number().int().positive(),
  durationSource: z.enum(['audio-vo', 'brief-manual']),
  durationConstraints: DurationConstraintsSchema.optional(),
  padStartFrames: z.number().int().nonnegative().default(0),
  padEndFrames: z.number().int().nonnegative().default(0),
  silent: z.boolean().optional(),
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
  transitionIn: TransitionSpecSchema,
  cosmicScene: CosmicSceneSpecSchema.optional(),
  motionScene: MotionSceneSpecSchema.optional(),
  dialogueText: z.string().optional(),
  voiceId: z.string().min(1).optional(),
  speakerId: z.string().min(1).optional(),
  role: z.enum(['narrator', 'dialogue']).optional(),
  voPath: z.string().min(1).optional(),
  voSourceStartMs: z.number().int().nonnegative().optional(),
  voSourceEndMs: z.number().int().positive().optional(),
  editing: ShotEditingSpecSchema.optional(),
  captions: z.array(RemotionCaptionSchema),
  manualEvents: z.array(BriefEventSchema),
});

export type StoryboardShot = z.infer<typeof StoryboardShotSchema>;

export const StoryboardSchema = z
  .object({
    schemaVersion: z.literal('2.0'),
    briefId: z.string().min(1),
    title: z.string().min(1),
    width: z.union([z.literal(1080), z.literal(1920)]),
    height: z.union([z.literal(1920), z.literal(1080)]),
    fps: z.literal(30),
    seed: z.number().int(),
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
    shots: z.array(StoryboardShotSchema).min(1),
  })
  .superRefine((sb, ctx) => {
    if (!isSupportedResolution(sb.width, sb.height)) {
      ctx.addIssue({
        code: 'custom',
        path: ['width'],
        message: `Unsupported resolution ${sb.width}x${sb.height}.`,
      });
    }
  });

export type Storyboard = z.infer<typeof StoryboardSchema>;
