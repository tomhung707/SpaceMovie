import fs from 'node:fs';
import path from 'node:path';
import { StylePackSchema, type StylePack } from '../../contracts/style.schema.ts';
import type { ExtendedStyleDna } from './types.ts';

export type GeneratedStyleArtifacts = {
  stylePack: StylePack;
  stylePackPath: string;
  skillMdPath: string;
  licenseAuditPath: string;
};

export function buildStylePackFromDna(
  dna: ExtendedStyleDna,
  options: {
    styleId: string;
    styleName: string;
  },
): StylePack {
  const isTest = dna.dataOrigin === 'self-rendered-demo-test';
  const tokens = dna.colorPaletteDna.tokens;

  return StylePackSchema.parse({
    id: options.styleId,
    name: options.styleName,
    dimension: dna.coreDna.targetDimension,
    version: isTest ? '0.1.0-test' : '1.0.0',
    source: isTest
      ? 'reference-learning-pipeline:self-rendered-demo-test'
      : 'reference-learning-pipeline:external-reference',
    license: 'ORIGINAL-DERIVED-STUDY',
    preview: `${options.styleId}.stylepack.json`,
    compatibleRigs: ['stickman-v1'],
    description: isTest
      ? `[TEST DATA — derived from self-rendered demo video] ${dna.coreDna.lineTreatment}`
      : `Original SVG style synthesized from reference Style DNA (${dna.coreDna.dnaId}). ${dna.coreDna.lineTreatment}.`,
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
    captionDefaults: {
      fontFamily: 'Arial, sans-serif',
      fontSize: 68,
      color: '#FFFFFF',
      highlight: tokens.accent,
      outline: tokens.ink,
      outlineWidth: 8,
    },
    tags: [
      dna.coreDna.targetDimension,
      dna.cameraGrammarDna.cutCadence,
      dna.dataOrigin,
    ],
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
2. Keep captions inside the mobile-safe bottom zone (\`left: 90, right: 90, bottom: 285\`) using \`@remotion/captions\`.
3. Never trace proprietary characters, logos, or copyrighted audio from source videos.
`;
}

export function generateStyleSkillArtifacts(
  dna: ExtendedStyleDna,
  options: {
    styleId: string;
    styleName: string;
    outDir: string;
  },
): GeneratedStyleArtifacts {
  const outDir = path.resolve(process.cwd(), options.outDir);
  fs.mkdirSync(outDir, { recursive: true });

  const stylePack = buildStylePackFromDna(dna, {
    styleId: options.styleId,
    styleName: options.styleName,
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
- **Evidence Separation:** Measured (${dna.coreDna.evidenceTiers?.measured.length ?? 0}), Inferred (${dna.coreDna.evidenceTiers?.inferred.length ?? 0}), Human Approved (${dna.coreDna.evidenceTiers?.humanApproved.length ?? 0})
- **Notes:** No third-party source code, proprietary character rigs, CC BY-NC docs, or AGPL-3.0 code were copied.
`,
    'utf8',
  );

  return { stylePack, stylePackPath, skillMdPath, licenseAuditPath };
}
