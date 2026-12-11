import { z } from 'zod';

export const HexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const AssetMetadataSchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1),
  source: z.string().min(1),
  license: z.string().min(1),
  preview: z.string().min(1),
  compatibleRigs: z.array(z.string().min(1)).optional(),
  notes: z.string().optional(),
});

export type AssetMetadata = z.infer<typeof AssetMetadataSchema>;

export const StyleRegistryEntrySchema = AssetMetadataSchema.extend({
  dimension: z.enum(['2d', '2.5d', 'hd-2d']),
  renderer: z.enum(['svg', 'svg-cosmic', 'hd2d-three', 'hd2d-25d']).optional(),
  modulePath: z.string().min(1),
});

export const RigRegistryEntrySchema = AssetMetadataSchema.extend({
  rigType: z.string().min(1),
});

export const SpriteSpecSchema = z.object({
  frameWidth: z.number().int().positive(),
  frameHeight: z.number().int().positive(),
  pivot: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
  anchor: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  bounds: z.object({ width: z.number().positive(), height: z.number().positive() }),
  scale: z.number().positive().default(1),
  directions: z
    .array(z.enum(['left', 'right', 'front', 'back', 'three-quarter-left', 'three-quarter-right']))
    .min(1),
  animations: z.array(z.string().min(1)).min(1),
  variants: z
    .object({
      hair: z.array(z.string().min(1)).default([]),
      outfit: z.array(z.string().min(1)).default([]),
      accessories: z.array(z.string().min(1)).default([]),
      props: z.array(z.string().min(1)).default([]),
    })
    .optional(),
});

export const CharacterRegistryEntrySchema = AssetMetadataSchema.extend({
  name: z.string().min(1),
  rigId: z.string().min(1),
  archetype: z.enum(['traveler', 'villager', 'gatekeeper', 'mysterious']).optional(),
  locked: z.boolean().optional(),
  lockVersion: z.string().min(1).optional(),
  conceptReference: z.string().min(1).optional(),
  characterBibleRef: z.string().min(1).optional(),
  defaultVoiceId: z.string().min(1).optional(),
  palette: z.object({
    shirt: HexColorSchema,
    head: HexColorSchema,
    accent: HexColorSchema.optional(),
  }),
  spriteSpec: SpriteSpecSchema.optional(),
});

export const BackgroundRegistryEntrySchema = AssetMetadataSchema.extend({
  kind: z.string().min(1),
  supportedDimensions: z.array(z.enum(['2d', '2.5d', 'hd-2d'])).min(1),
  surfaceType: z.enum(['dirt', 'wood', 'grass', 'stone']).optional(),
  anchors: z
    .record(
      z.string().min(1),
      z.object({ x: z.number(), y: z.number(), z: z.number() }),
    )
    .optional(),
});

export const MotionRegistryEntrySchema = AssetMetadataSchema.extend({
  category: z.enum(['neutral', 'attention', 'emotion', 'action', 'locomotion', 'interaction']),
  emitsContacts: z.array(z.string().min(1)).default([]),
});

export const ExpressionRegistryEntrySchema = AssetMetadataSchema.extend({});

export const PropRegistryEntrySchema = AssetMetadataSchema.extend({
  kind: z.string().min(1),
  carryable: z.boolean().optional(),
  emitsLight: z.boolean().optional(),
  bounds: z
    .object({ width: z.number().positive(), height: z.number().positive(), depth: z.number().positive() })
    .optional(),
  interactionAnchors: z
    .record(
      z.string().min(1),
      z.object({ x: z.number(), y: z.number(), z: z.number() }),
    )
    .optional(),
});

export const VisualRegistrySchema = z.object({
  schemaVersion: z.literal('2.0'),
  styles: z.array(StyleRegistryEntrySchema).min(1),
  rigs: z.array(RigRegistryEntrySchema).min(1),
  characters: z.array(CharacterRegistryEntrySchema).min(1),
  backgrounds: z.array(BackgroundRegistryEntrySchema).min(1),
  motions: z.array(MotionRegistryEntrySchema).min(1),
  expressions: z.array(ExpressionRegistryEntrySchema).min(1),
  props: z.array(PropRegistryEntrySchema).default([]),
});

export type VisualRegistry = z.infer<typeof VisualRegistrySchema>;

export const SfxRegistryEntrySchema = AssetMetadataSchema.extend({
  path: z.string().min(1),
  durationMs: z.number().int().positive(),
  category: z.string().min(1),
  defaultVolume: z.number().min(0).max(1).default(0.65),
  surface: z.enum(['dirt', 'wood', 'grass', 'stone']).optional(),
  spatialDefault: z
    .object({
      pan: z.number().min(-1).max(1).default(0),
      distance: z.number().min(0).max(10).default(1),
    })
    .optional(),
});

export const VoiceRegistryEntrySchema = AssetMetadataSchema.extend({
  provider: z.string().min(1),
  language: z.string().min(1),
  region: z.string().optional(),
  role: z.enum(['narrator', 'dialogue']).optional(),
  sampleRate: z.number().int().positive(),
  locked: z.boolean().optional(),
  lockVersion: z.string().min(1).optional(),
  characterId: z.string().min(1).optional(),
  modelFingerprint: z.string().min(1).optional(),
  profilePath: z.string().min(1).optional(),
});

export const BgmRegistryEntrySchema = AssetMetadataSchema.extend({
  path: z.string().min(1),
  author: z.string().min(1).optional(),
  attribution: z.string().min(1).optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  commercialRights: z.enum(['VERIFIED_COMMERCIAL', 'UNVERIFIED']).optional(),
  licenseEvidence: z.string().min(1).optional(),
  durationMs: z.number().int().positive(),
  bpm: z.number().positive().optional(),
  mood: z.string().optional(),
  loopable: z.boolean().optional(),
  trackRole: z.enum(['ambience', 'score', 'cinematic-sfx']).optional(),
});

export const AudioRegistrySchema = z.object({
  schemaVersion: z.literal('2.0'),
  sfx: z.array(SfxRegistryEntrySchema),
  voices: z.array(VoiceRegistryEntrySchema),
  bgm: z.array(BgmRegistryEntrySchema).default([]),
  ambience: z.array(BgmRegistryEntrySchema).default([]),
});

export type AudioRegistry = z.infer<typeof AudioRegistrySchema>;
