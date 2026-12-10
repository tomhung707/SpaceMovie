import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createReviewBundleZip } from './package-review-bundle.ts';

const ROOT = process.cwd();
const ZIP_PATH = path.join(ROOT, 'out', 'review-bundles', 'phase10c-tomhung-creative-qa-review.zip');

type BundleItem = { archiveName: string; sourcePath: string };
const items: BundleItem[] = [];

function addFile(archiveName: string, relSourcePath: string, required = true) {
  const full = path.join(ROOT, relSourcePath);
  if (!fs.existsSync(full)) {
    if (required) throw new Error(`Missing required review bundle file: ${relSourcePath}`);
    return;
  }
  items.push({ archiveName: archiveName.replace(/\\/g, '/'), sourcePath: full });
}

function addTree(archivePrefix: string, relDir: string, filter?: (rel: string) => boolean) {
  const fullDir = path.join(ROOT, relDir);
  if (!fs.existsSync(fullDir)) return;
  const walk = (cur: string) => {
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const next = path.join(cur, ent.name);
      if (ent.isDirectory()) walk(next);
      else {
        const relInside = path.relative(fullDir, next).replace(/\\/g, '/');
        if (!filter || filter(relInside)) {
          items.push({ archiveName: `${archivePrefix}/${relInside}`, sourcePath: next });
        }
      }
    }
  };
  walk(fullDir);
}

// 1. Creative Direction Bibles, Audit, Specs & Reference Research
const docsList = [
  'docs/PHASE10C_BASELINE_AUDIT.md',
  'docs/CHARACTER_BIBLE_TOMHUNG_COSMIC.md',
  'docs/CREATIVE_DIRECTION_BIBLE.md',
  'docs/VISUAL_COMPOSITION_BIBLE.md',
  'docs/CINEMATIC_MOTION_BIBLE.md',
  'docs/SCIENCE_STORYTELLING_BIBLE.md',
  'docs/ADVANCED_QA_BIBLE.md',
  'docs/references/cosmic-motion/reference-research.md',
  'docs/references/tomhung-cosmic/tomhung-logo-original.webp',
  'docs/references/tomhung-cosmic/tomhung-cosmic-design-sheet.jpg',
];
for (const doc of docsList) addFile(doc, doc);

// 2. Reusable Creative Director Skills (13 skills)
const directorSkills = [
  'science-research',
  'science-storytelling',
  'scriptwriting',
  'visual-direction',
  'composition',
  'cinematography',
  'character-acting',
  'motion-design',
  'kinetic-typography',
  'pacing-and-editing',
  'sound-design',
  'scientific-visual-qa',
  'creative-review',
];
for (const sk of directorSkills) {
  addFile(`skills/${sk}/SKILL.md`, `skills/${sk}/SKILL.md`);
}

// 3. TomHưng Specimens, Signature MP4s, Explorer Captures, SFX & Voice Auditions
addTree('specimens', 'out/phase10c-specimens');

// 4. All 6 Benchmarks (Videos, A/B Composite, Contact Sheets, Briefs, Ledgers, Subtitles, Per-Benchmark QA)
addTree('benchmarks', 'out/phase10c-benchmarks');
const benchmarkIds = [
  'cosmic-motion-canary-10c',
  'tomhung-character-reel',
  'cosmic-earth-marble-host',
  'cosmic-sun-vanish-ab-10c',
  'cosmic-sun-vanish-full-10c',
  'cosmic-moon-tidal-lock-10c',
];
for (const id of benchmarkIds) {
  const projFiles = [
    'brief.json',
    'source-ledger.json',
    'claim-ledger.json',
    'comprehension-questions.json',
    'visual-direction-plan.json',
    'vo.manifest.json',
  ];
  for (const f of projFiles) addFile(`projects/${id}/${f}`, `projects/${id}/${f}`, false);

  const outFiles = [
    'contact-sheet.webp',
    'subtitles.srt',
    'unified-qa-report.json',
    'rendered-visual-qa.json',
    'benchmark-metrics.json',
    'mix-report.json',
  ];
  for (const f of outFiles) addFile(`benchmarks/details/${id}/${f}`, `out/${id}/${f}`, f !== 'subtitles.srt');
}

// 5. Fault Injection Reports & Chrome Failure Screenshots
addTree('fault-injection', 'out/phase10c-qa');

// 6. Consolidated Phase 10C Reports
addTree('reports', 'out/phase10c-reports');

const head = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
const unifiedPath = path.join(ROOT, 'out', 'phase10c-reports', 'unified-qa-report.json');
const unified = fs.existsSync(unifiedPath) ? JSON.parse(fs.readFileSync(unifiedPath, 'utf8')) : null;
const summaryRows = (unified?.benchmarks ?? [])
  .map(
    (b: any) =>
      `| ${b.key} | \`${b.briefId}\` | ${b.durationSec}s | ${b.automatedStatus} | ${b.creativeScore}/100 | ${b.claimCoveragePct}% | ${(b.failedHardGates ?? []).length} |`,
  )
  .join('\n');

const readmeMarkdown = `# Phase 10C Review Bundle — TomHưng Cosmic Host, Creative Direction & Advanced QA

- **Commit:** \`${head}\`
- **Locked Runtime SHA:** \`${unified?.lockedRuntimeCommit ?? 'unknown'}\` (src/ + contracts/ zero diff: \`${unified?.runtimeDiffEmpty}\`)
- **Character Rig Status:** \`${unified?.characterRigStatus ?? 'candidate'}\` (NOT locked; awaiting Human Approval Gate)
- **Human Approval Status:** \`${unified?.humanApproval ?? 'pending'}\`
- **1080×1920 Master Renders & Batch EP02–04:** \`NOT STARTED\` (gated on Human Approval)

## Benchmarks Overview

| # | Project ID | Duration | Automated QA | Creative Score | Claim Coverage | Failed Hard Gates |
|---|---|---|---|---|---|---|
${summaryRows}

## Included Contents

- \`docs/\`: Baseline Audit, Character Bible (\`tomhung-cosmic-v1\` candidate), 5 Creative/QA Bibles, verified \`reference-research.md\`, and reference artwork.
- \`skills/\`: 13 reusable Antigravity + Codex Director Skills.
- \`specimens/\`: Model/Pose/Expression/Signature sheets, 3 signature MP4s, Style Explorer desktop & mobile screenshots (with & without debug overlays), \`voice-tomhung\` & \`narrator-vi-explainer\` WAV auditions, TomHưng SFX & sonic logo auditions, rig spec & motion manifest.
- \`benchmarks/\`: Rendered previews (\`B1\`–\`B6\`), \`sun-vanish-ab-old.mp4\` vs \`sun-vanish-ab-new.mp4\` + \`ab-side-by-side.mp4\`, \`before-after-comparison-report.md\`, per-benchmark contact sheets, subtitles (\`.srt\`), and QA metrics.
- \`projects/\`: Declarative briefs, verified NASA/NOAA/LIGO/NSIDC source/claim ledgers, comprehension questions, visual direction plans, and VO manifests.
- \`fault-injection/\`: 15-case Fault Injection report + Chrome failure PNG captures (\`F01\`, \`F02\`, \`F03\`, \`F07\`).
- \`reports/\`: Unified 10-level QA reports, audio/rig/motion/scientific/pacing/creative/regression reports, performance & cache report, Codex JSONL token usage report, known limitations, license provenance, git summary, and test/typecheck output.
- \`manifest.json\`: Full SHA-256 checksums for every bundled file.
`;

createReviewBundleZip({
  zipPath: ZIP_PATH,
  commitHash: head,
  phase: 'phase10c-tomhung-creative-qa',
  readmeMarkdown,
  items,
});

console.log('PHASE10C_BUNDLE_CREATED', { zipPath: ZIP_PATH, itemCount: items.length });
