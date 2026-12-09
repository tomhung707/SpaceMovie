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

export const EvidenceTierSchema = z.enum([
  'measured',
  'visual-semantic-review',
  'inferred',
  'human-approved',
]);
export type EvidenceTier = z.infer<typeof EvidenceTierSchema>;

export const EvidenceItemSchema = z.object({
  signal: z.string().min(1),
  source: z.string().min(1),
  value: z.union([z.string(), z.number(), z.boolean()]),
  note: z.string().optional(),
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const VisualSemanticObservationSchema = z.object({
  pillar: z.string().min(1),
  observation: z.string().min(1),
  principle: z.string().min(1),
  frameTimestampsSec: z.array(z.number().nonnegative()).optional(),
});
export type VisualSemanticObservation = z.infer<typeof VisualSemanticObservationSchema>;

export const ScienceExplainerPillarSchema = z.object({
  confidence: z.number().min(0).max(1),
  evidenceTier: EvidenceTierSchema,
  summary: z.string().min(1),
  principles: z.array(z.string().min(1)).min(1),
  evidence: z.array(EvidenceItemSchema).min(1),
});
export type ScienceExplainerPillar = z.infer<typeof ScienceExplainerPillarSchema>;

export const ScienceExplainerDnaSchema = z.object({
  visualLanguage: ScienceExplainerPillarSchema,
  motionGrammar: ScienceExplainerPillarSchema,
  cameraGrammar: ScienceExplainerPillarSchema,
  typography: ScienceExplainerPillarSchema,
  scaleVisualization: ScienceExplainerPillarSchema,
  soundDesign: ScienceExplainerPillarSchema,
  narration: ScienceExplainerPillarSchema,
  pacing: ScienceExplainerPillarSchema,
  hookAndPayoff: ScienceExplainerPillarSchema,
  scientificVisualizationAccuracy: ScienceExplainerPillarSchema,
});
export type ScienceExplainerDna = z.infer<typeof ScienceExplainerDnaSchema>;

export const MultiReferenceSynthesisSchema = z.object({
  sourceCount: z.number().int().positive(),
  sourceVideoHashes: z.array(z.string().regex(/^[0-9a-f]{64}$/)).min(1),
  synthesisStatus: z.enum(['provisional-single-reference', 'multi-reference-consensus']),
  sharedTraits: z.array(
    z.object({
      trait: z.string().min(1),
      consensusValue: z.string().min(1),
      agreementCount: z.number().int().positive(),
      totalSources: z.number().int().positive(),
    }),
  ),
  videoSpecificTraits: z.array(
    z.object({
      videoId: z.string().min(1),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
      traits: z.array(z.string().min(1)).min(1),
      doNotCopyNotes: z.array(z.string().min(1)).default([]),
    }),
  ),
  methodologyNote: z.string().min(1),
});
export type MultiReferenceSynthesis = z.infer<typeof MultiReferenceSynthesisSchema>;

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
  scienceExplainerDna: ScienceExplainerDnaSchema.optional(),
  multiReferenceSynthesis: MultiReferenceSynthesisSchema.optional(),
});
export type ExtendedStyleDna = z.infer<typeof ExtendedStyleDnaSchema>;

export const MotionPatternsReportSchema = z.object({
  schemaVersion: z.literal('1.0'),
  dnaId: z.string().min(1),
  dataOrigin: DataOriginSchema,
  offlineMetricsNote: z.string().min(1),
  regimesObserved: z.record(z.string(), z.number().int().nonnegative()),
  avgPoseChange: z.number().nonnegative(),
  cameraMotion: z.record(
    z.string(),
    z.object({
      count: z.number().int().nonnegative(),
      avgZoomPct: z.number(),
      avgPanPxPerSec: z.number(),
    }),
  ),
  recommendedPrimitives: z.array(
    z.object({
      id: z.string().min(1),
      purpose: z.string().min(1),
      easing: z.string().min(1),
      durationRangeSec: z.tuple([z.number().positive(), z.number().positive()]),
    }),
  ),
});
export type MotionPatternsReport = z.infer<typeof MotionPatternsReportSchema>;

export const PacingProfileReportSchema = z.object({
  schemaVersion: z.literal('1.0'),
  dnaId: z.string().min(1),
  dataOrigin: DataOriginSchema,
  totalDurationSec: z.number().positive(),
  offlineDetectedShotCount: z.number().int().positive(),
  offlineAvgShotSec: z.number().positive(),
  offlineMedianShotSec: z.number().positive(),
  semanticBeatNote: z.string().min(1),
  targetShortsPacing: z.object({
    hookWindowSec: z.tuple([z.number().positive(), z.number().positive()]),
    beatDurationSec: z.tuple([z.number().positive(), z.number().positive()]),
    transitionOverlapFrames: z.number().int().nonnegative(),
    wordsPerMinuteTarget: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  }),
});
export type PacingProfileReport = z.infer<typeof PacingProfileReportSchema>;
