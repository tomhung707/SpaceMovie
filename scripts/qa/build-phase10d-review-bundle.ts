import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createReviewBundleZip } from './package-review-bundle.ts';

const ROOT = process.cwd();
const ZIP_PATH = path.join(ROOT, 'out', 'review', 'phase10d-tomhung-visual-explanation-review.zip');
fs.mkdirSync(path.dirname(ZIP_PATH), { recursive: true });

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

// 1. Audit & Worker Queues
addFile('docs/PHASE10D_VISUAL_AUDIT.md', 'docs/PHASE10D_VISUAL_AUDIT.md');
addFile('docs/tasks/visual-queue.md', 'docs/tasks/visual-queue.md');
addFile('docs/tasks/audio-queue.md', 'docs/tasks/audio-queue.md');

// 2. Upgraded Previews & Side-by-Side A/B Videos (exact Section 10 deliverables)
const videoFiles = [
  'D1-earth-marble.mp4',
  'D2-sun-vanish.mp4',
  'D3-moon-tidal-lock.mp4',
  'B3-vs-D1.mp4',
  'B5-vs-D2.mp4',
  'B6-vs-D3.mp4',
];
for (const vf of videoFiles) {
  addFile(`benchmarks/${vf}`, `out/phase10d-benchmarks/${vf}`);
}

// 3. Per-benchmark Contact Sheets, Storyboards, Visual Explanation Plans, Briefs, Ledgers & Subtitles
const benchmarkIds = [
  'cosmic-d1-earth-marble',
  'cosmic-d2-sun-vanish',
  'cosmic-d3-moon-tidal-lock',
];
for (const id of benchmarkIds) {
  addFile(`contact-sheets/${id}-contact-sheet.webp`, `out/${id}/contact-sheet.webp`);
  for (const pf of [
    'brief.json',
    'storyboard.json',
    'visual-explanation-plan.json',
    'visual-direction-plan.json',
    'source-ledger.json',
    'claim-ledger.json',
    'comprehension-questions.json',
    'vo.manifest.json',
  ]) {
    addFile(`projects/${id}/${pf}`, `projects/${id}/${pf}`, pf !== 'visual-direction-plan.json');
  }
  for (const ofile of [
    'subtitles.srt',
    'unified-qa-report.json',
    'semantic-visual-qa.json',
    'audio-qa-report.json',
    'rendered-visual-qa.json',
    'benchmark-metrics.json',
    'mix-report.json',
  ]) {
    addFile(`benchmarks/details/${id}/${ofile}`, `out/${id}/${ofile}`);
  }
}

// 4. Consolidated Section 10 Reports (exact filenames)
addTree('reports', 'out/phase10d-reports');

const head = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
const semPath = path.join(ROOT, 'out', 'phase10d-reports', 'semantic-visual-qa-report.json');
const creativePath = path.join(ROOT, 'out', 'phase10d-reports', 'creative-qa-report.json');
const sem = fs.existsSync(semPath) ? JSON.parse(fs.readFileSync(semPath, 'utf8')) : null;
const creative = fs.existsSync(creativePath) ? JSON.parse(fs.readFileSync(creativePath, 'utf8')) : null;

const rows = (sem?.benchmarks ?? [])
  .map((b: any) => {
    const cr = (creative?.benchmarks ?? []).find((c: any) => c.briefId === b.briefId);
    return `| ${b.key} vs ${b.baselineKey} | \`${b.briefId}\` | ${b.durationSec}s | ${b.semanticVisualStatus} (${b.metrics?.claimToVisualCoveragePct ?? 0}% cov, ${b.metrics?.uniqueCompositions ?? 0} comp) | ${cr?.level7?.totalScore ?? 'n/a'}/100 (blocked=${cr?.level7?.blockedByHardGate}) | ${(cr?.failedHardGates ?? []).length} |`;
  })
  .join('\n');

const readmeMarkdown = `# Phase 10D Review Bundle — TomHưng Visual Explanation & Production Polish

- **Status:** \`HUMAN_REVIEW_PENDING\`
- **Commit:** \`${head}\`
- **Locked Runtime SHA:** \`${sem?.lockedRuntimeCommit ?? '67408092120ea908be6bbd9ba05923fe852a98b9'}\` (src/ + contracts/ zero diff: \`${sem?.runtimeDiffEmpty}\`)
- **Character Rig Status:** \`candidate\` (\`tomhung-cosmic-v1\`, NOT locked; awaiting Human Approval Gate)
- **1080×1920 Master Renders & Batch Production:** \`NOT STARTED\` (gated on Human Approval)

## Benchmarks Summary

| Pair | Project ID | Duration | Semantic Visual QA | Creative Score | Failed Hard Gates |
|---|---|---|---|---|---|
${rows}

## Review Guide & Included Deliverables

- \`benchmarks/\`:
  - Upgraded previews: \`D1-earth-marble.mp4\` (720×1280), \`D2-sun-vanish.mp4\` (540×960), \`D3-moon-tidal-lock.mp4\` (540×960)
  - Side-by-side Phase 10C vs Phase 10D comparisons: \`B3-vs-D1.mp4\`, \`B5-vs-D2.mp4\`, \`B6-vs-D3.mp4\`
  - \`benchmarks/details/<id>/\`: \`subtitles.srt\`, per-video \`semantic-visual-qa.json\`, \`audio-qa-report.json\`, \`unified-qa-report.json\`, \`rendered-visual-qa.json\`, \`mix-report.json\`, \`benchmark-metrics.json\`
- \`contact-sheets/\`: 4×3 WebP contact sheets for D1, D2, and D3.
- \`projects/<id>/\`: \`brief.json\`, compiled \`storyboard.json\`, 12-field \`visual-explanation-plan.json\`, verified NASA/LIGO/NOAA/NSIDC \`source-ledger.json\` & \`claim-ledger.json\`, \`comprehension-questions.json\`, \`vo.manifest.json\`.
- \`reports/\`: \`semantic-visual-qa-report.json\`, \`creative-qa-report.json\`, \`audio-qa-report.json\`, \`negative-test-report.json\`, \`regression-report.json\`, \`token-usage-report.json\`, \`render-performance-report.json\`, \`git-commit-summary.txt\`, \`known-limitations.md\`, \`LICENSE_PROVENANCE.md\`, \`test-typecheck-output.txt\`.
- \`docs/\`: \`PHASE10D_VISUAL_AUDIT.md\` and worker task queues.
- \`manifest.json\`: SHA-256 checksums for every bundled artifact.
`;

createReviewBundleZip({
  zipPath: ZIP_PATH,
  commitHash: head,
  phase: 'phase10d-tomhung-visual-explanation',
  readmeMarkdown,
  items,
});

console.log('PHASE10D_BUNDLE_CREATED', { zipPath: ZIP_PATH, itemCount: items.length });
