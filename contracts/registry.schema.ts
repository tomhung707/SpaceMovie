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
  dimension: z.enum(['2d', '2.5d']),
  modulePath: z.string().min(1),
});

export const RigRegistryEntrySchema = AssetMetadataSchema.extend({
  rigType: z.string().min(1),
});

export const CharacterRegistryEntrySchema = AssetMetadataSchema.extend({
  name: z.string().min(1),
  rigId: z.string().min(1),
  palette: z.object({
    shirt: HexColorSchema,
    head: HexColorSchema,
    accent: HexColorSchema.optional(),
  }),
});

export const BackgroundRegistryEntrySchema = AssetMetadataSchema.extend({
  kind: z.string().min(1),
  supportedDimensions: z.array(z.enum(['2d', '2.5d'])).min(1),
});

export const MotionRegistryEntrySchema = AssetMetadataSchema.extend({
  category: z.enum(['neutral', 'attention', 'emotion', 'action']),
  emitsContacts: z.array(z.string().min(1)).default([]),
});

export const ExpressionRegistryEntrySchema = AssetMetadataSchema.extend({});

export const PropRegistryEntrySchema = AssetMetadataSchema.extend({
  kind: z.string().min(1),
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
});

export const VoiceRegistryEntrySchema = AssetMetadataSchema.extend({
  provider: z.string().min(1),
  language: z.string().min(1),
  region: z.string().optional(),
  sampleRate: z.number().int().positive(),
});

export const BgmRegistryEntrySchema = AssetMetadataSchema.extend({
  path: z.string().min(1),
  durationMs: z.number().int().positive(),
  bpm: z.number().positive().optional(),
});

export const AudioRegistrySchema = z.object({
  schemaVersion: z.literal('2.0'),
  sfx: z.array(SfxRegistryEntrySchema),
  voices: z.array(VoiceRegistryEntrySchema),
  bgm: z.array(BgmRegistryEntrySchema).default([]),
});

export type AudioRegistry = z.infer<typeof AudioRegistrySchema>;
