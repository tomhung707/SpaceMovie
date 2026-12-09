import fs from 'node:fs';
import path from 'node:path';
import {
  StylePackSchema,
  type StylePack,
  type StyleRenderer,
} from '../../contracts/style.schema.ts';
import {
  MotionPatternsReportSchema,
  PacingProfileReportSchema,
  type ExtendedStyleDna,
  type MotionPatternsReport,
  type PacingProfileReport,
  type ReferenceAnalysis,
} from './types.ts';

export type GeneratedStyleArtifacts = {
  stylePack: StylePack;
  stylePackPath: string;
  skillMdPath: string;
  licenseAuditPath: string;
  motionPatternsPath?: string;
  pacingProfilePath?: string;
};

export function buildStylePackFromDna(
  dna: ExtendedStyleDna,
  options: {
    styleId: string;
    styleName: string;
    renderer?: StyleRenderer;
    license?: string;
    source?: string;
    version?: string;
    compatibleRigs?: string[];
    description?: string;
    paletteOverride?: StylePack['palette'];
    captionDefaultsOverride?: StylePack['captionDefaults'];
    tags?: string[];
  },
): StylePack {
  const isTest = dna.dataOrigin === 'self-rendered-demo-test';
  const tokens = options.paletteOverride ?? dna.colorPaletteDna.tokens;

  return StylePackSchema.parse({
    id: options.styleId,
    name: options.styleName,
    dimension: dna.coreDna.targetDimension,
    ...(options.renderer ? { renderer: options.renderer } : {}),
    version: options.version ?? (isTest ? '0.1.0-test' : '1.0.0'),
    source:
      options.source ??
      (isTest
        ? 'reference-learning-pipeline:self-rendered-demo-test'
        : 'reference-learning-pipeline:external-reference'),
    license: options.license ?? 'ORIGINAL-DERIVED-STUDY',
    preview: `${options.styleId}.stylepack.json`,
    compatibleRigs: options.compatibleRigs ?? ['stickman-v1'],
    description:
      options.description ??
      (isTest
        ? `[TEST DATA — derived from self-rendered demo video] ${dna.coreDna.lineTreatment}`
        : `Original SVG style synthesized from reference Style DNA (${dna.coreDna.dnaId}). ${dna.coreDna.lineTreatment}.`),
    palette: tokens,
    stroke: {
      width: dna.characterDna.strokeComplexity === 'bold-minimal' ? 12 : 10,
      lineCap: 'round',
      lineJoin: 'round',
      wobbleAmount: 0,
    },
    svgFilters: {
      paperGrain: { enabled: false, baseFrequency: 0.8, opacity: 0.08 },
      handDrawnWobble: { enabled: false, scale: 0, baseFrequency: 0.02 },
      dropShadow: {
        enabled: dna.coreDna.targetDimension === '2.5d',
        dx: 0,
        dy: 6,
        blur: 6,
        opacity: 0.16,
      },
      parallaxDepth: {
        enabled: dna.coreDna.targetDimension === '2.5d',
        layerSpreadPx: dna.coreDna.targetDimension === '2.5d' ? 28 : 0,
      },
    },
    captionDefaults: options.captionDefaultsOverride ?? {
      fontFamily: 'Arial, sans-serif',
      fontSize: 68,
      color: '#FFFFFF',
      highlight: tokens.accent,
      outline: tokens.ink,
      outlineWidth: 8,
    },
    tags: options.tags ?? [
      dna.coreDna.targetDimension,
      dna.cameraGrammarDna.cutCadence,
      dna.dataOrigin,
    ],
  });
}

export function buildMotionPatternsReport(
  analyses: ReferenceAnalysis[],
  dna: ExtendedStyleDna,
): MotionPatternsReport {
  const regimesObserved: Record<string, number> = {};
  const camBuckets = new Map<string, { count: number; zoomSum: number; panSum: number }>();

  for (const a of analyses) {
    for (const sh of a.shotForensics) {
      regimesObserved[sh.motionRegime] = (regimesObserved[sh.motionRegime] ?? 0) + 1;
      const cur = camBuckets.get(sh.cameraMode) ?? { count: 0, zoomSum: 0, panSum: 0 };
      cur.count += 1;
      cur.zoomSum += sh.netZoomPct;
      cur.panSum += sh.panPxPerSec;
      camBuckets.set(sh.cameraMode, cur);
    }
  }

  const cameraMotion: MotionPatternsReport['cameraMotion'] = {};
  for (const [mode, stat] of camBuckets.entries()) {
    cameraMotion[mode] = {
      count: stat.count,
      avgZoomPct: Number((stat.zoomSum / Math.max(1, stat.count)).toFixed(2)),
      avgPanPxPerSec: Number((stat.panSum / Math.max(1, stat.count)).toFixed(3)),
    };
  }

  return MotionPatternsReportSchema.parse({
    schemaVersion: '1.0',
    dnaId: dna.coreDna.dnaId,
    dataOrigin: dna.dataOrigin,
    offlineMetricsNote:
      'Optical camera/regime stats measured offline via Rea-video / FFmpeg; conceptual diagram animations refined from visual-semantic review.',
    regimesObserved,
    avgPoseChange: dna.motionDna.avgPoseChange,
    cameraMotion,
    recommendedPrimitives: [
      {
        id: 'orbit-revolution',
        purpose: 'Smooth deterministic angular revolution along elliptical or circular orbital paths',
        easing: 'linear-continuous',
        durationRangeSec: [3.0, 12.0],
      },
      {
        id: 'scale-bar-sweep',
        purpose: 'Progressive bar/ruler expansion with synchronized numeric counter interpolation',
        easing: 'cubic-out',
        durationRangeSec: [0.8, 2.5],
      },
      {
        id: 'photon-stream',
        purpose: 'Travel-time pulse dots flowing along distance vector between source and target',
        easing: 'linear-pulse',
        durationRangeSec: [2.0, 6.0],
      },
      {
        id: 'callout-reveal',
        purpose: 'Crisp leader-line draw + fade-slide badge pop entering key physics labels',
        easing: 'ease-out-back-subtle',
        durationRangeSec: [0.35, 0.9],
      },
      {
        id: 'tangent-escape',
        purpose: 'Straight-line inertial departure once centripetal orbital constraint is removed',
        easing: 'linear-inertial',
        durationRangeSec: [1.5, 4.5],
      },
    ],
  });
}

export function buildPacingProfileReport(
  analyses: ReferenceAnalysis[],
  dna: ExtendedStyleDna,
): PacingProfileReport {
  const primary = analyses[0];
  const durations = analyses.flatMap((a) => a.shotForensics.map((s) => s.durationSec)).sort((a, b) => a - b);
  const medianShot = durations[Math.floor(durations.length / 2)] ?? dna.coreDna.pacing.avgShotSec;

  return PacingProfileReportSchema.parse({
    schemaVersion: '1.0',
    dnaId: dna.coreDna.dnaId,
    dataOrigin: dna.dataOrigin,
    totalDurationSec: Number(
      analyses.reduce((sum, a) => sum + a.summary.video.durationSec, 0).toFixed(2),
    ),
    offlineDetectedShotCount: analyses.reduce((sum, a) => sum + a.shotForensics.length, 0),
    offlineAvgShotSec: dna.coreDna.pacing.avgShotSec,
    offlineMedianShotSec: Number(medianShot.toFixed(2)),
    semanticBeatNote:
      'Continuous vector motion-graphics explainers keep shared deep-space backgrounds, so offline hard-cut detectors under-count semantic beats; Shorts should cut or morph cleanly every 3.0-5.5s on spoken clause boundaries.',
    targetShortsPacing: {
      hookWindowSec: [2.5, 3.8],
      beatDurationSec: [3.0, 5.5],
      transitionOverlapFrames: 6,
      wordsPerMinuteTarget: [135, 165],
    },
  });
}

export function renderStyleSkillMarkdown(
  dna: ExtendedStyleDna,
  stylePack: StylePack,
): string {
  const banner =
    dna.dataOrigin === 'self-rendered-demo-test'
      ? '> **TEST DATA NOTICE:** Generated from `self-rendered-demo-test` pipeline verification. Not an external production reference style.'
      : dna.coreDna.auditStatus === 'verified-cleared' &&
          dna.coreDna.ipCleared &&
          dna.coreDna.licenseAuditPassed
        ? '> **REFERENCE STYLE STUDY (CLEARED):** Original abstraction extracted from external references with verified IP clearance and license audit.'
        : `> **AUDIT REQUIRED (${dna.coreDna.auditStatus.toUpperCase()}):** IP/license audit has not passed for commercial production. Do NOT promote without human review.`;

  const p = stylePack.palette;

  return `---
name: ${stylePack.id}
description: ${stylePack.description}
---

# ${stylePack.name} (\`${stylePack.id}\`)

${banner}

## 1. Metadata & Compatibility
- **Data Origin:** \`${dna.dataOrigin}\`
- **Dimension:** \`${stylePack.dimension}\`
- **Version:** \`${stylePack.version}\`
- **License:** \`${stylePack.license}\`
- **Compatible Rigs:** ${stylePack.compatibleRigs?.join(', ') ?? 'stickman-v1'}
- **Source Video Hashes:** ${dna.coreDna.sourceVideoHashes.map((h) => `\`${h.slice(0, 12)}\``).join(', ')}

## 2. Color Palette
| Token | Hex |
|---|---|
| \`ink\` | \`${p.ink}\` |
| \`paper\` | \`${p.paper}\` |
| \`ground\` | \`${p.ground}\` |
| \`accent\` | \`${p.accent}\` |
| \`secondary\` | \`${p.secondary}\` |
| \`muted\` | \`${p.muted}\` |

## 3. Seven-Pillar Style DNA & Confidence
| Pillar | Summary | Confidence | Primary Evidence |
|---|---|---|---|
| Character | \`${dna.characterDna.silhouetteType}\` (\`${dna.characterDna.strokeComplexity}\`) | ${dna.characterDna.confidence} | ${dna.characterDna.evidence[0]?.signal}=${dna.characterDna.evidence[0]?.value} |
| Background | \`${dna.backgroundDna.lightingSetup}\` (flat=${dna.backgroundDna.flatnessRatio}) | ${dna.backgroundDna.confidence} | ${dna.backgroundDna.evidence[0]?.signal}=${dna.backgroundDna.evidence[0]?.value} |
| Palette | 6-token harmony derived from dominant luma/saturation clusters | ${dna.colorPaletteDna.confidence} | ${dna.colorPaletteDna.evidence[0]?.value} |
| Motion | Regimes: ${dna.motionDna.dominantRegimes.join(', ')} (pose delta ${dna.motionDna.avgPoseChange}) | ${dna.motionDna.confidence} | ${dna.motionDna.evidence[0]?.value} |
| Camera | \`${dna.cameraGrammarDna.dominantCamera}\`, avg shot ${dna.coreDna.pacing.avgShotSec}s (\`${dna.cameraGrammarDna.cutCadence}\`), zoom ${dna.cameraGrammarDna.avgNetZoomPct}% | ${dna.cameraGrammarDna.confidence} | ${dna.cameraGrammarDna.evidence[0]?.value} |
| Captions | \`${dna.captionRulesDna.safeZone}\`, ${dna.captionRulesDna.wordsPerPage} words/page, bottom ratio ${dna.captionRulesDna.bottomActivityRatio} | ${dna.captionRulesDna.confidence} | ${dna.captionRulesDna.evidence[0]?.value} |
| Sound | SFX ${dna.soundDesignDna.sfxPerMinute}/min, VO=${dna.soundDesignDna.hasVoiceover}, Music=${dna.soundDesignDna.hasMusic} | ${dna.soundDesignDna.confidence} | ${dna.soundDesignDna.evidence[0]?.signal}=${dna.soundDesignDna.evidence[0]?.value} |

## 4. Usage Rules for Codex & Antigravity
1. Use Remotion + SVG only; keep animations pure functions of \`(localFrame, fps, seed)\`.
2. Keep captions inside the mobile-safe bottom zone (\`left: 90, right: 90, bottom: 285\`) or landscape-safe bottom zone using \`@remotion/captions\`.
3. Never trace proprietary characters, logos, or copyrighted audio from source videos.
${
  dna.scienceExplainerDna
    ? `\n## 5. Ten-Pillar Science Explainer DNA\n${Object.entries(dna.scienceExplainerDna)
        .map(
          ([k, p]) =>
            `- **${k}** (\`${p.evidenceTier}\`, conf=${p.confidence}): ${p.summary}`,
        )
        .join('\n')}\n`
    : ''
}${
  dna.multiReferenceSynthesis
    ? `\n## 6. Multi-Reference Synthesis (${dna.multiReferenceSynthesis.synthesisStatus})\n- Sources analyzed: ${dna.multiReferenceSynthesis.sourceCount}\n- Shared traits: ${dna.multiReferenceSynthesis.sharedTraits.map((t) => `${t.trait}=${t.consensusValue} (${t.agreementCount}/${t.totalSources})`).join('; ')}\n`
    : ''
}`;
}

export function generateStyleSkillArtifacts(
  dna: ExtendedStyleDna,
  options: {
    styleId: string;
    styleName: string;
    outDir: string;
    analyses?: ReferenceAnalysis[];
    renderer?: StyleRenderer;
    license?: string;
    source?: string;
    version?: string;
    compatibleRigs?: string[];
    description?: string;
    paletteOverride?: StylePack['palette'];
    captionDefaultsOverride?: StylePack['captionDefaults'];
    tags?: string[];
  },
): GeneratedStyleArtifacts {
  const outDir = path.resolve(process.cwd(), options.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const stylePack = buildStylePackFromDna(dna, {
    styleId: options.styleId,
    styleName: options.styleName,
    renderer: options.renderer,
    license: options.license,
    source: options.source,
    version: options.version,
    compatibleRigs: options.compatibleRigs,
    description: options.description,
    paletteOverride: options.paletteOverride,
    captionDefaultsOverride: options.captionDefaultsOverride,
    tags: options.tags,
  });

  const stylePackPath = path.join(outDir, `${options.styleId}.stylepack.json`);
  const skillMdPath = path.join(outDir, 'SKILL.md');
  const licenseAuditPath = path.join(outDir, 'LICENSE_AUDIT.md');

  fs.writeFileSync(stylePackPath, `${JSON.stringify(stylePack, null, 2)}\n`, 'utf8');
  fs.writeFileSync(skillMdPath, renderStyleSkillMarkdown(dna, stylePack), 'utf8');
  fs.writeFileSync(
    licenseAuditPath,
    `# License & IP Clearance — ${options.styleId}

- **Data Origin:** \`${dna.dataOrigin}\`
- **Audit Status:** \`${dna.coreDna.auditStatus}\`
- **IP Cleared:** \`${dna.coreDna.ipCleared}\`
- **License Audit Passed:** \`${dna.coreDna.licenseAuditPassed}\`
- **Output License:** \`${stylePack.license}\`
- **Evidence Separation:** Measured (${dna.coreDna.evidenceTiers?.measured.length ?? 0}), Visual Semantic Review (${dna.coreDna.evidenceTiers?.visualSemanticReview?.length ?? 0}), Inferred (${dna.coreDna.evidenceTiers?.inferred.length ?? 0}), Human Approved (${dna.coreDna.evidenceTiers?.humanApproved.length ?? 0})
- **Notes:** No third-party source code, proprietary character rigs, CC BY-NC docs, or AGPL-3.0 code were copied.
`,
    'utf8',
  );

  let motionPatternsPath: string | undefined;
  let pacingProfilePath: string | undefined;
  if (options.analyses && options.analyses.length > 0) {
    motionPatternsPath = path.join(outDir, 'motion-patterns.json');
    pacingProfilePath = path.join(outDir, 'pacing-profile.json');
    fs.writeFileSync(
      motionPatternsPath,
      `${JSON.stringify(buildMotionPatternsReport(options.analyses, dna), null, 2)}\n`,
      'utf8',
    );
    fs.writeFileSync(
      pacingProfilePath,
      `${JSON.stringify(buildPacingProfileReport(options.analyses, dna), null, 2)}\n`,
      'utf8',
    );
  }

  return {
    stylePack,
    stylePackPath,
    skillMdPath,
    licenseAuditPath,
    ...(motionPatternsPath ? { motionPatternsPath } : {}),
    ...(pacingProfilePath ? { pacingProfilePath } : {}),
  };
}
