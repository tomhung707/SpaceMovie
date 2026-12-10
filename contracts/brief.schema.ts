import { z } from 'zod';
import { RhythmicAudioPlanSchema, TimingSourceSchema } from './audio.schema.ts';
import { MotionSceneSpecSchema, MotionTimelineSpecSchema } from './motion.schema.ts';
import { HexColorSchema } from './registry.schema.ts';
import { ProductionVisibilityPolicySchema } from './visibility.ts';

const nonNegInt = z.number().int().nonnegative();
const posInt = z.number().int().positive();

export const CameraPresetSchema = z.enum([
  'static',
  'push',
  'pull',
  'pan-left',
  'pan-right',
  'wide',
  'medium',
  'close-up',
  'insert',
  'tracking',
  'reveal',
  'ots',
]);
export type CameraPreset = z.infer<typeof CameraPresetSchema>;

export const LightingPresetSchema = z.enum([
  'daylight',
  'sunset',
  'night',
  'lantern',
  'candlelight',
  'moonlight',
  'storm',
]);
export type LightingPreset = z.infer<typeof LightingPresetSchema>;

export const VfxPresetSchema = z.enum([
  'rain',
  'fog',
  'smoke',
  'fire',
  'dust',
  'fireflies',
  'wind',
]);
export type VfxPreset = z.infer<typeof VfxPresetSchema>;

export const SurfaceTypeSchema = z.enum(['dirt', 'wood', 'grass', 'stone']);
export type SurfaceType = z.infer<typeof SurfaceTypeSchema>;

export const CaptionModeSchema = z.enum(['karaoke', 'cinematic', 'chapter-title', 'off']);
export type CaptionMode = z.infer<typeof CaptionModeSchema>;

export const QualityProfileSchema = z.enum(['preview', 'final']);
export type QualityProfile = z.infer<typeof QualityProfileSchema>;

export const VisualGradeSchema = z.enum([
  'normal',
  'flashback-sepia',
  'flashback-cool',
  'tension-vignette',
]);
export type VisualGrade = z.infer<typeof VisualGradeSchema>;

export const CameraMotifSchema = z.enum([
  'establish',
  'reverse-shot',
  'reaction',
  'ots',
  'clue-insert',
  'reveal-closeup',
  'match-cut',
  'flashback',
]);
export type CameraMotif = z.infer<typeof CameraMotifSchema>;

export const ShotEditingSpecSchema = z.object({
  leadInMs: z.number().int().min(0).max(2000).optional(),
  tailOutMs: z.number().int().min(0).max(3000).optional(),
  trimVoSilence: z.boolean().optional(),
  audioPrelapFrames: z.number().int().min(0).max(90).optional(),
  voiceCarryToShotIds: z.array(z.string().min(1)).optional(),
  voiceCarryFromShotId: z.string().min(1).optional(),
  intentionalHoldReason: z.string().min(1).optional(),
  visualGrade: VisualGradeSchema.optional(),
  cameraMotif: CameraMotifSchema.optional(),
});
export type ShotEditingSpec = z.infer<typeof ShotEditingSpecSchema>;

export const Vec3Schema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number(),
});

export const ShotCharacterPlacementSchema = z.object({
  id: z.string().min(1),
  motion: z.string().min(1),
  expression: z.string().min(1),
  position: Vec3Schema.optional(),
  facing: z
    .enum(['left', 'right', 'front', 'back', 'three-quarter-left', 'three-quarter-right'])
    .optional(),
  variant: z
    .object({
      hair: z.string().min(1).optional(),
      outfit: z.string().min(1).optional(),
      accessory: z.string().min(1).optional(),
      hood: z.enum(['up', 'down']).optional(),
      prop: z.string().min(1).optional(),
    })
    .optional(),
});
export type ShotCharacterPlacement = z.infer<typeof ShotCharacterPlacementSchema>;

export const ShotPropPlacementSchema = z.object({
  id: z.string().min(1),
  instanceId: z.string().min(1).optional(),
  position: Vec3Schema.optional(),
  state: z.string().min(1).optional(),
});
export type ShotPropPlacement = z.infer<typeof ShotPropPlacementSchema>;

export const ShotInteractionSchema = z.object({
  actorId: z.string().min(1),
  targetPropId: z.string().min(1),
  anchor: z.string().min(1),
  action: z.string().min(1),
});
export type ShotInteraction = z.infer<typeof ShotInteractionSchema>;

export const ShotAudioCuesSchema = z.object({
  ambience: z.string().min(1).optional(),
  scoreMood: z.string().min(1).optional(),
  surface: SurfaceTypeSchema.optional(),
  cinematicSfx: z
    .array(
      z.object({
        id: z.string().min(1),
        frame: nonNegInt,
        volume: z.number().min(0).max(1).optional(),
        pan: z.number().min(-1).max(1).optional(),
        distance: z.number().min(0).max(10).optional(),
      }),
    )
    .optional(),
});
export type ShotAudioCues = z.infer<typeof ShotAudioCuesSchema>;

export const CosmicBodySpecSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  kind: z.enum([
    'star',
    'planet',
    'ringed-planet',
    'moon',
    'comet',
    'probe',
    'black-hole',
    'orbit-ring',
  ]),
  color: HexColorSchema,
  secondaryColor: HexColorSchema.optional(),
  radiusPct: z.number().min(2).max(45),
  orbitPct: z.number().min(0).max(48).optional(),
  phaseDeg: z.number().optional(),
  zoneNote: z.string().min(1).max(64).optional(),
});
export type CosmicBodySpec = z.infer<typeof CosmicBodySpecSchema>;

export const CosmicSceneSpecSchema = z.object({
  template: z.enum([
    'starfield-hook',
    'scale-compare',
    'orbit-diagram',
    'light-travel',
    'gravity-well',
    'reflected-sunlight',
    'cutaway-layers',
    'hydrothermal-ecosystem',
    'timeline-sweep',
    'fact-callout',
    'boundary-crossing',
    'dual-clock',
    'tidal-deformation',
    'particle-field',
  ]),
  layout: z
    .enum([
      'boxed-legacy',
      'full-bleed-hero',
      'vertical-flow',
      'split-comparison',
      'immersive-diagram',
      'cinematic-data',
    ])
    .optional(),
  headline: z.string().min(1).max(80).optional(),
  sublabel: z.string().min(1).max(120).optional(),
  metricValue: z.string().min(1).max(32).optional(),
  metricUnit: z.string().min(1).max(40).optional(),
  notToScaleLabel: z.string().min(1).max(64).optional(),
  continuity: z
    .object({
      persistBodyId: z.string().min(1).optional(),
      transitionMotion: z.enum(['cut', 'zoom-in', 'zoom-out', 'pan-down', 'morph']).optional(),
      focusTarget: z.string().min(1).optional(),
    })
    .optional(),
  annotations: z
    .array(
      z.object({
        label: z.string().min(1).max(64),
        value: z.string().min(1).max(32).optional(),
        position: z.enum(['top', 'mid-left', 'mid-right', 'bottom']).optional(),
      }),
    )
    .max(4)
    .optional(),
  claimIds: z.array(z.string().min(1)).optional(),
  highlightColor: HexColorSchema.optional(),
  accentColor: HexColorSchema.optional(),
  bodies: z.array(CosmicBodySpecSchema).max(8).optional(),
  compareRatio: z
    .object({
      leftLabel: z.string().min(1),
      rightLabel: z.string().min(1),
      leftValue: z.string().min(1),
      rightValue: z.string().min(1),
      scaleFactor: z.number().positive().optional(),
      showMultiplierBadge: z.boolean().optional(),
    })
    .optional(),
  visualParams: z
    .object({
      boundaryMode: z.enum(['one-way-horizon', 'radiation-trap', 'radiation-escape']).optional(),
      boundaryLabel: z.string().min(1).max(64).optional(),
      inboundLabel: z.string().min(1).max(64).optional(),
      outboundLabel: z.string().min(1).max(64).optional(),
      leftClockLabel: z.string().min(1).max(48).optional(),
      rightClockLabel: z.string().min(1).max(48).optional(),
      leftClockRate: z.number().min(0.05).max(5).optional(),
      rightClockRate: z.number().min(0.05).max(5).optional(),
      leftClockNote: z.string().min(1).max(64).optional(),
      rightClockNote: z.string().min(1).max(64).optional(),
      stretchFactor: z.number().min(1).max(3.5).optional(),
      nearForceLabel: z.string().min(1).max(48).optional(),
      farForceLabel: z.string().min(1).max(48).optional(),
      shatterIntoFragments: z.boolean().optional(),
      particleCount: z.number().int().min(12).max(240).optional(),
      bandInnerPct: z.number().min(10).max(80).optional(),
      bandOuterPct: z.number().min(20).max(95).optional(),
      gapLabel: z.string().min(1).max(48).optional(),
      plumeMoonLabel: z.string().min(1).max(48).optional(),
      plumeTargetLabel: z.string().min(1).max(48).optional(),
      arbitraryVisualNumberNote: z.string().min(1).max(80).optional(),
    })
    .optional(),
  calloutBadge: z.string().min(1).max(48).optional(),
  showGuideProbe: z.boolean().default(true),
});
export type CosmicSceneSpec = z.infer<typeof CosmicSceneSpecSchema>;

export const DurationConstraintsSchema = z.object({
  minFrames: posInt.optional(),
  maxFrames: posInt.optional(),
  targetFrames: posInt.optional(),
});
export type DurationConstraints = z.infer<typeof DurationConstraintsSchema>;

export const CaptionStyleSchema = z.object({
  fontFamily: z.string().min(1),
  fontSize: z.number().min(20).max(100),
  color: HexColorSchema,
  highlight: HexColorSchema,
  outline: HexColorSchema,
  outlineWidth: z.number().min(0).max(20),
  shadow: z.string().optional(),
  position: z.enum(['bottom', 'top', 'center']).optional(),
  lineSpacing: z.number().min(1).max(2).optional(),
  maxLines: z.number().int().min(1).max(4).optional(),
  safeZone: z.enum(['mobile-9x16', 'landscape-16x9']).optional(),
});

export type CaptionStyle = z.infer<typeof CaptionStyleSchema>;

export const TransitionSpecSchema = z.object({
  type: z.enum([
    'cut',
    'fade',
    'slide',
    'wipe',
    'match-cut',
    'camera-zoom',
    'scale-handoff',
    'iris-portal',
    'morph',
    'layer-occlusion',
    'aperture-clip',
  ]),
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
  chapterId: z.string().min(1).optional(),
  chapterTitle: z.string().min(1).optional(),
  sceneId: z.string().min(1).optional(),
  narrativePurpose: z.string().min(1).optional(),
  durationFrames: posInt.optional(),
  minDurationFrames: posInt.optional(),
  durationConstraints: DurationConstraintsSchema.optional(),
  padStartFrames: nonNegInt.default(0),
  padEndFrames: nonNegInt.default(0),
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
  transitionIn: TransitionSpecSchema.default({ type: 'cut', overlapFrames: 0 }),
  cosmicScene: CosmicSceneSpecSchema.optional(),
  motionScene: MotionSceneSpecSchema.optional(),
  dialogueText: z.string().optional(),
  voiceId: z.string().min(1).optional(),
  speakerId: z.string().min(1).optional(),
  role: z.enum(['narrator', 'dialogue']).optional(),
  editing: ShotEditingSpecSchema.optional(),
  caption: z.array(SyntheticWordSchema).default([]),
  events: z.array(BriefEventSchema).default([]),
});

export type BriefShot = z.infer<typeof BriefShotSchema>;

export function isSupportedResolution(width: number, height: number): boolean {
  return (width === 1080 && height === 1920) || (width === 1920 && height === 1080);
}

export const BriefSchema = z
  .object({
    schemaVersion: z.literal('2.0'),
    id: z.string().min(1),
    title: z.string().min(1).max(120),
    width: z.union([z.literal(1080), z.literal(1920)]),
    height: z.union([z.literal(1920), z.literal(1080)]),
    fps: z.literal(30),
    seed: z.number().int().default(42),
    style: z.string().min(1),
    timingSource: TimingSourceSchema,
    caption: CaptionStyleSchema,
    captionMode: CaptionModeSchema.optional(),
    qualityProfile: QualityProfileSchema.optional(),
    showProgressBar: z.boolean().optional(),
    showTitleBanner: z.boolean().optional(),
    visibilityPolicy: ProductionVisibilityPolicySchema.optional(),
    motionTimeline: MotionTimelineSpecSchema.optional(),
    rhythmicAudio: RhythmicAudioPlanSchema.optional(),
    shots: z.array(BriefShotSchema).min(1),
  })
  .superRefine((brief, ctx) => {
    if (!isSupportedResolution(brief.width, brief.height)) {
      ctx.addIssue({
        code: 'custom',
        path: ['width'],
        message: `Unsupported resolution ${brief.width}x${brief.height}. Must be 1080x1920 (9:16) or 1920x1080 (16:9).`,
      });
    }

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

      if (
        brief.timingSource === 'aligned-vo' &&
        (shot.silent || !shot.dialogueText) &&
        shot.durationFrames === undefined &&
        shot.durationConstraints?.targetFrames === undefined &&
        shot.minDurationFrames === undefined
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['shots', i, 'durationFrames'],
          message: 'Silent/non-VO shot in aligned-vo mode must provide durationFrames, durationConstraints.targetFrames, or minDurationFrames',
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
