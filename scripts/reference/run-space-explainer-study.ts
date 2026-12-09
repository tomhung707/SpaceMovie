import fs from 'node:fs';
import path from 'node:path';
import { analyzeReferenceVideo } from '../../src/reference/analyzer.ts';
import { extractStyleDna } from '../../src/reference/style-dna-extractor.ts';
import { generateStyleSkillArtifacts } from '../../src/reference/style-skill-generator.ts';
import type { VisualSemanticObservation } from '../../src/reference/types.ts';

const VISUAL_SEMANTIC_REVIEW: VisualSemanticObservation[] = [
  {
    pillar: 'visualLanguage',
    observation:
      'Frames at 0-27s pair a deep indigo backdrop with clean, borderless flat geometric shapes, soft concentric planet halos, dashed orbit rings, and zero sketchy ink outlines; at 27.3-34.5s warm beige-pink macro contrast breaks monotony before returning to cosmic dark blue.',
    principle:
      'Use crisp flat-vector geometry with atmospheric concentric halos on a deep space navy background (#0E1438) for maximum mobile readability.',
    frameTimestampsSec: [4.75, 14.5, 21.0, 29.25],
  },
  {
    pillar: 'motionGrammar',
    observation:
      'Motion comes from continuous scale zooms, orbital progression along arcs, dotted light-pulse streams from Sun to Earth, and pointer callout wipes rather than constant screen shake.',
    principle:
      'Drive movement with purposeful deterministic astrophysics animations: photon streams, orbital angular progression, progressive scale bars, and tangent escape lines.',
    frameTimestampsSec: [4.75, 14.5, 21.0],
  },
  {
    pillar: 'cameraGrammar',
    observation:
      'Camera stays stable for scientific diagrams while zooming smoothly across powers of ten; localized radial magnifiers isolate small orbital details (e.g. LEO altitude vs Earth radius) inside a wide orbital shot.',
    principle:
      'Keep framing locked during data comparisons; use zoom solely to traverse physical scales and circular inset magnifiers for tiny phenomena.',
    frameTimestampsSec: [9.75, 21.0, 22.75],
  },
  {
    pillar: 'typography',
    observation:
      'Oversized sans-serif numerals ("5:17 min:s", "184,000 light-years", "56,000 km") anchor eye focus, paired with thin leader lines naming planets/orbits and compact bottom subtitles backed by dark pills over bright frames.',
    principle:
      'Lead each visual beat with one bold numeric anchor, micro unit subtitle, and crisp pointer labels while confining captions to a high-contrast safe zone.',
    frameTimestampsSec: [4.75, 14.5, 22.75, 32.5],
  },
  {
    pillar: 'scaleVisualization',
    observation:
      'Abstract distances become intuitive via concrete household analogies (shrinking Earth to a basketball, a probe shrinking to a 2 cm grape on a fingertip) alongside a continuous field-of-view scale ruler.',
    principle:
      'Pair every large astronomical metric with an everyday physical analogy or normalized scale ruler.',
    frameTimestampsSec: [16.25, 21.0, 29.25, 48.75],
  },
  {
    pillar: 'soundDesign',
    observation:
      'Measured mix sits cleanly around -17.2 RMS / -1.2 peak dBFS with 13 crisp non-intrusive SFX hits (~15/min) and 94 BPM upbeat pulse underneath clear voiceover.',
    principle:
      'Use gentle airy whooshes, soft glass/marimba scale pings, and luminous warm synth pulses; never overpower narration.',
    frameTimestampsSec: [1.5, 21.0, 48.75],
  },
  {
    pillar: 'narration',
    observation:
      'Voiceover delivers short, vivid clauses synced tightly to visual state changes (e.g., photon timer, analogy shift, summary timeline).',
    principle:
      'Author short active-voice Vietnamese narration clauses so each spoken phrase triggers a single clear diagram state change via forced alignment.',
    frameTimestampsSec: [14.5, 29.25, 48.75],
  },
  {
    pillar: 'pacing',
    observation:
      'Offline Rea-video detected only 3 hard luminance cuts (0-27.29s, 27.29-34.54s, 34.54-52s), whereas keyframe review shows ~10 distinct conceptual visual beats spaced roughly every 3-5 seconds.',
    principle:
      'Do not rely solely on pixel-cut counters for motion graphics; structure Shorts into 3-5s semantic visual beats with tight alignment and zero dead air.',
    frameTimestampsSec: [3.25, 9.75, 14.5, 21.0, 27.5, 35.75, 42.25, 48.75],
  },
  {
    pillar: 'hookAndPayoff',
    observation:
      'Opens directly with the premise scale span and closes with a single horizontal powers-of-ten summary diagram tying the entire journey together.',
    principle:
      'Open within 3 seconds on a striking paradox or visual question; close with a clean visual synthesis diagram delivering the scientific takeaway.',
    frameTimestampsSec: [3.25, 48.75],
  },
  {
    pillar: 'scientificVisualizationAccuracy',
    observation:
      'Explicitly labels when an indicator is oversized for legibility (26s: "not to scale") rather than pretending orbital distances and radii are 1:1 on screen.',
    principle:
      'Verify every physical constant (speed of light, orbital velocity, distance, temperature) and explicitly qualify non-to-scale diagrammatic exaggerations.',
    frameTimestampsSec: [14.5, 26.0, 43.75],
  },
];

function main() {
  const videoPath = '.cache/reference/downloads/flat-space-explainer.mp4';
  const outDir = path.resolve(process.cwd(), 'docs/references/cosmic-explainer');
  fs.mkdirSync(outDir, { recursive: true });

  const first = analyzeReferenceVideo({
    videoPath,
    dataOrigin: 'external-reference',
    engine: 'auto',
  });
  const second = analyzeReferenceVideo({
    videoPath,
    dataOrigin: 'external-reference',
    engine: 'auto',
  });

  const dna = extractStyleDna([first.analysis], {
    dnaId: 'cosmic-explainer-dna-v1',
    targetDimension: '2d',
    genre: 'science-explainer',
    visualSemanticReview: VISUAL_SEMANTIC_REVIEW,
    doNotCopyByVideo: {
      'flat-space-explainer': [
        'Do NOT copy the Orbi one-eyed yellow satellite mascot or its proportions/character identity.',
        'Do NOT copy any CC BY-NC 4.0 Markdown prose, prompt templates, or STYLE.md text from Lemo-Opuscar.',
        'Do NOT copy the "28 powers of ten from a galaxy to a virus" script or exact visual compositions.',
      ],
    },
    auditVerification: {
      auditStatus: 'verified-cleared',
      ipCleared: true,
      licenseAuditPassed: true,
      humanApprovedNotes: [
        'Demo video film flat-space-explainer.mp4 audited as CC BY 4.0 (code MIT, credits OFL-1.1 / Apache-2.0 / CC0-1.0); zero CC BY-NC Markdown docs ingested.',
        'Synthesized cosmic-explainer-v1 uses 100% original palette, vector primitives, probe emblem, and Vietnamese audio.',
      ],
    },
  });

  const cosmicPalette = {
    ink: '#070B1E',
    paper: '#0E1438',
    ground: '#182254',
    accent: '#F5A623',
    secondary: '#4CC9F0',
    muted: '#8FA3CC',
  };

  const artifacts = generateStyleSkillArtifacts(dna, {
    styleId: 'cosmic-explainer-v1',
    styleName: 'Cosmic Explainer Flat Vector',
    outDir,
    analyses: [first.analysis],
    renderer: 'svg-cosmic',
    license: 'ORIGINAL-INTERNAL',
    source: 'animation-studio-original:phase8a-reference-study',
    version: '1.0.0',
    compatibleRigs: ['cosmic-vector-v1', 'stickman-v1'],
    description:
      'Original flat-vector science and space explainer style featuring deep cosmic indigo layers, geometric celestial diagrams, kinetic metric callouts, and mobile/landscape safe captions.',
    paletteOverride: cosmicPalette,
    captionDefaultsOverride: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 58,
      color: '#FFF6E8',
      highlight: '#F5A623',
      outline: '#070B1E',
      outlineWidth: 8,
    },
    tags: ['2d', 'science-explainer', 'space', 'flat-vector', 'shorts-and-16x9'],
  });

  const referenceAnalysisPath = path.join(outDir, 'reference-analysis.json');
  const styleDnaPath = path.join(outDir, 'style-dna.json');
  fs.writeFileSync(referenceAnalysisPath, `${JSON.stringify(first.analysis, null, 2)}\n`, 'utf8');
  fs.writeFileSync(styleDnaPath, `${JSON.stringify(dna, null, 2)}\n`, 'utf8');

  console.log(
    JSON.stringify(
      {
        videoPath,
        engine: first.analysis.engine,
        sha256: first.analysis.summary.video.sha256,
        firstRunCacheHit: first.cacheHit,
        secondRunCacheHit: second.cacheHit,
        dependencyHash: first.dependencyHash,
        outputs: {
          referenceAnalysisPath,
          styleDnaPath,
          motionPatternsPath: artifacts.motionPatternsPath,
          pacingProfilePath: artifacts.pacingProfilePath,
          stylePackPath: artifacts.stylePackPath,
          skillMdPath: artifacts.skillMdPath,
          licenseAuditPath: artifacts.licenseAuditPath,
          contactSheetPath: 'out/reference-space-explainer/reference-contact-sheet.png',
        },
      },
      null,
      2,
    ),
  );
}

main();
