import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createReviewBundleZip } from './package-review-bundle.ts';

const root = process.cwd();
const commitHash = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const pythonExe = path.join(root, '.venv-audio/Scripts/python.exe');
const zipPath = path.join(root, 'out/review-bundles/phase10-production-ready-review.zip');

const readmeLines = [
  '# Phase 10 — Production Automation & Final System Validation Review Bundle',
  '',
  '- Commit: ' + commitHash,
  '- Locked runtime commit: bc65e9d706017e2cd01d224897c3b4ab16a4764d',
  '- Phase: phase10-production-ready',
  '- Human approval status: PENDING (User + ChatGPT review for Video 02, Video 03, Video 04)',
  '',
  '## Checkpoint Summary',
  '- Checkpoint 1 (Semantic Visual Quality Fix + 4 Reusable Primitives): COMPLETE — Added boundary-crossing, dual-clock, tidal-deformation, and particle-field in src/visual/cosmic/SemanticDiagrams.tsx; generalized ScaleDiagram/PortraitScale to gate multiplier badge and depict black-hole tidal radii. Removed c < v_esc, x4, orbital event horizon, and cutaway black-hole flaws in EP02.',
  '- Checkpoint 2 (Multi-Topic Validation): COMPLETE — Rendered 540x960 previews and WebP contact sheets for EP02 (46.7s, 7 shots, QA PASS), EP03 (39.37s, 6 shots, QA PASS), and EP04 (40.83s, 6 shots, QA PASS_WITH_WARNINGS on s04 9.20s beat > 8.5s advisory). Visually inspected all 3 contact sheets + keyframes.',
  '- Checkpoint 3 (Production CLI): COMPLETE — Implemented studio-cli (`npm.cmd run produce -- ...`) supporting init, validate, asset-plan, speech, compile, qa, preview, run, resume, approve, master, publish-package, bundle, queue.',
  '- Checkpoint 4 (QA v3): COMPLETE — Bidirectional claim mapping, on-screen numeric/multiplier guard, semantic template fitness, @remotion/captions page-level check, placeholder ban, pronunciation/sync check, explicit aiReview vs humanApproval separation.',
  '- Checkpoint 5 (Token & Zero-Runtime-Edit Proof): COMPLETE — EP02, EP03, EP04 produced with 0 Codex calls and 0 edits to src/ after bc65e9d. Warm resume ran in 1.58s vs 198.48s cold; forced speech cache test hit 6/6 synth + 6/6 align (180ms).',
  '- Checkpoint 6 (Batch Queue): COMPLETE — Enforced maxGpuConcurrency=1, autoUpload=false, fault isolation verified with injected missing project without aborting healthy items.',
  '- Checkpoint 7 (Ready-to-Publish Package): COMPLETE — Generated metadata.json, description.txt, credits-and-licenses.md, subtitles.srt for EP02-04. Master 1080x1920 remains hard-gated on human previewHash approval.',
  '- Checkpoint 8 (Docs & Verification): COMPLETE — Added docs/PRODUCTION_CLI.md and updated docs/ROADMAP.md.',
  '',
  '## Pending / Unverified Items',
  '- Full HD 1080x1920 master renders and YouTube uploads remain withheld pending human preview approval.',
  '- In EP04, shot s04_venus_greenhouse runs 9.20s (QA advisory >8.5s) without dead air and with all caption pages <=37 chars.',
  '- Video 03 (39.37s) and Video 04 (40.83s) sit slightly below the 45-60s nominal range because narration stayed tight without filler.',
  '- Pilot Sun Vanish video is excluded as unchanged since Phase 9.',
  '',
];

function episodeItems(archivePrefix: string, projectId: string, previewName: string, sheetName: string) {
  const projectDir = path.join(root, 'projects', projectId);
  const outDir = path.join(root, 'out', projectId);
  return [
    { archiveName: previewName, sourcePath: path.join(outDir, previewName) },
    { archiveName: sheetName, sourcePath: path.join(outDir, sheetName) },
    { archiveName: `${archivePrefix}/script.md`, sourcePath: path.join(projectDir, 'script.md') },
    { archiveName: `${archivePrefix}/brief.json`, sourcePath: path.join(projectDir, 'brief.json') },
    { archiveName: `${archivePrefix}/source-ledger.json`, sourcePath: path.join(projectDir, 'source-ledger.json') },
    { archiveName: `${archivePrefix}/claim-ledger.json`, sourcePath: path.join(projectDir, 'claim-ledger.json') },
    { archiveName: `${archivePrefix}/science-factcheck-report.json`, sourcePath: path.join(projectDir, 'science-factcheck-report.json') },
    { archiveName: `${archivePrefix}/qa-report.json`, sourcePath: path.join(projectDir, 'qa-report.json') },
    { archiveName: `${archivePrefix}/pacing-report.json`, sourcePath: path.join(projectDir, 'pacing-report.json') },
    { archiveName: `${archivePrefix}/benchmark.json`, sourcePath: path.join(projectDir, 'benchmark.json') },
    { archiveName: `${archivePrefix}/subtitles.srt`, sourcePath: path.join(outDir, 'subtitles.srt') },
    { archiveName: `${archivePrefix}/publish-package/metadata.json`, sourcePath: path.join(projectDir, 'publish-package/metadata.json') },
    { archiveName: `${archivePrefix}/publish-package/description.txt`, sourcePath: path.join(projectDir, 'publish-package/description.txt') },
    { archiveName: `${archivePrefix}/publish-package/credits-and-licenses.md`, sourcePath: path.join(projectDir, 'publish-package/credits-and-licenses.md') },
  ];
}

const items = [
  ...episodeItems('video02', 'cosmic-ep02-black-hole', 'video02-preview.mp4', 'video02-contact-sheet.webp'),
  ...episodeItems('video03', 'cosmic-ep03-saturn-rings', 'video03-preview.mp4', 'video03-contact-sheet.webp'),
  ...episodeItems('video04', 'cosmic-ep04-venus-heat', 'video04-preview.mp4', 'video04-contact-sheet.webp'),
  { archiveName: 'reports/token-usage-report.json', sourcePath: path.join(root, 'out/phase10-reports/token-usage-report.json') },
  { archiveName: 'reports/runtime-reuse-report.json', sourcePath: path.join(root, 'out/phase10-reports/runtime-reuse-report.json') },
  { archiveName: 'reports/batch-queue-smoke-report.json', sourcePath: path.join(root, 'out/phase10-reports/batch-queue-smoke-report.json') },
  { archiveName: 'reports/cache-resume-report.json', sourcePath: path.join(root, 'out/phase10-reports/cache-resume-report.json') },
  { archiveName: 'PRODUCTION_CLI.md', sourcePath: path.join(root, 'docs/PRODUCTION_CLI.md') },
  { archiveName: 'ROADMAP.md', sourcePath: path.join(root, 'docs/ROADMAP.md') },
];

const result = createReviewBundleZip({
  zipPath,
  commitHash,
  phase: 'phase10-production-ready',
  readmeMarkdown: readmeLines.join('\n'),
  items,
  pythonExe: fs.existsSync(pythonExe) ? pythonExe : 'python',
});

console.log(JSON.stringify(result, null, 2));
