import { StyleDnaSchema } from '../../contracts/reference.schema.ts';
import type { StyleDimension } from '../../contracts/style.schema.ts';
import {
  ExtendedStyleDnaSchema,
  type DataOrigin,
  type EvidenceItem,
  type ExtendedStyleDna,
  type MultiReferenceSynthesis,
  type ReferenceAnalysis,
  type ScienceExplainerDna,
  type ScienceExplainerPillar,
  type VisualSemanticObservation,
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

function buildMultiReferenceSynthesis(
  analyses: ReferenceAnalysis[],
  customDoNotCopy?: Record<string, string[]>,
): MultiReferenceSynthesis {
  const n = analyses.length;
  const descriptors = analyses.map((a) => {
    const avgFlat =
      a.shotForensics.reduce((sum, s) => sum + s.flatRatio, 0) /
      Math.max(1, a.shotForensics.length);
    const avgShot =
      a.shotForensics.reduce((sum, s) => sum + s.durationSec, 0) /
      Math.max(1, a.shotForensics.length);
    const dominantCam =
      Object.entries(a.cameraDistribution).sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'static';
    const orientation = a.videoWidth >= a.videoHeight ? 'landscape-16:9' : 'vertical-9:16';
    const visualSurface = avgFlat >= 0.6 ? 'flat-vector-dominant' : 'textured-hybrid';
    const cadence = avgShot <= 2.2 ? 'fast' : avgShot <= 5 ? 'medium' : 'calm';
    return {
      analysis: a,
      avgFlat,
      avgShot,
      dominantCam,
      orientation,
      visualSurface,
      cadence,
      primaryBgHex: a.paletteSamples[0] ?? '#1B2053',
      accentHex: a.paletteSamples[3] ?? '#4571ED',
    };
  });

  const sharedTraits: MultiReferenceSynthesis['sharedTraits'] = [];
  const checkConsensus = (trait: string, values: string[]) => {
    const counts = new Map<string, number>();
    for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
    const [topVal, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['unknown', 1];
    if (n === 1 || topCount >= Math.ceil(n / 2)) {
      sharedTraits.push({
        trait,
        consensusValue: topVal,
        agreementCount: topCount,
        totalSources: n,
      });
    }
  };

  checkConsensus('surfaceRendering', descriptors.map((d) => d.visualSurface));
  checkConsensus('dominantCamera', descriptors.map((d) => d.dominantCam));
  checkConsensus(
    'voiceAndMusicLayering',
    descriptors.map((d) =>
      d.analysis.audioMetrics.voicePresent && d.analysis.audioMetrics.musicPresent
        ? 'narration-plus-music'
        : d.analysis.audioMetrics.voicePresent
          ? 'narration-only'
          : 'music-or-silent',
    ),
  );
  checkConsensus('offlineCutCadence', descriptors.map((d) => d.cadence));

  const sharedSet = new Set(sharedTraits.map((s) => `${s.trait}:${s.consensusValue}`));
  const videoSpecificTraits: MultiReferenceSynthesis['videoSpecificTraits'] = descriptors.map((d) => {
    const specifics: string[] = [
      `aspect=${d.orientation} (${d.analysis.videoWidth}x${d.analysis.videoHeight})`,
      `primaryPaletteAnchor=${d.primaryBgHex}/${d.accentHex}`,
      `tempoBpm=${d.analysis.audioMetrics.tempoBpm ?? 'unmeasured'}`,
      `offlineShots=${d.analysis.shotForensics.length} (avg=${d.avgShot.toFixed(2)}s)`,
    ];
    if (!sharedSet.has(`offlineCutCadence:${d.cadence}`)) {
      specifics.push(`cutCadence=${d.cadence}`);
    }
    if (!sharedSet.has(`dominantCamera:${d.dominantCam}`)) {
      specifics.push(`camera=${d.dominantCam}`);
    }
    return {
      videoId: d.analysis.summary.video.id,
      sha256: d.analysis.summary.video.sha256,
      traits: specifics,
      doNotCopyNotes: customDoNotCopy?.[d.analysis.summary.video.id] ?? [
        'Do not copy source character mascot, script wording, exact diagram artwork, or proprietary fonts/music.',
      ],
    };
  });

  return {
    sourceCount: n,
    sourceVideoHashes: analyses.map((a) => a.summary.video.sha256),
    synthesisStatus: n >= 2 ? 'multi-reference-consensus' : 'provisional-single-reference',
    sharedTraits,
    videoSpecificTraits,
    methodologyNote:
      n >= 2
        ? `Synthesized across ${n} local reference analyses; majority-agreed technical signals promoted to sharedTraits while per-video palette, aspect, and tempo remain in videoSpecificTraits.`
        : 'Single reference analyzed so far; sharedTraits are marked provisional-single-reference until >=2 references are compared.',
  };
}

function buildScienceExplainerDna(
  analyses: ReferenceAnalysis[],
  tokens: { ink: string; paper: string; ground: string; accent: string; secondary: string; muted: string },
  avgFlatRatio: number,
  avgEdgeDensity: number,
  avgPoseChange: number,
  avgShotSec: number,
  sfxPerMinute: number,
  visualSemanticReview: VisualSemanticObservation[],
  baseConf: number,
): ScienceExplainerDna {
  const primary = analyses[0];
  const obsFor = (pillar: string) =>
    visualSemanticReview.filter((o) => o.pillar.toLowerCase() === pillar.toLowerCase());

  const makePillar = (
    pillarKey: string,
    defaultTier: ScienceExplainerPillar['evidenceTier'],
    defaultSummary: string,
    defaultPrinciples: string[],
    measuredEvidence: EvidenceItem[],
    confidence: number,
  ): ScienceExplainerPillar => {
    const semanticObs = obsFor(pillarKey);
    const hasSemantic = semanticObs.length > 0;
    const semanticEvidence: EvidenceItem[] = semanticObs.map((o) => ({
      signal: 'semantic_frame_review',
      source: 'visual-semantic-review:contact-sheet-keyframes',
      value: o.observation,
      note: o.frameTimestampsSec?.length
        ? `timestamps=[${o.frameTimestampsSec.join(', ')}]s`
        : undefined,
    }));

    return {
      confidence: Number(Math.min(0.95, hasSemantic ? Math.max(confidence, 0.82) : confidence).toFixed(2)),
      evidenceTier: hasSemantic ? 'visual-semantic-review' : defaultTier,
      summary: hasSemantic ? semanticObs.map((o) => o.observation).join(' ') : defaultSummary,
      principles: hasSemantic ? semanticObs.map((o) => o.principle) : defaultPrinciples,
      evidence: [...measuredEvidence, ...semanticEvidence],
    };
  };

  const evM = (signal: string, value: string | number | boolean, note?: string): EvidenceItem => ({
    signal,
    source: `${primary.engine}:${primary.summary.video.id}`,
    value,
    note,
  });

  return {
    visualLanguage: makePillar(
      'visualLanguage',
      'measured',
      `High-contrast flat geometric vector shapes (flatRatio=${avgFlatRatio.toFixed(3)}, edgeDensity=${avgEdgeDensity.toFixed(4)}) on deep cosmic navy.`,
      [
        'Use deep-space navy/indigo backdrop so saturated celestial bodies and luminous cream typography maintain crisp contrast.',
        'Build planets, halos, orbits, and scale rulers from clean geometric vector primitives without heavy sketchy outlines.',
      ],
      [evM('flat_ratio', Number(avgFlatRatio.toFixed(3))), evM('edge_density', Number(avgEdgeDensity.toFixed(4)))],
      baseConf,
    ),
    motionGrammar: makePillar(
      'motionGrammar',
      'measured',
      `Continuous deterministic interpolation across beat reveals (avgPoseChange=${avgPoseChange}).`,
      [
        'Animate smooth orbital revolutions, dotted photon streams, and progressive scale-bar reveals as pure functions of frame.',
        'Avoid shaky idle bobbing; give every animation an explanatory physics or scale purpose.',
      ],
      [evM('avg_pose_change', avgPoseChange), evM('dominant_regime', primary.shotForensics[0]?.motionRegime ?? 'articulated_action')],
      baseConf,
    ),
    cameraGrammar: makePillar(
      'cameraGrammar',
      'measured',
      `Steady diagram framing paired with purposeful continuous scale-zoom transitions.`,
      [
        'Keep camera steady while diagrams animate internal scale comparisons; use controlled zoom/push-in only to shift magnitude.',
        'Support radial magnifier/insert callouts when highlighting orbital altitudes or micro-scales.',
      ],
      [evM('dominant_camera', Object.keys(primary.cameraDistribution)[0] ?? 'static'), evM('offline_shots', primary.shotForensics.length)],
      baseConf,
    ),
    typography: makePillar(
      'typography',
      'inferred',
      'Clear hierarchy pairing bold sans-serif numerals with compact lower-third captions.',
      [
        'Pair oversized kinetic numerals (e.g., 8:20, 149.6M km, -73°C) with concise unit labels and pointer callouts.',
        'Keep Vietnamese subtitles inside strict 9:16 and 16:9 safe zones with dark backing or crisp outline contrast.',
      ],
      [evM('bottom_band_active_shots', primary.captionRegionAnalysis.bottomBandActiveShots)],
      0.7,
    ),
    scaleVisualization: makePillar(
      'scaleVisualization',
      'inferred',
      'Translate incomprehensible astronomical distances/times into tactile visual analogies and live rulers.',
      [
        'Never rely on raw numbers alone; show side-by-side scale ratios, ticked orbital rulers, and traveling photon pulses.',
        'Anchor abstract physics changes (e.g. gravity loss) via visible tangent trajectories.',
      ],
      [evM('palette_contrast_tokens', `${tokens.paper}/${tokens.accent}/${tokens.secondary}`)],
      0.75,
    ),
    soundDesign: makePillar(
      'soundDesign',
      'measured',
      `Clean explainer mix with ${sfxPerMinute} SFX/min (${primary.audioMetrics.sfxCount} discrete cues) and peak ${primary.audioMetrics.peakDbfs ?? 'n/a'} dBFS.`,
      [
        'Anchor UI counters, orbit sweeps, and scale transitions with crisp airy whooshes, glass pings, and soft sub-impacts.',
        'Avoid harsh horror stingers or over-compressed distortion; preserve headroom for crisp narration.',
      ],
      [
        evM('sfx_per_minute', sfxPerMinute),
        evM('peak_dbfs', primary.audioMetrics.peakDbfs ?? 'unavailable'),
        evM('rms_dbfs', primary.audioMetrics.rmsDbfs ?? 'unavailable'),
      ],
      baseConf + 0.08,
    ),
    narration: makePillar(
      'narration',
      'measured',
      `Clear continuous explainer voiceover (${primary.audioMetrics.voicePresent ? 'voice detected' : 'no voice'}) balanced cleanly over subtle music.`,
      [
        'Write concise active-voice Vietnamese sentences tuned for natural VieNeu-TTS clarity (no tongue-twister jargon stacking).',
        'Align each visual beat reveal to spoken key nouns and numbers using forced-alignment timestamps.',
      ],
      [evM('voice_present', primary.audioMetrics.voicePresent), evM('silence_ratio', primary.audioMetrics.silenceRatio ?? 0)],
      baseConf,
    ),
    pacing: makePillar(
      'pacing',
      'measured',
      `Offline scene detection measured ${primary.shotForensics.length} hard cuts (avg ${avgShotSec}s), while semantic beats transition smoothly every 3-5s.`,
      [
        'Note: Continuous motion-graphics videos under-trigger hard pixel cut detectors; segment Shorts cleanly at 3-5s per conceptual beat.',
        'Eliminate trailing dead air after narration finishes while letting awe-inspiring metric reveals breathe ~0.25-0.4s.',
      ],
      [evM('offline_avg_shot_sec', avgShotSec), evM('tempo_bpm', primary.audioMetrics.tempoBpm ?? 'unmeasured')],
      0.72,
    ),
    hookAndPayoff: makePillar(
      'hookAndPayoff',
      'inferred',
      'Open with an immediate counter-intuitive question/scale visual within 3 seconds and close by tying human relevance back to the cosmos.',
      [
        'First 3 seconds must state a vivid "What if...?" paradox paired with immediate visual action.',
        'Payoff shot summarizes the full chain of consequences and leaves one memorable scientific insight.',
      ],
      [evM('duration_sec', primary.summary.video.durationSec)],
      0.74,
    ),
    scientificVisualizationAccuracy: makePillar(
      'scientificVisualizationAccuracy',
      'inferred',
      'Respect physical constraints (speed of light c, orbital velocity, thermal inertia) and explicitly label dramatic exaggerations.',
      [
        'Every displayed astronomical constant (distance, speed of light c = 300,000 km/s, orbital speed ~30 km/s, temperatures) must be fact-checked.',
        'Where planet radii cannot fit at true-to-distance scale on screen, communicate scale metaphors honestly instead of misleading viewers.',
      ],
      [evM('source_hashes_count', analyses.length)],
      0.75,
    ),
  };
}

export function extractStyleDna(
  analyses: ReferenceAnalysis[],
  options: {
    dnaId: string;
    targetDimension?: StyleDimension;
    genre?: 'general' | 'science-explainer';
    visualSemanticReview?: VisualSemanticObservation[];
    doNotCopyByVideo?: Record<string, string[]>;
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
      ...(options.visualSemanticReview?.length
        ? {
            visualSemanticReview: options.visualSemanticReview.map(
              (o) => `[${o.pillar}] ${o.observation}`,
            ),
          }
        : {}),
      humanApproved: options.auditVerification?.humanApprovedNotes ?? [],
    },
  });

  const multiReferenceSynthesis = buildMultiReferenceSynthesis(
    analyses,
    options.doNotCopyByVideo,
  );
  const scienceExplainerDna =
    options.genre === 'science-explainer'
      ? buildScienceExplainerDna(
          analyses,
          tokens,
          avgFlatRatio,
          avgEdgeDensity,
          avgPoseChange,
          avgShotSec,
          sfxPerMinute,
          options.visualSemanticReview ?? [],
          baseConf,
        )
      : undefined;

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
    ...(scienceExplainerDna ? { scienceExplainerDna } : {}),
    multiReferenceSynthesis,
  });
}
