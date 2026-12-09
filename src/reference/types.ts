import { z } from 'zod';
import {
  ReaVideoSummarySchema,
  StyleDnaSchema,
} from '../../contracts/reference.schema.ts';
import { HexColorSchema } from '../../contracts/registry.schema.ts';

export const ANALYZER_VERSION = '1.0.0';
export const REA_VIDEO_PINNED_COMMIT = 'c02a5b71758c57a59cab84f9803d0121a201591e';

export const DataOriginSchema = z.enum([
  'self-rendered-demo-test',
  'external-reference',
]);
export type DataOrigin = z.infer<typeof DataOriginSchema>;

export const EvidenceItemSchema = z.object({
  signal: z.string().min(1),
  source: z.string().min(1),
  value: z.union([z.string(), z.number(), z.boolean()]),
  note: z.string().optional(),
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const DnaDimensionScoreSchema = z.object({
  confidence: z.number().min(0).max(1),
  evidence: z.array(EvidenceItemSchema).min(1),
});
export type DnaDimensionScore = z.infer<typeof DnaDimensionScoreSchema>;

export const ReferenceShotForensicsSchema = z.object({
  shotId: z.string().min(1),
  startSec: z.number().nonnegative(),
  endSec: z.number().positive(),
  durationSec: z.number().positive(),
  transitionIn: z.string().min(1),
  cameraMode: z.string().min(1),
  netZoomPct: z.number(),
  panPxPerSec: z.number(),
  motionRegime: z.string().min(1),
  poseChange: z.number().nonnegative(),
  flatRatio: z.number().min(0).max(1),
  edgeDensity: z.number().min(0).max(1),
  paletteHexes: z.array(HexColorSchema),
  drawnHexes: z.array(HexColorSchema),
  bottomOverlayDetected: z.boolean(),
});

export const ReferenceAnalysisSchema = z.object({
  schemaVersion: z.literal('1.0'),
  analyzerVersion: z.string().min(1),
  engine: z.enum(['rea-video', 'ffmpeg-local-fallback']),
  reaVideoCommit: z.string().optional(),
  dataOrigin: DataOriginSchema,
  summary: ReaVideoSummarySchema,
  videoWidth: z.number().int().positive(),
  videoHeight: z.number().int().positive(),
  audioMetrics: z.object({
    hasAudio: z.boolean(),
    rmsDbfs: z.number().nullable(),
    peakDbfs: z.number().nullable(),
    silenceRatio: z.number().min(0).max(1).nullable(),
    voicePresent: z.boolean(),
    musicPresent: z.boolean(),
    sfxCount: z.number().int().nonnegative(),
    tempoBpm: z.number().nullable(),
    beatSyncedEdit: z.boolean(),
  }),
  paletteSamples: z.array(HexColorSchema).min(3).max(12),
  cameraDistribution: z.record(z.string(), z.number().int().nonnegative()),
  captionRegionAnalysis: z.object({
    bottomBandActiveShots: z.number().int().nonnegative(),
    totalShots: z.number().int().positive(),
    estimatedWordsPerSec: z.number().nonnegative(),
  }),
  shotForensics: z.array(ReferenceShotForensicsSchema).min(1),
  rawReportPaths: z.array(z.string()),
});
export type ReferenceAnalysis = z.infer<typeof ReferenceAnalysisSchema>;

export const ExtendedStyleDnaSchema = z.object({
  schemaVersion: z.literal('1.0'),
  dataOrigin: DataOriginSchema,
  coreDna: StyleDnaSchema,
  characterDna: DnaDimensionScoreSchema.extend({
    silhouetteType: z.string().min(1),
    strokeComplexity: z.enum(['bold-minimal', 'clean-vector', 'textured']),
    facePresenceRatio: z.number().min(0).max(1),
  }),
  backgroundDna: DnaDimensionScoreSchema.extend({
    flatnessRatio: z.number().min(0).max(1),
    lightingSetup: z.string().min(1),
    recommendedDimension: z.enum(['2d', '2.5d', 'hd-2d']),
  }),
  colorPaletteDna: DnaDimensionScoreSchema.extend({
    tokens: z.object({
      ink: HexColorSchema,
      paper: HexColorSchema,
      ground: HexColorSchema,
      accent: HexColorSchema,
      secondary: HexColorSchema,
      muted: HexColorSchema,
    }),
  }),
  motionDna: DnaDimensionScoreSchema.extend({
    dominantRegimes: z.array(z.string().min(1)).min(1),
    avgPoseChange: z.number().nonnegative(),
    recommendedActingPhases: z.array(z.string().min(1)).min(1),
  }),
  cameraGrammarDna: DnaDimensionScoreSchema.extend({
    dominantCamera: z.string().min(1),
    avgNetZoomPct: z.number(),
    cutCadence: z.enum(['fast', 'medium', 'calm']),
  }),
  captionRulesDna: DnaDimensionScoreSchema.extend({
    safeZone: z.enum(['mobile-safe-bottom', 'landscape-safe-bottom']),
    bottomActivityRatio: z.number().min(0).max(1),
    wordsPerPage: z.number().int().min(1).max(12),
  }),
  soundDesignDna: DnaDimensionScoreSchema.extend({
    hasVoiceover: z.boolean(),
    hasMusic: z.boolean(),
    sfxPerMinute: z.number().nonnegative(),
    rmsDbfs: z.number().nullable(),
    peakDbfs: z.number().nullable(),
    beatSynced: z.boolean(),
  }),
});
export type ExtendedStyleDna = z.infer<typeof ExtendedStyleDnaSchema>;
