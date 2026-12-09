import { z } from 'zod';
import { TimingSourceSchema } from './audio.schema.ts';
import {
  CameraPresetSchema,
  CaptionModeSchema,
  CaptionStyleSchema,
  DurationConstraintsSchema,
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

export const BeatSchema = z.object({
  id: z.string().min(1),
  description: z.string().min(1),
  emotion: z.string().min(1),
  actionCue: z.string().optional(),
});

export const LongformShotSpecSchema = z.object({
  id: z.string().min(1),
  narrativePurpose: z.string().min(1),
  beats: z.array(BeatSchema).min(1),
  background: z.string().min(1),
  character: z.string().min(1),
  motion: z.string().min(1),
  expression: z.string().min(1),
  characters: z.array(ShotCharacterPlacementSchema).optional(),
  props: z.array(ShotPropPlacementSchema).optional(),
  interaction: ShotInteractionSchema.optional(),
  camera: CameraPresetSchema,
  lighting: LightingPresetSchema,
  vfx: z.array(VfxPresetSchema).default([]),
  transitionIn: TransitionSpecSchema.default({ type: 'cut', overlapFrames: 0 }),
  silent: z.boolean().default(false),
  dialogueText: z.string().optional(),
  voiceId: z.string().min(1).optional(),
  speakerId: z.string().min(1).optional(),
  role: z.enum(['narrator', 'dialogue']).optional(),
  padStartFrames: z.number().int().nonnegative().default(0),
  padEndFrames: z.number().int().nonnegative().default(0),
  durationConstraints: DurationConstraintsSchema,
  editing: ShotEditingSpecSchema.optional(),
  audioCues: ShotAudioCuesSchema.optional(),
  entryState: z.string().min(1),
  exitState: z.string().min(1),
  continuityRequirements: z.array(z.string().min(1)).default([]),
});

export const LongformSceneSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  locationId: z.string().min(1),
  shots: z.array(LongformShotSpecSchema).min(1),
});

export const LongformChapterSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  scenes: z.array(LongformSceneSchema).min(1),
});

export const LongformFilmSchema = z.object({
  schemaVersion: z.literal('1.0'),
  id: z.string().min(1),
  title: z.string().min(1).max(120),
  storyBibleRef: z.string().min(1),
  width: z.literal(1920).default(1920),
  height: z.literal(1080).default(1080),
  fps: z.literal(30).default(30),
  seed: z.number().int().default(42),
  style: z.string().min(1),
  timingSource: TimingSourceSchema.default('aligned-vo'),
  captionMode: CaptionModeSchema.default('cinematic'),
  qualityProfile: QualityProfileSchema.default('final'),
  caption: CaptionStyleSchema,
  chapters: z.array(LongformChapterSchema).min(1),
});

export type LongformFilm = z.infer<typeof LongformFilmSchema>;
export type LongformChapter = z.infer<typeof LongformChapterSchema>;
export type LongformScene = z.infer<typeof LongformSceneSchema>;
export type LongformShotSpec = z.infer<typeof LongformShotSpecSchema>;
