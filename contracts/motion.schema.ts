import { z } from 'zod';
import { HexColorSchema } from './registry.schema.ts';

export const MOTION_RUNTIME_VERSION = 'cosmic-motion-1.0.0';

const nonNegInt = z.number().int().nonnegative();
const posInt = z.number().int().positive();

export const MotionVec2Schema = z.object({
  x: z.number(),
  y: z.number(),
});
export type MotionVec2 = z.infer<typeof MotionVec2Schema>;

export const MotionEasingSchema = z.enum([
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
]);
export type MotionEasing = z.infer<typeof MotionEasingSchema>;

export const SpringParamsSchema = z.object({
  omega: z.number().positive().max(80).default(15),
  damping: z.number().positive().max(40).default(7.5),
});
export type SpringParams = z.infer<typeof SpringParamsSchema>;

export const ScalarKeyframeSchema = z.object({
  frame: nonNegInt,
  value: z.number(),
  easing: MotionEasingSchema.optional(),
  spring: SpringParamsSchema.optional(),
  backOvershoot: z.number().min(0).max(5).optional(),
});
export type ScalarKeyframe = z.infer<typeof ScalarKeyframeSchema>;

export const Vec2KeyframeSchema = z.object({
  frame: nonNegInt,
  x: z.number(),
  y: z.number(),
  easing: MotionEasingSchema.optional(),
  control1: MotionVec2Schema.optional(),
  control2: MotionVec2Schema.optional(),
  spring: SpringParamsSchema.optional(),
});
export type Vec2Keyframe = z.infer<typeof Vec2KeyframeSchema>;

export const CameraKeyframeSchema = z.object({
  frame: nonNegInt,
  x: z.number().optional(),
  y: z.number().optional(),
  zoom: z.number().min(0.05).max(100).default(1),
  zoomSpace: z.enum(['log', 'linear']).default('log'),
  rotationDeg: z.number().min(-360).max(360).default(0),
  targetObjectId: z.string().min(1).optional(),
  targetOffset: MotionVec2Schema.optional(),
  easing: MotionEasingSchema.default('ease-in-out'),
  spring: SpringParamsSchema.optional(),
});
export type CameraKeyframe = z.infer<typeof CameraKeyframeSchema>;

export const ParallaxLayerSchema = z.object({
  id: z.string().min(1),
  depth: z.number().min(0).max(2).default(1),
  opacity: z.number().min(0).max(1).default(1),
  blendMode: z.enum(['normal', 'screen', 'lighter']).optional(),
});
export type ParallaxLayer = z.infer<typeof ParallaxLayerSchema>;

export const MotionObjectKindSchema = z.enum([
  'earth',
  'sun',
  'saturn',
  'venus',
  'mercury',
  'black-hole',
  'moon',
  'marble',
  'asteroid',
  'photon-stream',
  'orbit-ring',
  'gravity-grid',
  'particle-field',
  'scale-ruler',
  'leader-line',
  'science-icon',
  'guide-probe-v1',
  'custom-shape',
]);
export type MotionObjectKind = z.infer<typeof MotionObjectKindSchema>;

export const ProbePoseKindSchema = z.enum([
  'idle',
  'fly',
  'turn',
  'look',
  'react',
  'inspect',
]);
export type ProbePoseKind = z.infer<typeof ProbePoseKindSchema>;

export const ProbeStateKeyframeSchema = z.object({
  frame: nonNegInt,
  pose: ProbePoseKindSchema,
  lookAtObjectId: z.string().min(1).optional(),
  lookOffset: MotionVec2Schema.optional(),
  facing: z.enum(['left', 'right']).optional(),
  thrust: z.number().min(0).max(1).optional(),
  squash: z.number().min(-0.4).max(0.4).optional(),
});
export type ProbeStateKeyframe = z.infer<typeof ProbeStateKeyframeSchema>;

export const OrbitMotionSchema = z.object({
  centerObjectId: z.string().min(1).optional(),
  center: MotionVec2Schema.optional(),
  radiusX: z.number().positive(),
  radiusY: z.number().positive().optional(),
  startDeg: z.number().default(0),
  angularSpeedDegPerSec: z.number().default(30),
  departAtFrame: nonNegInt.optional(),
  trailLength: z.number().int().min(0).max(40).default(0),
});
export type OrbitMotion = z.infer<typeof OrbitMotionSchema>;

export const ObjectChoreographySchema = z.object({
  type: z.enum(['none', 'fade-pop', 'spring-in', 'slide-up', 'morph-in', 'shrink-out']),
  startFrame: nonNegInt,
  durationFrames: posInt,
});

export const MotionObjectTracksSchema = z.object({
  position: z.array(Vec2KeyframeSchema).optional(),
  scale: z.array(ScalarKeyframeSchema).optional(),
  scaleX: z.array(ScalarKeyframeSchema).optional(),
  scaleY: z.array(ScalarKeyframeSchema).optional(),
  rotationDeg: z.array(ScalarKeyframeSchema).optional(),
  opacity: z.array(ScalarKeyframeSchema).optional(),
  morphProgress: z.array(ScalarKeyframeSchema).optional(),
  emitProgress: z.array(ScalarKeyframeSchema).optional(),
});
export type MotionObjectTracks = z.infer<typeof MotionObjectTracksSchema>;

export const MotionObjectSpecSchema = z.object({
  id: z.string().min(1),
  kind: MotionObjectKindSchema,
  label: z.string().min(1).max(60).optional(),
  layerId: z.string().min(1).default('world'),
  parentId: z.string().min(1).optional(),
  position: MotionVec2Schema.default({ x: 0, y: 0 }),
  pivot: MotionVec2Schema.default({ x: 0, y: 0 }),
  anchor: MotionVec2Schema.default({ x: 0, y: 0 }),
  baseRadius: z.number().positive().max(2500).default(90),
  rotationDeg: z.number().default(0),
  scale: z.number().positive().default(1),
  opacity: z.number().min(0).max(1).default(1),
  color: HexColorSchema.optional(),
  secondaryColor: HexColorSchema.optional(),
  accentColor: HexColorSchema.optional(),
  variant: z.string().min(1).optional(),
  morphTargetKind: MotionObjectKindSchema.optional(),
  orbit: OrbitMotionSchema.optional(),
  targetObjectId: z.string().min(1).optional(),
  breathing: z
    .object({
      amplitude: z.number().min(0).max(0.25),
      periodSec: z.number().positive().max(20),
    })
    .optional(),
  squashStretch: z
    .object({
      triggerFrame: nonNegInt,
      amount: z.number().min(0).max(0.45),
      omega: z.number().positive().default(16),
      damping: z.number().positive().default(6),
    })
    .optional(),
  secondaryLag: z
    .object({
      amplitudePx: z.number().min(0).max(60),
      frequencyHz: z.number().positive().max(12),
      damping: z.number().positive().default(5),
    })
    .optional(),
  probeStates: z.array(ProbeStateKeyframeSchema).optional(),
  entrance: ObjectChoreographySchema.optional(),
  exit: ObjectChoreographySchema.optional(),
  tracks: MotionObjectTracksSchema.optional(),
  metadata: z
    .object({
      scaleLabel: z.string().max(48).optional(),
      rulerLengthPx: z.number().positive().optional(),
      rulerTicks: z.number().int().min(2).max(20).optional(),
      rulerLabel: z.string().max(48).optional(),
      iconKind: z.enum(['clock', 'thermometer', 'waves', 'ruler', 'prism', 'atom', 'gravity']).optional(),
      particleCount: z.number().int().min(4).max(160).optional(),
      particleMode: z.enum(['ambient-drift', 'photon-stream', 'disk-swirl', 'ring-debris']).optional(),
    })
    .optional(),
});
export type MotionObjectSpec = z.infer<typeof MotionObjectSpecSchema>;

export const KineticTextCueSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(120),
  subtext: z.string().min(1).max(120).optional(),
  role: z.enum(['title', 'kicker', 'callout', 'metric', 'scale-note']).default('callout'),
  startFrame: nonNegInt,
  endFrame: posInt,
  space: z.enum(['screen', 'world-anchored']).default('screen'),
  anchorObjectId: z.string().min(1).optional(),
  offset: MotionVec2Schema.optional(),
  x: z.number(),
  y: z.number(),
  align: z.enum(['start', 'middle', 'end']).default('middle'),
  fontSize: z.number().min(18).max(140).default(44),
  color: HexColorSchema.optional(),
  accentColor: HexColorSchema.optional(),
  animation: z
    .enum(['masked-rise', 'clip-wipe', 'word-stagger', 'line-stagger', 'metric-counter', 'emphasis-pop'])
    .default('masked-rise'),
  metric: z
    .object({
      from: z.number(),
      to: z.number(),
      unit: z.string().max(32).optional(),
      format: z.enum(['integer', 'vi-decimal', 'clock-mmss', 'ratio']).default('vi-decimal'),
      decimals: z.number().int().min(0).max(4).default(1),
      suffix: z.string().max(24).optional(),
    })
    .optional(),
  leaderLine: z
    .object({
      enabled: z.boolean(),
      style: z.enum(['solid-elbow', 'dotted-sight', 'bracket']).default('solid-elbow'),
      targetOffset: MotionVec2Schema.optional(),
    })
    .optional(),
  narrationAnchorWord: z.string().min(1).optional(),
  claimIds: z.array(z.string().min(1)).optional(),
  noReadCheck: z.boolean().optional(),
});
export type KineticTextCue = z.infer<typeof KineticTextCueSchema>;

export const ContinuousTransitionTypeSchema = z.enum([
  'none',
  'match-cut',
  'camera-zoom',
  'scale-handoff',
  'iris-portal',
  'morph',
  'layer-occlusion',
]);
export type ContinuousTransitionType = z.infer<typeof ContinuousTransitionTypeSchema>;

export const ContinuousTransitionSchema = z.object({
  type: ContinuousTransitionTypeSchema.default('none'),
  overlapFrames: nonNegInt.default(0),
  persistObjectIds: z.array(z.string().min(1)).optional(),
  portalObjectId: z.string().min(1).optional(),
  portalTargetCenter: MotionVec2Schema.optional(),
  occluderColor: HexColorSchema.optional(),
});
export type ContinuousTransition = z.infer<typeof ContinuousTransitionSchema>;

export const MotionEventTypeSchema = z.enum([
  'camera-arrival',
  'object-reveal',
  'scientific-interaction',
  'measurement-reveal',
  'portal-transition',
  'character-reaction',
]);
export type MotionEventType = z.infer<typeof MotionEventTypeSchema>;

export const MotionEventMarkerSchema = z.object({
  id: z.string().min(1).optional(),
  type: MotionEventTypeSchema,
  frame: nonNegInt,
  objectId: z.string().min(1).optional(),
  intensity: z.number().min(0.05).max(1).default(0.65),
  pan: z.number().min(-1).max(1).optional(),
  sfxAssetId: z.string().min(1).optional(),
});
export type MotionEventMarker = z.infer<typeof MotionEventMarkerSchema>;

export const MotionBeatSchema = z.object({
  id: z.string().min(1),
  startFrame: nonNegInt,
  endFrame: posInt,
  label: z.string().min(1).max(120),
  narrationAnchor: z.string().min(1).optional(),
  focusObjectId: z.string().min(1).optional(),
});
export type MotionBeat = z.infer<typeof MotionBeatSchema>;

export const MotionThemeSchema = z.object({
  backgroundTop: HexColorSchema.default('#09142B'),
  backgroundBottom: HexColorSchema.default('#122447'),
  nebulaTint: HexColorSchema.default('#1F4E79'),
  primary: HexColorSchema.default('#38BDF8'),
  accent: HexColorSchema.default('#FFB703'),
  coral: HexColorSchema.default('#FB7185'),
  mint: HexColorSchema.default('#34D399'),
  ink: HexColorSchema.default('#FFF7E8'),
  muted: HexColorSchema.default('#9DB4D8'),
});
export type MotionTheme = z.infer<typeof MotionThemeSchema>;

export const MotionSceneSpecSchema = z.object({
  sceneGroupId: z.string().min(1).optional(),
  theme: MotionThemeSchema.optional(),
  worldOrigin: MotionVec2Schema.optional(),
  layers: z.array(ParallaxLayerSchema).optional(),
  objects: z.array(MotionObjectSpecSchema).default([]),
  cameraTrack: z.array(CameraKeyframeSchema).default([]),
  textCues: z.array(KineticTextCueSchema).default([]),
  beats: z.array(MotionBeatSchema).default([]),
  motionEvents: z.array(MotionEventMarkerSchema).default([]),
  transition: ContinuousTransitionSchema.optional(),
  claimIds: z.array(z.string().min(1)).optional(),
  notToScaleLabel: z.string().min(1).max(60).optional(),
});
export type MotionSceneSpec = z.infer<typeof MotionSceneSpecSchema>;

export const MotionTimelineSpecSchema = z.object({
  runtimeVersion: z.string().min(1).default(MOTION_RUNTIME_VERSION),
  theme: MotionThemeSchema.optional(),
  layers: z.array(ParallaxLayerSchema).default([
    { id: 'stars', depth: 0.16, opacity: 1 },
    { id: 'nebula', depth: 0.42, opacity: 0.9 },
    { id: 'world', depth: 1, opacity: 1 },
    { id: 'foreground', depth: 1.32, opacity: 0.85 },
  ]),
  sharedObjects: z.array(MotionObjectSpecSchema).default([]),
  cameraTrack: z.array(CameraKeyframeSchema).default([]),
  globalEvents: z.array(MotionEventMarkerSchema).default([]),
});
export type MotionTimelineSpec = z.infer<typeof MotionTimelineSpecSchema>;
