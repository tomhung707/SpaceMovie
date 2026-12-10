import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createReviewBundleZip, type ReviewBundleItem } from './package-review-bundle.ts';

const root = process.cwd();
const headSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const zipPath = 'out/review/phase11b-tomhung-production-validation-review.zip';

const episodes = [
  { code: 'E1', previewName: 'E1-black-hole-preview.mp4', id: 'cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den' },
  { code: 'E2', previewName: 'E2-universe-scale-preview.mp4', id: 'cosmic-vu-tru-lon-den-muc-nao' },
  { code: 'E3', previewName: 'E3-earth-rotation-preview.mp4', id: 'cosmic-tai-sao-chung-ta-khong-cam-thay-trai-dat' },
];

const items: ReviewBundleItem[] = [];

for (const ep of episodes) {
  items.push(
    { sourcePath: `out/${ep.id}/preview.mp4`, archiveName: ep.previewName },
    { sourcePath: `out/${ep.id}/contact-sheet.webp`, archiveName: `${ep.code}/contact-sheet.webp` },
    { sourcePath: `out/${ep.id}/subtitles.srt`, archiveName: `${ep.code}/subtitles.srt` },
    { sourcePath: `out/${ep.id}/storyboard.json`, archiveName: `${ep.code}/storyboard.json` },
    { sourcePath: `out/${ep.id}/unified-qa-report.json`, archiveName: `${ep.code}/unified-qa-report.json` },
    { sourcePath: `out/${ep.id}/semantic-visual-qa.json`, archiveName: `${ep.code}/semantic-visual-qa.json` },
    { sourcePath: `out/${ep.id}/audio-qa-report.json`, archiveName: `${ep.code}/audio-qa-report.json` },
    { sourcePath: `projects/${ep.id}/script.md`, archiveName: `${ep.code}/script.md` },
    { sourcePath: `projects/${ep.id}/brief.json`, archiveName: `${ep.code}/brief.json` },
    { sourcePath: `projects/${ep.id}/source-ledger.json`, archiveName: `${ep.code}/source-ledger.json` },
    { sourcePath: `projects/${ep.id}/claim-ledger.json`, archiveName: `${ep.code}/claim-ledger.json` },
    { sourcePath: `projects/${ep.id}/comprehension-questions.json`, archiveName: `${ep.code}/comprehension-questions.json` },
    { sourcePath: `projects/${ep.id}/qa-report.json`, archiveName: `${ep.code}/qa-report.json` },
    { sourcePath: `projects/${ep.id}/benchmark.json`, archiveName: `${ep.code}/benchmark.json` },
    { sourcePath: `projects/${ep.id}/publish-package/description.txt`, archiveName: `${ep.code}/publish-package/description.txt` },
    { sourcePath: `projects/${ep.id}/publish-package/source-credits.md`, archiveName: `${ep.code}/publish-package/source-credits.md` },
    { sourcePath: `projects/${ep.id}/publish-package/credits-and-licenses.md`, archiveName: `${ep.code}/publish-package/credits-and-licenses.md` },
    { sourcePath: `projects/${ep.id}/publish-package/titles.json`, archiveName: `${ep.code}/publish-package/titles.json` },
    { sourcePath: `projects/${ep.id}/publish-package/hashtags.txt`, archiveName: `${ep.code}/publish-package/hashtags.txt` },
    { sourcePath: `projects/${ep.id}/publish-package/thumbnail-9x16.webp`, archiveName: `${ep.code}/publish-package/thumbnail-9x16.webp` },
    { sourcePath: `projects/${ep.id}/publish-package/metadata.json`, archiveName: `${ep.code}/publish-package/metadata.json` },
    { sourcePath: `projects/${ep.id}/publish-package/production-report.json`, archiveName: `${ep.code}/publish-package/production-report.json` },
  );
}

// Full HD technical canary
items.push(
  { sourcePath: 'out/phase11b-fhd-canary/clean-visual-canary-1080x1920.mp4', archiveName: 'fhd-canary/clean-visual-canary-1080x1920.mp4' },
  { sourcePath: 'out/phase11b-reports/fhd-canary-report.json', archiveName: 'reports/fhd-canary-report.json' },
);

// Updated Master Skill, References, Memory & Rules
items.push(
  { sourcePath: 'AGENTS.md', archiveName: 'skills-and-memory/AGENTS.md' },
  { sourcePath: '.agents/skills/tomhung-production/SKILL.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/SKILL.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/asset-registry-digest.json', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/asset-registry-digest.json' },
  { sourcePath: '.agents/skills/tomhung-production/references/scene-recipe-library.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/scene-recipe-library.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/skill-index.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/skill-index.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/clean-visual-standard.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/clean-visual-standard.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/cli-and-brief-recipe.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/cli-and-brief-recipe.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/checked-runtime-baseline.json', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/checked-runtime-baseline.json' },
  { sourcePath: 'memory/brand-memory.json', archiveName: 'skills-and-memory/memory/brand-memory.json' },
  { sourcePath: 'memory/creative-preferences.json', archiveName: 'skills-and-memory/memory/creative-preferences.json' },
);

// Reports & Redacted Transcripts
for (const rep of [
  'brand-acting-assessment.json',
  'brand-acting-assessment.md',
  'reliability-hotfix-report.md',
  'token-comparison-report.json',
  'token-comparison-report.md',
  'resume-test-report.json',
  'e1-transcript-redacted.md',
  'e2-transcript-redacted.md',
  'e3-transcript-redacted.md',
  'runtime-diff-report.json',
  'regression-report.json',
  'test-typecheck-output.txt',
  'known-limitations.md',
  'git-commit-summary.txt',
]) {
  items.push({ sourcePath: `out/phase11b-reports/${rep}`, archiveName: `reports/${rep}` });
}

for (const it of items) {
  if (!fs.existsSync(path.resolve(root, it.sourcePath))) {
    throw new Error(`Missing required Phase 11B review bundle artifact: ${it.sourcePath}`);
  }
}

const readmeMarkdown = [
  '# Phase 11B — Standalone Production Validation & Token Optimization Review Bundle',
  '',
  `- **Commit HEAD:** \`${headSha}\``,
  '- **Review Status:** `HUMAN_REVIEW_PENDING` (`tomhung-cosmic-v1` remains `candidate`; E1–E3 remain 540×960 previews; 0 Full HD masters rendered for E1–E3; `autoUpload: false`).',
  '- **Three Topic-Only Fresh Codex Runs:**',
  '  - `E1-black-hole-preview.mp4` (`cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den`)',
  '  - `E2-universe-scale-preview.mp4` (`cosmic-vu-tru-lon-den-muc-nao`)',
  '  - `E3-earth-rotation-preview.mp4` (`cosmic-tai-sao-chung-ta-khong-cam-thay-trai-dat`)',
  '- **Full HD Technical Canary:** `fhd-canary/clean-visual-canary-1080x1920.mp4` (`1080×1920`, `30 FPS`, verified via `ffprobe`).',
  '- **SHA-256 Verification:** See `manifest.json` for checksums of every included file.',
  '',
].join('\n');

const result = createReviewBundleZip({
  zipPath,
  commitHash: headSha,
  phase: 'phase11b-tomhung-production-validation',
  readmeMarkdown,
  items,
});

console.log(
  JSON.stringify(
    {
      zipPath: result.zipPath,
      zipBytes: result.zipBytes,
      fileCount: result.entries.length,
      commitHash: headSha,
    },
    null,
    2,
  ),
);
