import { z } from 'zod';
import { ProductionVisibilityPolicySchema } from './visibility.ts';

export const BrandMemorySchema = z.object({
  schemaVersion: z.literal('1.0'),
  brand: z.string().min(1),
  seriesName: z.string().min(1),
  hostCharacter: z.object({
    id: z.string().min(1),
    status: z.enum(['candidate', 'approved', 'locked']),
    visualConstraints: z.array(z.string().min(1)).min(1),
    forbiddenDesignMutations: z.array(z.string().min(1)).min(1),
  }),
  voiceLock: z.object({
    narratorVoiceId: z.string().min(1),
    hostVoiceId: z.string().min(1),
    ttsEngine: z.string().min(1),
    status: z.enum(['candidate', 'approved', 'locked']),
  }),
  permanentRules: z.array(z.string().min(1)).min(1),
  canonicalRefs: z.array(z.string().min(1)).min(1),
});
export type BrandMemory = z.infer<typeof BrandMemorySchema>;

export const CreativePreferencesSchema = z.object({
  schemaVersion: z.literal('1.0'),
  cleanVisualRuleVerbatim: z.string().min(1),
  visibilityDefaults: ProductionVisibilityPolicySchema,
  typographyHierarchy: z.object({
    level1Primary: z.array(z.string().min(1)).min(1),
    level2Supporting: z.array(z.string().min(1)).min(1),
    level3Subtitle: z.array(z.string().min(1)).min(1),
  }),
  productionLessons: z.array(
    z.object({
      id: z.string().min(1),
      rule: z.string().min(1),
      sourcePhase: z.string().min(1),
    }),
  ).min(18),
});
export type CreativePreferences = z.infer<typeof CreativePreferencesSchema>;

export const ProductionModeSchema = z.enum(['fast', 'quality', 'premium']);
export type ProductionMode = z.infer<typeof ProductionModeSchema>;

export const ProductionDefaultsSchema = z.object({
  schemaVersion: z.literal('1.0'),
  brand: z.string().min(1),
  niche: z.string().min(1),
  language: z.literal('vi'),
  format: z.literal('youtube-shorts-9x16'),
  targetDurationSec: z.object({
    min: z.number().int().positive(),
    max: z.number().int().positive(),
    defaultMin: z.number().int().positive(),
    defaultMax: z.number().int().positive(),
  }),
  width: z.literal(1080),
  height: z.literal(1920),
  fps: z.literal(30),
  previewScale: z.number().positive().max(1),
  style: z.string().min(1),
  hostCharacterId: z.string().min(1),
  narratorVoiceId: z.string().min(1),
  hostVoiceId: z.string().min(1),
  ttsNote: z.string().min(1),
  runtimeVersion: z.string().min(1),
  defaultMode: ProductionModeSchema,
  visibilityPolicy: ProductionVisibilityPolicySchema,
  commercialLicenseRequired: z.boolean(),
  paidApiDefaultAllowed: z.literal(false),
  autoPublishDefaultAllowed: z.literal(false),
  masterRenderRequiresApproval: z.literal(true),
  approvedAssets: z.object({
    visualPrimitivesVersion: z.string().min(1),
    audioBedRecommended: z.string().min(1),
    ambienceRecommended: z.string().min(1),
  }),
});
export type ProductionDefaults = z.infer<typeof ProductionDefaultsSchema>;

export const TopicHistoryEntrySchema = z.object({
  projectId: z.string().min(1),
  topic: z.string().min(1),
  normalizedTopic: z.string().min(1),
  angle: z.string().min(1),
  status: z.enum(['baseline', 'candidate', 'in-progress', 'awaiting-approval', 'approved']),
  createdAt: z.string().min(1),
});

export const TopicHistorySchema = z.object({
  schemaVersion: z.literal('1.0'),
  topics: z.array(TopicHistoryEntrySchema),
});
export type TopicHistory = z.infer<typeof TopicHistorySchema>;

export const FeedbackHistorySchema = z.object({
  schemaVersion: z.literal('1.0'),
  feedback: z.array(
    z.object({
      id: z.string().min(1),
      phase: z.string().min(1),
      summary: z.string().min(1),
      enforcedRule: z.string().min(1),
      status: z.enum(['enforced', 'pending-approval']),
    }),
  ),
});
export type FeedbackHistory = z.infer<typeof FeedbackHistorySchema>;
