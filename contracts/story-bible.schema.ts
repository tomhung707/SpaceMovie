import { z } from 'zod';
import { HexColorSchema } from './registry.schema.ts';

export const StoryCharacterIdentitySchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  archetype: z.enum(['traveler', 'villager', 'gatekeeper', 'mysterious']),
  role: z.string().min(1),
  personality: z.string().min(1),
  visualNotes: z.string().min(1),
  voiceId: z.string().min(1).optional(),
  defaultVariant: z
    .object({
      hair: z.string().optional(),
      outfit: z.string().optional(),
      accessory: z.string().optional(),
      prop: z.string().optional(),
    })
    .optional(),
});

export const StoryLocationSchema = z.object({
  id: z.string().min(1),
  backgroundId: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  defaultLighting: z.string().min(1),
  ambienceId: z.string().min(1).optional(),
  recurringProps: z.array(z.string().min(1)).default([]),
});

export const ColorScriptBeatSchema = z.object({
  chapterId: z.string().min(1),
  dominantHex: HexColorSchema,
  accentHex: HexColorSchema,
  lightingMood: z.string().min(1),
  emotionalTone: z.string().min(1),
});

export const StoryBibleSchema = z.object({
  schemaVersion: z.literal('1.0'),
  filmId: z.string().min(1),
  title: z.string().min(1),
  genre: z.string().min(1),
  synopsis: z.string().min(1),
  worldRules: z.array(z.string().min(1)).min(1),
  characterIdentities: z.array(StoryCharacterIdentitySchema).min(1),
  locations: z.array(StoryLocationSchema).min(1),
  artDirection: z.object({
    stylePackId: z.string().min(1),
    cameraPhilosophy: z.string().min(1),
    pixelGrammar: z.string().min(1),
  }),
  colorScript: z.array(ColorScriptBeatSchema).min(1),
  narrativeArcs: z.array(z.string().min(1)).min(1),
  emotionalBeats: z.array(z.string().min(1)).min(1),
  continuityRules: z.array(z.string().min(1)).min(1),
  audioMotifs: z.object({
    narratorVoiceId: z.string().min(1),
    leitmotifs: z.array(z.string().min(1)).min(1),
    silenceUsageRule: z.string().min(1),
  }),
});

export type StoryBible = z.infer<typeof StoryBibleSchema>;
