import { z } from 'zod';

export const StoryCircleStepSchema = z.enum([
  '1-you',
  '2-need',
  '3-go',
  '4-search',
  '5-find',
  '6-take',
  '7-return',
  '8-change',
]);

export const ActNumberSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const SetupPayoffItemSchema = z.object({
  id: z.string().min(1),
  setupBeatId: z.string().min(1),
  payoffBeatId: z.string().min(1),
  propOrDetail: z.string().min(1),
  foreshadowed: z.boolean().default(true),
});

export const OpenLoopCheckItemSchema = z.object({
  id: z.string().min(1),
  openedAtBeatId: z.string().min(1),
  question: z.string().min(1),
  resolvedInEpisode: z.boolean(),
  resolvedAtBeatId: z.string().min(1).optional(),
  carriedToSeriesMysteryId: z.string().min(1).optional(),
});

export const EpisodeBeatSpecSchema = z.object({
  id: z.string().min(1),
  act: ActNumberSchema,
  storyCircleStep: StoryCircleStepSchema,
  saveTheCatTag: z.string().min(1),
  heroStage: z.string().min(1),
  locationId: z.string().min(1),
  summary: z.string().min(1),
  visualAction: z.string().min(1),
  spokenOrVoiceCount: z.number().int().nonnegative().default(0),
  propsUsed: z.array(z.string().min(1)).default([]),
  conflictTension: z.number().min(0).max(10),
  emotionalShift: z.string().min(1),
  revealsClue: z.string().min(1).optional(),
  isTwist: z.boolean().default(false),
  isRedundantWithBeatId: z.string().min(1).optional(),
});

export const EpisodeOutlineSchema = z.object({
  schemaVersion: z.literal('1.0'),
  episodeId: z.string().min(1),
  episodeNumber: z.number().int().positive(),
  title: z.string().min(1),
  targetDurationSec: z.number().int().min(180).max(1200),
  protagonistId: z.string().min(1),
  protagonistVoiceId: z.string().min(1),
  narratorVoiceId: z.string().min(1),
  hook: z.object({
    openingQuestion: z.string().min(1),
    firstVisualMystery: z.string().min(1),
    hookWithinSeconds: z.number().positive().max(30),
    episodePromise: z.string().min(1),
  }),
  motivation: z.object({
    externalGoal: z.string().min(1),
    internalNeed: z.string().min(1),
    stakesIfFailed: z.string().min(1),
  }),
  beats: z.array(EpisodeBeatSpecSchema).min(8),
  setupPayoffs: z.array(SetupPayoffItemSchema).min(1),
  openLoops: z.array(OpenLoopCheckItemSchema).min(1),
  emotionalArc: z.object({
    startEmotion: z.string().min(1),
    midpointEmotion: z.string().min(1),
    climaxEmotion: z.string().min(1),
    endEmotion: z.string().min(1),
  }),
  resolution: z.object({
    answersInitialPromise: z.boolean(),
    payoffSummary: z.string().min(1),
    characterGrowth: z.string().min(1),
  }),
});
export type EpisodeOutline = z.infer<typeof EpisodeOutlineSchema>;

export const StoryCriticCriterionSchema = z.object({
  id: z.enum([
    'hook-strength',
    'character-motivation',
    'escalating-conflict',
    'clue-logic',
    'twist-foreshadowing',
    'no-redundancy',
    'promise-payoff',
    'show-dont-tell',
    'character-lock-canon',
  ]),
  label: z.string().min(1),
  status: z.enum(['pass', 'fail', 'warn']),
  score: z.number().min(0).max(10),
  details: z.array(z.string().min(1)).min(1),
});

export const BlindAudienceQuestionSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  blindAnswer: z.string().min(1),
  groundTruthRef: z.string().min(1),
  accurate: z.boolean(),
});

export const BlindAudienceQaSchema = z.object({
  schemaVersion: z.literal('1.0'),
  episodeId: z.string().min(1),
  sourceEvaluated: z.string().min(1),
  blindReviewIsolationConfirmed: z.boolean(),
  questions: z.array(BlindAudienceQuestionSchema).length(8),
  confusionsOrGaps: z.array(z.string()),
  pass: z.boolean(),
  reviewedAt: z.string().min(1),
});
export type BlindAudienceQa = z.infer<typeof BlindAudienceQaSchema>;

export const AxisGateResultSchema = z.object({
  status: z.enum(['pass', 'fail', 'pending']),
  details: z.array(z.string().min(1)).min(1),
});

export const FourAxisQaSchema = z.object({
  technicalQa: AxisGateResultSchema,
  narrativeQa: AxisGateResultSchema,
  editingQa: AxisGateResultSchema,
  audienceQa: AxisGateResultSchema,
  overallAutomatedPass: z.boolean(),
  humanApprovalRequired: z.literal(true),
});

export const StoryCriticReportSchema = z.object({
  schemaVersion: z.literal('1.0'),
  episodeId: z.string().min(1),
  deterministicStatus: z.enum(['PASS', 'FAIL']),
  overallScore: z.number().min(0).max(10),
  criteria: z.array(StoryCriticCriterionSchema).length(9),
  fourAxisQa: FourAxisQaSchema.optional(),
  humanApproval: z.object({
    status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
    notes: z.string().min(1),
  }),
});
export type StoryCriticReport = z.infer<typeof StoryCriticReportSchema>;
