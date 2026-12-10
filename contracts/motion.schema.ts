import { z } from 'zod';
import { HexColorSchema } from './registry.schema.ts';
import {
  CameraDirectorSpecSchema,
  MotionDirectionBeatSchema,
  MotionDirectionPlanSchema,
  ObjectMotionLayerSchema,
} from './motion-library.schema.ts';
import {
  DEFAULT_PRODUCTION_VISIBILITY_POLICY,
  ProductionVisibilityPolicySchema,
  TextLayerCategorySchema,
} from './visibility.ts';

export * from './motion-library.schema.ts';
export {
  DEFAULT_PRODUCTION_VISIBILITY_POLICY,
  ProductionVisibilityPolicySchema,
  TextLayerCategorySchema,
  type ProductionVisibilityPolicy,
  type TextLayerCategory,
  type VisibilityDebugFlags,
} from './visibility.ts';

export const MOTION_RUNTIME_VERSION = 'cosmic-motion-1.5.0';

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
  progress: z.number().min(0).max(1).optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  zoom: z.number().min(1e-16).max(1e6).default(1),
  zoomSpace: z.enum(['log', 'linear']).default('log'),
  rotationDeg: z.number().min(-360).max(360).default(0),
  targetObjectId: z.string().min(1).optional(),
  targetOffset: MotionVec2Schema.optional(),
  easing: MotionEasingSchema.default('ease-in-out'),
  spring: SpringParamsSchema.optional(),
  settleOvershoot: z.number().min(0).max(0.5).optional(),
  intentionalHoldReason: z.string().max(200).optional(),
});
export type CameraKeyframe = z.infer<typeof CameraKeyframeSchema>;

export const ParallaxLayerSchema = z.object({
  id: z.string().min(1),
  depth: z.number().min(0).max(2).default(1),
  opacity: z.number().min(0).max(1).default(1),
  blendMode: z.enum(['normal', 'screen', 'lighter']).optional(),
});
export type ParallaxLayer = z.infer<typeof ParallaxLayerSchema>;

export const CompositionFamilySchema = z.enum([
  'character-led-opening',
  'side-by-side-comparison',
  'extreme-scale-comparison',
  'journey-follow-path',
  'scientific-cutaway',
  'fullscreen-science-viz',
  'character-reaction-closeup',
  'cause-effect-transformation',
  'split-screen-comparison',
  'top-down-diagram',
  'macro-insert',
  'pov-observer',
]);
export type CompositionFamily = z.infer<typeof CompositionFamilySchema>;

export const ColorMoodSchema = z.enum([
  'light',
  'darkness',
  'temperature',
  'danger',
  'mystery',
  'discovery',
]);
export type ColorMood = z.infer<typeof ColorMoodSchema>;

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
  'tomhung-cosmic-v1',
  'human-silhouette',
  'prop-pointer',
  'prop-magnifying-glass',
  'prop-ruler',
  'prop-telescope',
  'prop-notebook',
  'ocean-cutaway',
  'hydrothermal-vent',
  'tangent-arrow',
  'gravity-wave-ring',
  'distance-track',
  'observer-viewpoint',
  'surface-marker',
  'split-panel',
  'galaxy',
  'comet',
  'nebula-flow',
  'diagram-graph',
  'custom-shape',
  'optical-inset',
  'spacetime-grid',
  'density-cutaway',
  'water-tank',
  'spacecraft',
  'neutron-star',
  'white-dwarf',
  'red-giant',
  'elliptical-galaxy',
  'star-cluster',
  'clock-dial',
]);
export type MotionObjectKind = z.infer<typeof MotionObjectKindSchema>;

export const TomHungFacingSchema = z.enum([
  'front',
  'three-quarter-left',
  'three-quarter-right',
  'side',
  'back',
]);
export type TomHungFacing = z.infer<typeof TomHungFacingSchema>;

export const TomHungEmotionSchema = z.enum([
  'neutral',
  'curious',
  'excited',
  'thinking',
  'surprised',
  'explaining',
  'proud',
  'worried',
]);
export type TomHungEmotion = z.infer<typeof TomHungEmotionSchema>;

export const TomHungMotionSchema = z.enum([
  'idle-float',
  'idle-breathe',
  'talk-gesture',
  'present',
  'look-at',
  'point-left',
  'point-right',
  'point-up',
  'curious',
  'think',
  'surprise',
  'hold-object',
  'release-object',
  'fly',
  'enter',
  'exit',
  'brand-signature',
  'walk',
  'run',
  'jump',
  'laugh',
  'zero-gravity',
  'push',
  'pull',
  'dodge',
  'point-down',
  'compare-two',
  'orbit-companion',
  'celebrate',
  'hesitate',
  'follow-object',
]);
export type TomHungMotion = z.infer<typeof TomHungMotionSchema>;

export const BrandSignatureVariantSchema = z.enum([
  'fly-wave',
  'crown-bounce',
  'portal-reveal',
]);
export type BrandSignatureVariant = z.infer<typeof BrandSignatureVariantSchema>;

export const TomHungFxKindSchema = z.enum([
  'none',
  'sparks',
  'question',
  'shock',
  'orbit-holo',
]);
export type TomHungFxKind = z.infer<typeof TomHungFxKindSchema>;

export const TomHungAttachmentSchema = z.object({
  hand: z.enum(['left', 'right', 'both']).default('right'),
  objectId: z.string().min(1).optional(),
  propKind: z
    .enum(['pointer', 'magnifying-glass', 'ruler', 'telescope', 'notebook', 'marble', 'earth', 'planet-model'])
    .optional(),
  label: z.string().max(48).optional(),
  offset: MotionVec2Schema.optional(),
  scale: z.number().positive().max(4).optional(),
});
export type TomHungAttachment = z.infer<typeof TomHungAttachmentSchema>;

export const TomHungStateKeyframeSchema = z.object({
  frame: nonNegInt,
  facing: TomHungFacingSchema.default('front'),
  emotion: TomHungEmotionSchema.default('neutral'),
  motion: TomHungMotionSchema.default('idle-float'),
  lookAtObjectId: z.string().min(1).optional(),
  lookAtPoint: MotionVec2Schema.optional(),
  gestureTargetObjectId: z.string().min(1).optional(),
  gestureTargetPoint: MotionVec2Schema.optional(),
  handAttachment: TomHungAttachmentSchema.optional(),
  motionBlendFrames: z.number().int().min(0).max(30).default(8),
  brandSignatureVariant: BrandSignatureVariantSchema.optional(),
  crownBounce: z.number().min(-0.4).max(0.4).optional(),
  squash: z.number().min(-0.2).max(0.2).optional(),
  fxKind: TomHungFxKindSchema.optional(),
  anticipationFrames: z.number().int().min(0).max(15).optional(),
  followThroughFrames: z.number().int().min(0).max(18).optional(),
  safeMarginPx: z.number().min(0).max(300).optional(),
});
export type TomHungStateKeyframe = z.infer<typeof TomHungStateKeyframeSchema>;

export const ExplorerDebugOverlaySchema = z.object({
  safeZones: z.boolean().optional(),
  rig: z.boolean().optional(),
  focalTarget: z.boolean().optional(),
  collision: z.boolean().optional(),
  sourceAttribution: z.boolean().optional(),
  technicalAnnotations: z.boolean().optional(),
  debugOverlay: z.boolean().optional(),
  scaleDisclaimer: z.boolean().optional(),
});
export type ExplorerDebugOverlay = z.infer<typeof ExplorerDebugOverlaySchema>;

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

export const DiagramBarSchema = z.object({
  label: z.string().min(1).max(40),
  value: z.number().finite(),
  display: z.string().max(32).optional(),
  color: HexColorSchema.optional(),
});
export type DiagramBar = z.infer<typeof DiagramBarSchema>;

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
  tomhungStates: z.array(TomHungStateKeyframeSchema).optional(),
  isHero: z.boolean().optional(),
  trueScaleMeters: z.number().positive().optional(),
  collisionRadius: z.number().positive().optional(),
  entrance: ObjectChoreographySchema.optional(),
  exit: ObjectChoreographySchema.optional(),
  tracks: MotionObjectTracksSchema.optional(),
  motionLayers: z.array(ObjectMotionLayerSchema).optional(),
  persistMotionPhase: z.boolean().optional(),
  safeViewportMarginPx: z.number().min(0).max(320).optional(),
  metadata: z
    .object({
      scaleLabel: z.string().max(48).optional(),
      rulerLengthPx: z.number().positive().optional(),
      rulerTicks: z.number().int().min(2).max(20).optional(),
      rulerLabel: z.string().max(48).optional(),
      iconKind: z.enum(['clock', 'thermometer', 'waves', 'ruler', 'prism', 'atom', 'gravity']).optional(),
      particleCount: z.number().int().min(4).max(160).optional(),
      particleMode: z.enum(['ambient-drift', 'photon-stream', 'disk-swirl', 'ring-debris']).optional(),
      humanHeightMeters: z.number().positive().max(3).optional(),
      silhouetteLabel: z.string().max(48).optional(),
      propLabel: z.string().max(48).optional(),
      freezeProgress: z.number().min(0).max(1).optional(),
      showOrganisms: z.boolean().optional(),
      plumeIntensity: z.number().min(0).max(1).optional(),
      angleDeg: z.number().min(-360).max(360).optional(),
      lengthPx: z.number().positive().max(2400).optional(),
      velocityLabel: z.string().max(48).optional(),
      speedLabel: z.string().max(48).optional(),
      distanceLabel: z.string().max(48).optional(),
      startLabel: z.string().max(48).optional(),
      endLabel: z.string().max(48).optional(),
      fovDeg: z.number().min(5).max(120).optional(),
      viewLabel: z.string().max(48).optional(),
      markerColor: HexColorSchema.optional(),
      markerLabel: z.string().max(48).optional(),
      angleOffsetDeg: z.number().min(-360).max(360).optional(),
      leftTitle: z.string().max(48).optional(),
      rightTitle: z.string().max(48).optional(),
      orientation: z.enum(['horizontal', 'vertical']).optional(),
      surfaceMarkerColor: HexColorSchema.optional(),
      surfaceMarkerAngleDeg: z.number().min(-360).max(360).optional(),
      humanLabelCompact: z.string().max(32).optional(),
      axialRotationDegPerSec: z.number().min(-720).max(720).optional(),
      cloudDriftSpeed: z.number().min(-20).max(20).optional(),
      dayNightTerminatorDeg: z.number().min(-360).max(360).optional(),
      showCityLights: z.boolean().optional(),
      spiralArms: z.number().int().min(1).max(8).optional(),
      diskSpinSpeed: z.number().min(-20).max(20).optional(),
      tailAngleDeg: z.number().min(-360).max(360).optional(),
      diagramKind: z.enum(['line-graph', 'bar-chart', 'wave-pulse', 'vector-flow', 'orbit-diagram']).optional(),
      diagramValues: z.array(z.number()).max(24).optional(),
      bars: z.array(DiagramBarSchema).min(1).max(10).optional(),
      chartUnit: z.string().max(24).optional(),
      beamStyle: z.enum(['ray', 'wave']).optional(),
      showNearFarMarkers: z.boolean().optional(),
      nearSideLabel: z.string().max(32).optional(),
      farSideLabel: z.string().max(32).optional(),
      showSelfRotationArc: z.boolean().optional(),
      selfRotationDirection: z.enum(['ccw', 'cw', 'none']).optional(),
      orbitalDirection: z.enum(['ccw', 'cw']).optional(),
      referenceAxisDeg: z.number().min(-360).max(360).optional(),
      conceptualLabel: z.string().max(48).optional(),
      drawOnDurationFrames: posInt.optional(),
      starTwinkleIntensity: z.number().min(0).max(1).optional(),
    })
    .optional(),
});
export type MotionObjectSpec = z.infer<typeof MotionObjectSpecSchema>;

export const KineticTextCueSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(120),
  subtext: z.string().min(1).max(120).optional(),
  role: z
    .enum([
      'title',
      'kicker',
      'callout',
      'metric',
      'scale-note',
      'subtitle',
      'scientific-label',
      'data-value',
      'educational-callout',
      'scale-disclaimer',
      'source-attribution',
      'technical-annotation',
      'debug-overlay',
    ])
    .default('callout'),
  layer: TextLayerCategorySchema.optional(),
  hierarchyLevel: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  licenseAttributionRequired: z.boolean().optional(),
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
    .enum([
      'masked-rise',
      'masked-reveal',
      'clip-wipe',
      'highlight-wipe',
      'word-stagger',
      'line-stagger',
      'metric-counter',
      'number-count-up',
      'emphasis-pop',
      'characterless-kinetic-title',
      'scale-emphasis',
      'data-reveal',
      'label-tracking',
      'text-to-text-transition',
      'coordinated-exit',
    ])
    .default('masked-rise'),
  exitAnimation: z.enum(['none', 'fade-out', 'wipe-out', 'coordinated-exit']).optional(),
  exitDurationFrames: posInt.optional(),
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
  layoutPreset: z.enum(['editorial-metric', 'rolling-counter', 'anchored-label', 'hero-question', 'subtitle-safe']).optional(),
  eyebrow: z.string().max(80).optional(),
  unitText: z.string().max(48).optional(),
  staggerFrames: z.number().int().min(0).max(30).optional(),
  nonOverlappingGroup: z.string().min(1).optional(),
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
  'foreground-wipe',
  'zoom-through',
  'match-position',
  'focus-shift',
  'aperture-clip',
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

export const MotionSemanticEventCategorySchema = z.enum([
  'camera-travel',
  'scale-reveal',
  'object-transformation',
  'space-flyby',
  'discovery',
  'energy-pulse',
  'portal',
  'physical-interaction',
]);
export type MotionSemanticEventCategory = z.infer<typeof MotionSemanticEventCategorySchema>;

export const CharacterSfxEventTypeSchema = z.enum([
  'character-float',
  'character-jump',
  'character-land',
  'character-flyby',
  'character-appear',
  'character-surprise',
  'character-interact',
  'object-contact',
  'crown-bounce',
  'scientific-reveal',
  'brand-signature',
]);
export type CharacterSfxEventType = z.infer<typeof CharacterSfxEventTypeSchema>;

export const MotionEventMarkerSchema = z.object({
  id: z.string().min(1).optional(),
  type: MotionEventTypeSchema,
  motionCategory: MotionSemanticEventCategorySchema.optional(),
  characterEvent: CharacterSfxEventTypeSchema.optional(),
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

export const CreativeBeatPlanSchema = z.object({
  beatId: z.string().min(1),
  startFrame: nonNegInt.optional(),
  endFrame: posInt.optional(),
  narrativePurpose: z.string().min(1).max(240),
  scienceClaimIds: z.array(z.string().min(1)).default([]),
  expectedTakeaway: z.string().min(1).max(200),
  heroObject: z.string().min(1),
  focalTarget: z.string().min(1),
  compositionFamily: CompositionFamilySchema,
  characterId: z.string().min(1).optional(),
  characterPosition: MotionVec2Schema.optional(),
  characterScale: z.number().positive().optional(),
  facing: TomHungFacingSchema.optional(),
  emotion: TomHungEmotionSchema.optional(),
  motion: TomHungMotionSchema.optional(),
  lookAtTarget: z.string().min(1).optional(),
  gestureTarget: z.string().min(1).optional(),
  handAttachment: TomHungAttachmentSchema.optional(),
  motionBlend: z.number().int().min(0).max(30).optional(),
  objectAction: z.string().min(1).max(160).optional(),
  cameraAction: z.string().min(1).max(160),
  transitionIntent: z.string().min(1).max(160),
  typographyReveal: z.string().min(1).max(160).optional(),
  colorAndLighting: ColorMoodSchema.default('discovery'),
  narrationAlignment: z.string().min(1).max(200).optional(),
  emphasisWord: z.string().min(1).max(60).optional(),
  soundCue: z.string().min(1).max(80).optional(),
  expectedVisualPayoff: z.string().min(1).max(200),
  intentionalHoldReason: z.string().min(1).max(200).optional(),
});
export type CreativeBeatPlan = z.infer<typeof CreativeBeatPlanSchema>;

export const CreativeDirectionPlanSchema = z.object({
  schemaVersion: z.literal('1.0').default('1.0'),
  briefId: z.string().min(1),
  archetype: z.enum([
    'what-if',
    'mystery',
    'paradox',
    'scale-comparison',
    'scientific-journey',
    'cause-and-effect',
    'misconception-correction',
    'discovery',
  ]),
  centralQuestion: z.string().min(1).max(200),
  hookPromise: z.string().min(1).max(200),
  closingTakeaway: z.string().min(1).max(200),
  beats: z.array(CreativeBeatPlanSchema).min(1),
});
export type CreativeDirectionPlan = z.infer<typeof CreativeDirectionPlanSchema>;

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
  edgeShadeOpacity: z.number().min(0).max(1).optional(),
  nebulaOpacity: z.number().min(0).max(1).optional(),
});
export type MotionTheme = z.infer<typeof MotionThemeSchema>;

export const MotionSceneSpecSchema = z.object({
  sceneGroupId: z.string().min(1).optional(),
  compositionFamily: CompositionFamilySchema.optional(),
  colorMood: ColorMoodSchema.optional(),
  theme: MotionThemeSchema.optional(),
  worldOrigin: MotionVec2Schema.optional(),
  layers: z.array(ParallaxLayerSchema).optional(),
  objects: z.array(MotionObjectSpecSchema).default([]),
  cameraTrack: z.array(CameraKeyframeSchema).default([]),
  cameraDirector: CameraDirectorSpecSchema.optional(),
  motionDirectionBeat: MotionDirectionBeatSchema.optional(),
  textCues: z.array(KineticTextCueSchema).default([]),
  beats: z.array(MotionBeatSchema).default([]),
  creativeBeats: z.array(CreativeBeatPlanSchema).optional(),
  motionEvents: z.array(MotionEventMarkerSchema).default([]),
  transition: ContinuousTransitionSchema.optional(),
  claimIds: z.array(z.string().min(1)).optional(),
  notToScaleLabel: z.string().min(1).max(60).optional(),
  intentionalHoldReason: z.string().min(1).max(200).optional(),
  recipeId: z.string().min(1).optional(),
  recipeParams: z.record(z.string(), z.unknown()).optional(),
});
export type MotionSceneSpec = z.infer<typeof MotionSceneSpecSchema>;

export const VisualExplanationBeatSchema = z.object({
  beatId: z.string().min(1),
  shotId: z.string().min(1),
  narration: z.string().min(1).max(320),
  scientificClaim: z.string().min(1).max(320),
  viewerQuestion: z.string().min(1).max(200),
  visualEvidence: z.string().min(1).max(280),
  subject: z.string().min(1).max(120),
  subjectAction: z.string().min(1).max(200),
  hostAction: z.string().min(1).max(200),
  hostPresence: z.enum(['hero', 'secondary', 'offscreen']).default('secondary'),
  cameraIntent: z.string().min(1).max(200),
  compositionFamily: CompositionFamilySchema,
  transitionMotivation: z.string().min(1).max(200),
  expectedViewerTakeaway: z.string().min(1).max(240),
  sourceReference: z.string().min(1).max(240),
  requiredVisualKinds: z.array(MotionObjectKindSchema).default([]),
  expectedRotationRule: z.enum(['non-rotating', 'synchronous', 'none']).optional(),
});
export type VisualExplanationBeat = z.infer<typeof VisualExplanationBeatSchema>;

export const VisualExplanationPlanSchema = z.object({
  schemaVersion: z.literal('1.0').default('1.0'),
  briefId: z.string().min(1),
  centralQuestion: z.string().min(1).max(220),
  beats: z.array(VisualExplanationBeatSchema).min(1),
});
export type VisualExplanationPlan = z.infer<typeof VisualExplanationPlanSchema>;

export const MotionTimelineSpecSchema = z.object({
  runtimeVersion: z.string().min(1).default(MOTION_RUNTIME_VERSION),
  theme: MotionThemeSchema.optional(),
  creativeDirectionPlan: CreativeDirectionPlanSchema.optional(),
  visualExplanationPlan: VisualExplanationPlanSchema.optional(),
  motionDirectionPlan: MotionDirectionPlanSchema.optional(),
  visibilityPolicy: ProductionVisibilityPolicySchema.optional(),
  layers: z.array(ParallaxLayerSchema).default([
    { id: 'stars', depth: 0.16, opacity: 1 },
    { id: 'nebula', depth: 0.42, opacity: 0.9 },
    { id: 'world', depth: 1, opacity: 1 },
    { id: 'foreground', depth: 1.32, opacity: 0.85 },
  ]),
  sharedObjects: z.array(MotionObjectSpecSchema).default([]),
  cameraTrack: z.array(CameraKeyframeSchema).default([]),
  globalEvents: z.array(MotionEventMarkerSchema).default([]),
  fovRibbon: z
    .object({
      enabled: z.boolean().default(false),
      label: z.string().max(40).optional(),
      stops: z
        .array(
          z.object({
            width: z.number().positive(),
            label: z.string().max(40),
          }),
        )
        .optional(),
    })
    .optional(),
});
export type MotionTimelineSpec = z.infer<typeof MotionTimelineSpecSchema>;
