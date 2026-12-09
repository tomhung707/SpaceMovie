import { z } from 'zod';
import { HexColorSchema } from './registry.schema.ts';

export const CanonStatusSchema = z.enum(['approved-canon', 'draft-idea']);
export type CanonStatus = z.infer<typeof CanonStatusSchema>;

export const ProtagonistLockSchema = z.object({
  characterId: z.string().min(1),
  lockVersion: z.string().min(1),
  voiceId: z.string().min(1),
  displayName: z.string().min(1),
  locked: z.boolean().default(true),
  characterBibleRef: z.string().min(1),
  conceptReference: z.string().min(1),
  spriteSpecSummary: z.object({
    frameWidth: z.number().int().positive(),
    frameHeight: z.number().int().positive(),
    directions: z.array(z.string().min(1)).min(1),
    hoodVariants: z.array(z.enum(['down', 'up'])).min(1),
    requiredExpressions: z.array(z.string().min(1)).min(1),
  }),
  immutableTraits: z.array(z.string().min(1)).min(1),
  palette: z.record(z.string().min(1), HexColorSchema),
  signatureGear: z.array(z.string().min(1)).min(1),
});
export type ProtagonistLock = z.infer<typeof ProtagonistLockSchema>;

export const WorldRuleEntrySchema = z.object({
  id: z.string().min(1),
  rule: z.string().min(1),
  status: CanonStatusSchema.default('approved-canon'),
  introducedEpisode: z.string().min(1).optional(),
  tags: z.array(z.string().min(1)).default([]),
});

export const SeriesCharacterMemorySchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  archetypeOrId: z.string().min(1),
  role: z.string().min(1),
  status: CanonStatusSchema.default('approved-canon'),
  traits: z.array(z.string().min(1)).default([]),
  currentArcState: z.string().min(1),
  developmentHistory: z
    .array(
      z.object({
        episodeId: z.string().min(1),
        change: z.string().min(1),
      }),
    )
    .default([]),
  tags: z.array(z.string().min(1)).default([]),
});

export const SeriesLocationMemorySchema = z.object({
  id: z.string().min(1),
  backgroundId: z.string().min(1),
  name: z.string().min(1),
  summary: z.string().min(1),
  status: CanonStatusSchema.default('approved-canon'),
  knownSecrets: z.array(z.string().min(1)).default([]),
  tags: z.array(z.string().min(1)).default([]),
});

export const RelationshipEdgeSchema = z.object({
  id: z.string().min(1),
  fromId: z.string().min(1),
  toId: z.string().min(1),
  relation: z.string().min(1),
  trustLevel: z.number().int().min(-5).max(5).default(0),
  notes: z.string().min(1),
  status: CanonStatusSchema.default('approved-canon'),
});

export const InventoryItemMemorySchema = z.object({
  id: z.string().min(1),
  propId: z.string().min(1),
  name: z.string().min(1),
  ownerId: z.string().min(1),
  state: z.string().min(1),
  significance: z.string().min(1),
  status: CanonStatusSchema.default('approved-canon'),
  tags: z.array(z.string().min(1)).default([]),
});

export const EpisodeSummaryMemorySchema = z.object({
  episodeNumber: z.number().int().nonnegative(),
  episodeId: z.string().min(1),
  title: z.string().min(1),
  logline: z.string().min(1),
  outcome: z.string().min(1),
  locationIds: z.array(z.string().min(1)).default([]),
  characterIds: z.array(z.string().min(1)).default([]),
  status: CanonStatusSchema.default('approved-canon'),
});

export const MysteryLoopSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  introducedEpisode: z.string().min(1),
  cluesFound: z.array(z.string().min(1)).default([]),
  mysteryStatus: z.enum(['open', 'partially-answered', 'resolved']),
  canonStatus: CanonStatusSchema.default('approved-canon'),
  tags: z.array(z.string().min(1)).default([]),
});

export const SeriesTimelineEventSchema = z.object({
  order: z.number().int().positive(),
  episodeId: z.string().min(1),
  whenLabel: z.string().min(1),
  event: z.string().min(1),
  status: CanonStatusSchema.default('approved-canon'),
});

export const UnapprovedIdeaSchema = z.object({
  id: z.string().min(1),
  category: z.enum(['episode', 'mystery', 'location', 'character', 'world-rule', 'inventory']),
  title: z.string().min(1),
  pitch: z.string().min(1),
  proposedBy: z.string().min(1),
  createdAt: z.string().min(1),
  status: z.literal('draft-idea').default('draft-idea'),
});

export const SeriesMemorySchema = z.object({
  schemaVersion: z.literal('1.0'),
  seriesId: z.string().min(1),
  seriesTitle: z.string().min(1),
  updatedAt: z.string().min(1),
  protagonist: ProtagonistLockSchema,
  worldRules: z.array(WorldRuleEntrySchema).min(1),
  locations: z.array(SeriesLocationMemorySchema).min(1),
  characters: z.array(SeriesCharacterMemorySchema).min(1),
  relationships: z.array(RelationshipEdgeSchema).default([]),
  inventory: z.array(InventoryItemMemorySchema).default([]),
  previousEpisodes: z.array(EpisodeSummaryMemorySchema).default([]),
  unresolvedMysteries: z.array(MysteryLoopSchema).default([]),
  timeline: z.array(SeriesTimelineEventSchema).default([]),
  unapprovedIdeas: z.array(UnapprovedIdeaSchema).default([]),
});
export type SeriesMemory = z.infer<typeof SeriesMemorySchema>;

export const EpisodeContextSliceSchema = z.object({
  schemaVersion: z.literal('1.0'),
  seriesId: z.string().min(1),
  episodeId: z.string().min(1),
  includesDraftIdeas: z.literal(false),
  protagonist: ProtagonistLockSchema,
  relevantWorldRules: z.array(WorldRuleEntrySchema),
  relevantLocations: z.array(SeriesLocationMemorySchema),
  relevantCharacters: z.array(SeriesCharacterMemorySchema),
  relevantRelationships: z.array(RelationshipEdgeSchema),
  activeInventory: z.array(InventoryItemMemorySchema),
  recentEpisodes: z.array(EpisodeSummaryMemorySchema),
  relevantMysteries: z.array(MysteryLoopSchema),
  recentTimeline: z.array(SeriesTimelineEventSchema),
  estimatedByteSize: z.number().int().positive(),
});
export type EpisodeContextSlice = z.infer<typeof EpisodeContextSliceSchema>;
