import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createReviewBundleZip, type ReviewBundleItem } from './package-review-bundle.ts';

const root = process.cwd();
const headSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const zipPath = 'out/review/phase11a-tomhung-master-production-skill-review.zip';

const candidateFiles: Array<{ sourcePath: string; archiveName: string }> = [
  // Clean Visual Canary
  { sourcePath: 'out/phase11a-canary/clean-visual-canary.mp4', archiveName: 'canary/clean-visual-canary.mp4' },
  { sourcePath: 'out/cosmic-clean-visual-canary/contact-sheet.webp', archiveName: 'canary/contact-sheet.webp' },
  { sourcePath: 'out/cosmic-clean-visual-canary/unified-qa-report.json', archiveName: 'canary/unified-qa-report.json' },

  // Standalone Codex Acceptance Deliverables (cosmic-earth-stop-spin)
  { sourcePath: 'out/cosmic-earth-stop-spin/preview.mp4', archiveName: 'acceptance-video/preview.mp4' },
  { sourcePath: 'out/cosmic-earth-stop-spin/contact-sheet.webp', archiveName: 'acceptance-video/contact-sheet.webp' },
  { sourcePath: 'out/cosmic-earth-stop-spin/subtitles.srt', archiveName: 'acceptance-video/subtitles.srt' },
  { sourcePath: 'out/cosmic-earth-stop-spin/unified-qa-report.json', archiveName: 'acceptance-video/unified-qa-report.json' },
  { sourcePath: 'out/cosmic-earth-stop-spin/semantic-visual-qa.json', archiveName: 'acceptance-video/semantic-visual-qa.json' },
  { sourcePath: 'out/cosmic-earth-stop-spin/audio-qa-report.json', archiveName: 'acceptance-video/audio-qa-report.json' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/source-ledger.json', archiveName: 'acceptance-project/source-ledger.json' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/claim-ledger.json', archiveName: 'acceptance-project/claim-ledger.json' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/script.md', archiveName: 'acceptance-project/script.md' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/comprehension-questions.json', archiveName: 'acceptance-project/comprehension-questions.json' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/brief.json', archiveName: 'acceptance-project/brief.json' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/publish-package/description.txt', archiveName: 'acceptance-project/publish-package/description.txt' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/publish-package/source-credits.md', archiveName: 'acceptance-project/publish-package/source-credits.md' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/publish-package/credits-and-licenses.md', archiveName: 'acceptance-project/publish-package/credits-and-licenses.md' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/publish-package/titles.json', archiveName: 'acceptance-project/publish-package/titles.json' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/publish-package/hashtags.txt', archiveName: 'acceptance-project/publish-package/hashtags.txt' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/publish-package/thumbnail-9x16.webp', archiveName: 'acceptance-project/publish-package/thumbnail-9x16.webp' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/publish-package/metadata.json', archiveName: 'acceptance-project/publish-package/metadata.json' },
  { sourcePath: 'projects/cosmic-earth-stop-spin/publish-package/production-report.json', archiveName: 'acceptance-project/publish-package/production-report.json' },

  // Master Production Skill, AGENTS & Studio Docs / Memory
  { sourcePath: 'AGENTS.md', archiveName: 'skills-and-memory/AGENTS.md' },
  { sourcePath: '.agents/skills/tomhung-production/SKILL.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/SKILL.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/clean-visual-standard.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/clean-visual-standard.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/cli-and-brief-recipe.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/cli-and-brief-recipe.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/creative-lessons-and-brand.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/creative-lessons-and-brand.md' },
  { sourcePath: '.agents/skills/tomhung-production/references/pipeline-p01-p10.md', archiveName: 'skills-and-memory/.agents/skills/tomhung-production/references/pipeline-p01-p10.md' },
  { sourcePath: 'memory/brand-memory.json', archiveName: 'skills-and-memory/memory/brand-memory.json' },
  { sourcePath: 'memory/creative-preferences.json', archiveName: 'skills-and-memory/memory/creative-preferences.json' },
  { sourcePath: 'memory/production-defaults.json', archiveName: 'skills-and-memory/memory/production-defaults.json' },
  { sourcePath: 'memory/topic-history.json', archiveName: 'skills-and-memory/memory/topic-history.json' },
  { sourcePath: 'memory/feedback-history.json', archiveName: 'skills-and-memory/memory/feedback-history.json' },
  { sourcePath: 'docs/PRODUCTION_PLAYBOOK.md', archiveName: 'skills-and-memory/docs/PRODUCTION_PLAYBOOK.md' },
  { sourcePath: 'docs/STANDALONE_CODEX_GUIDE.md', archiveName: 'skills-and-memory/docs/STANDALONE_CODEX_GUIDE.md' },
  { sourcePath: 'docs/PRODUCTION_MODES.md', archiveName: 'skills-and-memory/docs/PRODUCTION_MODES.md' },
  { sourcePath: 'docs/SKILL_INVENTORY.md', archiveName: 'skills-and-memory/docs/SKILL_INVENTORY.md' },
  { sourcePath: 'docs/PRODUCTION_CLI.md', archiveName: 'skills-and-memory/docs/PRODUCTION_CLI.md' },
  { sourcePath: 'docs/CHECKPOINT_AND_RESUME.md', archiveName: 'skills-and-memory/docs/CHECKPOINT_AND_RESUME.md' },

  // Phase 11A Reports & Acceptance Summary
  { sourcePath: 'out/phase11a-acceptance/last-message.md', archiveName: 'reports/acceptance-last-message.md' },
  { sourcePath: 'out/phase11a-reports/acceptance-transcript-redacted.md', archiveName: 'reports/acceptance-transcript-redacted.md' },
  { sourcePath: 'out/phase11a-reports/token-usage-report.json', archiveName: 'reports/token-usage-report.json' },
  { sourcePath: 'out/phase11a-reports/runtime-diff-report.json', archiveName: 'reports/runtime-diff-report.json' },
  { sourcePath: 'out/phase11a-reports/regression-report.json', archiveName: 'reports/regression-report.json' },
  { sourcePath: 'out/phase11a-reports/clean-visual-canary-report.json', archiveName: 'reports/clean-visual-canary-report.json' },
  { sourcePath: 'out/phase11a-reports/known-limitations.md', archiveName: 'reports/known-limitations.md' },
  { sourcePath: 'out/phase11a-reports/git-commit-summary.txt', archiveName: 'reports/git-commit-summary.txt' },
  { sourcePath: 'out/phase11a-reports/test-typecheck-output.txt', archiveName: 'reports/test-typecheck-output.txt' },
];

const items: ReviewBundleItem[] = candidateFiles.map((f) => {
  const abs = path.resolve(root, f.sourcePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Missing required deliverable for Phase 11A review ZIP: ${f.sourcePath}`);
  }
  return f;
});

const readmeMarkdown = [
  '# Phase 11A — TomHưng Master Production Skill, Clean Visual Standard & Standalone Codex Review Bundle',
  '',
  `- **Commit HEAD:** \`${headSha}\``,
  '- **Review Gate Status:** `HUMAN_REVIEW_PENDING` (`tomhung-cosmic-v1` remains `candidate`; no 1080×1920 master rendered; `autoUpload: false`).',
  '- **Clean Visual Standard:** Production frames omit source attribution, NOAA/agency notes, technical annotations, and debug overlays by default while keeping titles, scientific labels, essential scale disclaimers, and forced-aligned Vietnamese karaoke subtitles.',
  '- **Standalone Topic-Only Acceptance Test:** Prompt `"Làm video về điều gì xảy ra nếu Trái Đất ngừng quay."` completed autonomously in Codex CLI (`projects/cosmic-earth-stop-spin/`, 45.1s preview, 0 runtime edits to `src/`/`contracts/`, 0 nested worker calls).',
  '- **Manifest:** See `manifest.json` for SHA-256 checksums of every included file.',
  '',
].join('\n');

const result = createReviewBundleZip({
  zipPath,
  commitHash: headSha,
  phase: 'phase11a-tomhung-master-production-skill',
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
