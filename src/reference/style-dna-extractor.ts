import { StyleDnaSchema } from '../../contracts/reference.schema.ts';
import type { StyleDimension } from '../../contracts/style.schema.ts';
import {
  ExtendedStyleDnaSchema,
  type DataOrigin,
  type EvidenceItem,
  type ExtendedStyleDna,
  type ReferenceAnalysis,
} from './types.ts';

function rgbLuminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbSaturation(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function pickPaletteTokens(samples: string[]) {
  const unique = [...new Set(samples)];
  const byLumaDesc = [...unique].sort((a, b) => rgbLuminance(b) - rgbLuminance(a));
  const byLumaAsc = [...unique].sort((a, b) => rgbLuminance(a) - rgbLuminance(b));
  const bySatDesc = [...unique].sort((a, b) => rgbSaturation(b) - rgbSaturation(a));

  const paper = byLumaDesc[0] ?? '#F8EEDC';
  const ground = byLumaDesc.find((c) => c !== paper) ?? '#E8D8BE';
  const ink = byLumaAsc[0] ?? '#24313C';
  const accent =
    bySatDesc.find((c) => c !== paper && c !== ground && c !== ink) ?? '#E76E50';
  const secondary =
    bySatDesc.find((c) => c !== paper && c !== ground && c !== ink && c !== accent) ??
    '#70A9A0';
  const muted =
    unique.find(
      (c) => ![paper, ground, ink, accent, secondary].includes(c),
    ) ?? '#D9CDB9';

  return { ink, paper, ground, accent, secondary, muted };
}

export function extractStyleDna(
  analyses: ReferenceAnalysis[],
  options: {
    dnaId: string;
    targetDimension?: StyleDimension;
    auditVerification?: {
      auditStatus: 'unverified' | 'verified-cleared' | 'restricted-nc' | 'rejected';
      ipCleared: boolean;
      licenseAuditPassed: boolean;
      humanApprovedNotes?: string[];
    };
  },
): ExtendedStyleDna {
  if (analyses.length === 0) {
    throw new Error('extractStyleDna requires at least 1 ReferenceAnalysis.');
  }

  const targetDimension = options.targetDimension ?? '2d';
  const hasTestInput = analyses.some((a) => a.dataOrigin === 'self-rendered-demo-test');
  const dataOrigin: DataOrigin = hasTestInput
    ? 'self-rendered-demo-test'
    : 'external-reference';

  const allShots = analyses.flatMap((a) => a.shotForensics);
  const avgShotSec = Number(
    (
      allShots.reduce((sum, s) => sum + s.durationSec, 0) / Math.max(1, allShots.length)
    ).toFixed(2),
  );
  const cutCadence: 'fast' | 'medium' | 'calm' =
    avgShotSec <= 2.2 ? 'fast' : avgShotSec <= 5 ? 'medium' : 'calm';

  const avgFlatRatio =
    allShots.reduce((s, sh) => s + sh.flatRatio, 0) / Math.max(1, allShots.length);
  const avgEdgeDensity =
    allShots.reduce((s, sh) => s + sh.edgeDensity, 0) / Math.max(1, allShots.length);
  const avgPoseChange = Number(
    (
      allShots.reduce((s, sh) => s + sh.poseChange, 0) / Math.max(1, allShots.length)
    ).toFixed(3),
  );

  const palettePool = analyses.flatMap((a) => a.paletteSamples);
  const tokens = pickPaletteTokens(palettePool);

  const camCounts = new Map<string, number>();
  for (const a of analyses) {
    for (const [mode, count] of Object.entries(a.cameraDistribution)) {
      camCounts.set(mode, (camCounts.get(mode) ?? 0) + count);
    }
  }
  const dominantCamera =
    [...camCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'static';
  const avgNetZoomPct = Number(
    (
      allShots.reduce((s, sh) => s + sh.netZoomPct, 0) / Math.max(1, allShots.length)
    ).toFixed(2),
  );

  const regimeCounts = new Map<string, number>();
  for (const sh of allShots) {
    regimeCounts.set(sh.motionRegime, (regimeCounts.get(sh.motionRegime) ?? 0) + 1);
  }
  const dominantRegimes = [...regimeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k);

  const totalBottomActive = analyses.reduce(
    (s, a) => s + a.captionRegionAnalysis.bottomBandActiveShots,
    0,
  );
  const bottomActivityRatio = Number(
    (totalBottomActive / Math.max(1, allShots.length)).toFixed(2),
  );

  const totalDurationMin =
    analyses.reduce((s, a) => s + a.summary.video.durationSec, 0) / 60;
  const totalSfx = analyses.reduce((s, a) => s + a.audioMetrics.sfxCount, 0);
  const sfxPerMinute = Number((totalSfx / Math.max(0.05, totalDurationMin)).toFixed(1));
  const primaryEngine = analyses[0].engine;
  const sourceHashes = analyses.map((a) => a.summary.video.sha256);
  const baseConf = primaryEngine === 'rea-video' ? 0.78 : 0.55;

  const ev = (signal: string, value: string | number | boolean, note?: string): EvidenceItem => ({
    signal,
    source: `${primaryEngine}:${analyses[0].summary.video.id}`,
    value,
    note,
  });

  const coreDna = StyleDnaSchema.parse({
    schemaVersion: '1.0',
    dnaId: options.dnaId,
    targetDimension,
    sourceVideoHashes: sourceHashes,
    pacing: {
      avgShotSec,
      cutCadence,
      transitionBias: 'cut',
    },
    colorPalette: [
      tokens.ink,
      tokens.paper,
      tokens.ground,
      tokens.accent,
      tokens.secondary,
      tokens.muted,
    ],
    lineTreatment:
      avgFlatRatio > 0.65
        ? 'Clean flat vector fills with crisp geometric outlines'
        : 'Textured vector strokes with layered contrast',
    motionPrinciples: [
      'Deterministic frame-pure kinematics',
      'Anticipation -> Action -> Hold -> Settle acting beats',
      dominantCamera.includes('static')
        ? 'Locked background plane with articulated character motion'
        : 'Subtle push/pan camera emphasis synchronized to beats',
    ],
    captionLayout: {
      position: targetDimension === 'hd-2d' ? 'landscape-safe-bottom' : 'mobile-safe-bottom',
      wordsPerPage: targetDimension === 'hd-2d' ? 10 : 5,
    },
    auditStatus: options.auditVerification?.auditStatus ?? 'unverified',
    ipCleared: options.auditVerification?.ipCleared ?? false,
    licenseAuditPassed: options.auditVerification?.licenseAuditPassed ?? false,
    evidenceTiers: {
      measured: [
        `avgShotSec=${avgShotSec}`,
        `flatRatio=${avgFlatRatio.toFixed(3)}`,
        `edgeDensity=${avgEdgeDensity.toFixed(4)}`,
        `dominantCamera=${dominantCamera}`,
        `sfxPerMinute=${sfxPerMinute}`,
      ],
      inferred: [
        `cutCadence=${cutCadence}`,
        `palette=[${tokens.ink},${tokens.paper},${tokens.accent}]`,
        `regimes=${dominantRegimes.join(',') || 'anchored_pose'}`,
      ],
      humanApproved: options.auditVerification?.humanApprovedNotes ?? [],
    },
  });

  return ExtendedStyleDnaSchema.parse({
    schemaVersion: '1.0',
    dataOrigin,
    coreDna,
    characterDna: {
      confidence: Number((baseConf - 0.1).toFixed(2)),
      silhouetteType: avgFlatRatio > 0.65 ? 'geometric-2d-rig' : 'layered-vector-rig',
      strokeComplexity: avgEdgeDensity < 0.09 ? 'bold-minimal' : 'clean-vector',
      facePresenceRatio: 0,
      evidence: [
        ev('flat_ratio', Number(avgFlatRatio.toFixed(3)), 'Indicates vector/flat character fills'),
        ev('edge_density', Number(avgEdgeDensity.toFixed(4)), 'Indicates clean bold contour lines'),
      ],
    },
    backgroundDna: {
      confidence: Number(baseConf.toFixed(2)),
      flatnessRatio: Number(avgFlatRatio.toFixed(3)),
      lightingSetup: 'high_key_flat_2d',
      recommendedDimension: targetDimension,
      evidence: [
        ev('flat_ratio', Number(avgFlatRatio.toFixed(3))),
        ev('background_hex', tokens.paper),
      ],
    },
    colorPaletteDna: {
      confidence: Number((baseConf + 0.1).toFixed(2)),
      tokens,
      evidence: [
        ev('dominant_paper', tokens.paper),
        ev('dominant_ink', tokens.ink),
        ev('dominant_accent', tokens.accent),
      ],
    },
    motionDna: {
      confidence: Number(baseConf.toFixed(2)),
      dominantRegimes: dominantRegimes.length > 0 ? dominantRegimes : ['anchored_pose'],
      avgPoseChange,
      recommendedActingPhases: ['anticipation', 'action', 'hold', 'settle'],
      evidence: [
        ev('dominant_regime', dominantRegimes[0] ?? 'anchored_pose'),
        ev('avg_pose_change', avgPoseChange),
      ],
    },
    cameraGrammarDna: {
      confidence: Number(baseConf.toFixed(2)),
      dominantCamera,
      avgNetZoomPct,
      cutCadence,
      evidence: [
        ev('dominant_camera', dominantCamera),
        ev('avg_net_zoom_pct', avgNetZoomPct),
        ev('avg_shot_sec', avgShotSec),
      ],
    },
    captionRulesDna: {
      confidence: Number((bottomActivityRatio > 0 ? baseConf : 0.45).toFixed(2)),
      safeZone: 'mobile-safe-bottom',
      bottomActivityRatio,
      wordsPerPage: 5,
      evidence: [
        ev('bottom_overlay_ratio', bottomActivityRatio, 'Measured bottom safe-zone overlay density'),
      ],
    },
    soundDesignDna: {
      confidence: Number((analyses[0].audioMetrics.hasAudio ? baseConf : 0.35).toFixed(2)),
      hasVoiceover: analyses.some((a) => a.audioMetrics.voicePresent),
      hasMusic: analyses.some((a) => a.audioMetrics.musicPresent),
      sfxPerMinute,
      rmsDbfs: analyses[0].audioMetrics.rmsDbfs,
      peakDbfs: analyses[0].audioMetrics.peakDbfs,
      beatSynced: analyses.some((a) => a.audioMetrics.beatSyncedEdit),
      evidence: [
        ev('has_audio', analyses[0].audioMetrics.hasAudio),
        ev('sfx_per_minute', sfxPerMinute),
        ev('peak_dbfs', analyses[0].audioMetrics.peakDbfs ?? 'unavailable'),
      ],
    },
  });
}
