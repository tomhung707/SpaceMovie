import { z } from 'zod';

const nonNegInt = z.number().int().nonnegative();
const posInt = z.number().int().positive();

export const MotionLibraryCategorySchema = z.enum([
  'celestial',
  'orbital',
  'atmospheric',
  'gravitational',
  'energy',
  'diagram',
  'character',
  'secondary',
  'environmental',
  'lighting',
  'interaction',
]);
export type MotionLibraryCategory = z.infer<typeof MotionLibraryCategorySchema>;

export const MotionLoopModeSchema = z.enum([
  'continuous',
  'ping-pong',
  'one-shot',
  'event-triggered',
  'track-following',
  'procedural',
]);
export type MotionLoopMode = z.infer<typeof MotionLoopModeSchema>;

export const MotionStartEndBehaviorSchema = z.enum([
  'seamless',
  'ease-in-out',
  'hold-end',
  'decay',
  'snap-settle',
]);
export type MotionStartEndBehavior = z.infer<typeof MotionStartEndBehaviorSchema>;

export const ScientificFidelitySchema = z.enum([
  'physically-grounded',
  'stylized-accurate',
  'illustrative-schematic',
  'decorative-ambient',
]);
export type ScientificFidelity = z.infer<typeof ScientificFidelitySchema>;

export const MotionLayerSlotSchema = z.enum([
  'primary',
  'secondary',
  'environmental',
  'lighting',
  'interaction',
]);
export type MotionLayerSlot = z.infer<typeof MotionLayerSlotSchema>;

export const MotionResourceCostSchema = z.enum(['low', 'medium', 'high']);
export type MotionResourceCost = z.infer<typeof MotionResourceCostSchema>;

export const MotionParamValueSchema = z.union([z.number(), z.string(), z.boolean()]);
export type MotionParamValue = z.infer<typeof MotionParamValueSchema>;

export const MotionPresetMetadataSchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1).default('1.0.0'),
  category: MotionLibraryCategorySchema,
  compatibleKinds: z.array(z.string().min(1)).min(1),
  defaultParams: z.record(z.string(), MotionParamValueSchema).default({}),
  defaultDurationFrames: posInt.default(90),
  loopMode: MotionLoopModeSchema,
  easing: z
    .enum([
      'linear',
      'smoothstep',
      'ease-in',
      'ease-out',
      'ease-in-out',
      'back-out',
      'monotone',
      'spring',
      'wobble',
      'log-zoom',
    ])
    .default('linear'),
  amplitude: z.number().min(0).max(4).default(1),
  seed: z.number().int().default(11),
  phaseOffset: z.number().default(0),
  startEndBehavior: MotionStartEndBehaviorSchema.default('seamless'),
  semanticPurpose: z.string().min(1).max(200),
  resourceCost: MotionResourceCostSchema.default('low'),
  scientificFidelity: ScientificFidelitySchema.default('stylized-accurate'),
  registryStatus: z.enum(['experimental', 'candidate', 'validated', 'deprecated']).optional(),
  provenance: z.string().optional(),
  cameraCompatible: z.boolean().optional(),
  accessibilityNotes: z.string().max(200).optional(),
  usageExample: z.string().max(240).optional(),
});
export type MotionPresetMetadata = z.infer<typeof MotionPresetMetadataSchema>;

export const ObjectMotionLayerSchema = z.object({
  id: z.string().min(1).optional(),
  presetId: z.string().min(1),
  slot: MotionLayerSlotSchema.default('primary'),
  enabled: z.boolean().default(true),
  weight: z.number().min(0).max(2).default(1),
  speed: z.number().min(0.05).max(10).default(1),
  amplitude: z.number().min(0).max(4).default(1),
  phaseOffset: z.number().default(0),
  seed: z.number().int().optional(),
  loopMode: MotionLoopModeSchema.optional(),
  easing: z
    .enum([
      'linear',
      'smoothstep',
      'ease-in',
      'ease-out',
      'ease-in-out',
      'back-out',
      'monotone',
      'spring',
      'wobble',
      'log-zoom',
    ])
    .optional(),
  startFrame: nonNegInt.optional(),
  endFrame: posInt.optional(),
  blendInFrames: z.number().int().min(0).max(60).default(0),
  blendOutFrames: z.number().int().min(0).max(60).default(0),
  triggerEvent: z.string().min(1).optional(),
  params: z.record(z.string(), MotionParamValueSchema).optional(),
});
export type ObjectMotionLayer = z.infer<typeof ObjectMotionLayerSchema>;

export const CameraDirectorPresetSchema = z.enum([
  'slow-push-in',
  'dramatic-push-in',
  'pullback-reveal',
  'extreme-scale-pullback',
  'horizontal-pan',
  'vertical-pan',
  'subject-tracking',
  'object-follow',
  'macro-reveal',
  'parallax-orbit-2d',
  'parallax-drift',
  'zoom-through',
  'match-position',
  'focus-shift',
  'camera-hold',
  'camera-settle',
]);
export type CameraDirectorPreset = z.infer<typeof CameraDirectorPresetSchema>;

export const CameraDirectorModeSchema = z.enum([
  'standard',
  'log-scale-journey',
  'dolly-in',
  'dolly-out',
  'controlled-overshoot-settle',
]);
export type CameraDirectorMode = z.infer<typeof CameraDirectorModeSchema>;

export const CameraIntentSchema = z.enum([
  'establish',
  'discover',
  'emphasize',
  'compare',
  'follow',
  'reveal',
  'transition',
  'resolve',
]);
export type CameraIntent = z.infer<typeof CameraIntentSchema>;

export const CameraDirectorSpecSchema = z
  .object({
    preset: CameraDirectorPresetSchema,
    directorMode: CameraDirectorModeSchema.optional(),
    settleOvershoot: z.number().min(0).max(0.5).optional(),
    intent: CameraIntentSchema.default('establish'),
    targetObjectId: z.string().min(1).optional(),
    secondaryTargetObjectId: z.string().min(1).optional(),
    fromZoom: z.number().min(1e-16).max(1e6).optional(),
    toZoom: z.number().min(1e-16).max(1e6).optional(),
    panX: z.number().min(-3000).max(3000).optional(),
    panY: z.number().min(-3000).max(3000).optional(),
    rotationDeg: z.number().min(-45).max(45).optional(),
    amplitude: z.number().min(0.1).max(3).default(1),
    easing: z
      .enum([
        'linear',
        'smoothstep',
        'ease-in',
        'ease-out',
        'ease-in-out',
        'back-out',
        'monotone',
        'spring',
        'wobble',
        'log-zoom',
      ])
      .default('ease-in-out'),
    settleRatio: z.number().min(0).max(0.4).default(0.12),
    startRatio: z.number().min(0).max(0.8).default(0),
    endRatio: z.number().min(0.2).max(1).default(1),
    justification: z.string().min(1).max(200).optional(),
  })
  .refine((val) => val.endRatio > val.startRatio, {
    message: 'CameraDirectorSpec endRatio must be greater than startRatio',
  })
  .refine((val) => val.preset !== 'camera-hold' || Boolean(val.justification && val.justification.trim().length > 0), {
    message: 'camera-hold requires an explicit justification explaining why the hold serves comprehension',
  });
export type CameraDirectorSpec = z.infer<typeof CameraDirectorSpecSchema>;

export const MotionDirectionBeatSchema = z.object({
  shotId: z.string().min(1),
  beatId: z.string().min(1).optional(),
  primarySubject: z.string().min(1),
  primaryMotionPreset: z.string().min(1),
  secondaryMotionPresets: z.array(z.string().min(1)).default([]),
  cameraPreset: CameraDirectorPresetSchema,
  cameraIntent: CameraIntentSchema,
  transitionType: z.string().min(1).default('camera-zoom'),
  tomHungAction: z.string().min(1).max(160).optional(),
  motionEventSfx: z.array(z.string().min(1)).default([]),
  intentionalHoldReason: z.string().min(1).max(200).optional(),
});
export type MotionDirectionBeat = z.infer<typeof MotionDirectionBeatSchema>;

export const MotionDirectionPlanSchema = z.object({
  schemaVersion: z.literal('1.0').default('1.0'),
  briefId: z.string().min(1),
  beats: z.array(MotionDirectionBeatSchema).min(1),
});
export type MotionDirectionPlan = z.infer<typeof MotionDirectionPlanSchema>;
