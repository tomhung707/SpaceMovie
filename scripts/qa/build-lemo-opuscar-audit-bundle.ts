import { execFileSync } from 'node:child_process';
import { createReviewBundleZip, type ReviewBundleItem } from './package-review-bundle.ts';

function gitHead(): string {
  return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
}

const commitHash = gitHead();
const auditedRepoCommit = '439b98af08b04400f8fd8a8dd19cd773c0c96532';

const items: ReviewBundleItem[] = [
  { archiveName: 'TECHNICAL_AUDIT_REPORT.md', sourcePath: 'out/lemo-opuscar-audit/TECHNICAL_AUDIT_REPORT.md' },
  { archiveName: 'LICENSE_MATRIX.md', sourcePath: 'out/lemo-opuscar-audit/LICENSE_MATRIX.md' },
  { archiveName: 'license-matrix.json', sourcePath: 'out/lemo-opuscar-audit/license-matrix.json' },
  { archiveName: 'PHASE10B_COMPARISON.md', sourcePath: 'out/lemo-opuscar-audit/PHASE10B_COMPARISON.md' },
  { archiveName: 'repo-inventory.json', sourcePath: 'out/lemo-opuscar-audit/repo-inventory.json' },
  { archiveName: 'demo-verification.json', sourcePath: 'out/lemo-opuscar-audit/demo-verification.json' },
  { archiveName: 'demo/events-0-10.json', sourcePath: 'out/lemo-opuscar-audit/demo/events-0-10.json' },
  { archiveName: 'demo/readcheck.txt', sourcePath: 'out/lemo-opuscar-audit/demo/readcheck.txt' },
  { archiveName: 'demo/demo-0-5s.mp4', sourcePath: 'out/lemo-opuscar-audit/demo/demo-0-5s.mp4' },
  { archiveName: 'demo/stills/t_0.5.jpg', sourcePath: 'out/lemo-opuscar-audit/demo/stills/t_0.5.jpg' },
  { archiveName: 'demo/stills/t_3.8.jpg', sourcePath: 'out/lemo-opuscar-audit/demo/stills/t_3.8.jpg' },
  { archiveName: 'demo/stills/t_8.9.jpg', sourcePath: 'out/lemo-opuscar-audit/demo/stills/t_8.9.jpg' },
  { archiveName: 'demo/stills/t_14.0.jpg', sourcePath: 'out/lemo-opuscar-audit/demo/stills/t_14.0.jpg' },
  { archiveName: 'demo/stills/t_37.5.jpg', sourcePath: 'out/lemo-opuscar-audit/demo/stills/t_37.5.jpg' },
  { archiveName: 'demo/stills/t_49.5.jpg', sourcePath: 'out/lemo-opuscar-audit/demo/stills/t_49.5.jpg' },
];

const readmeLines = [
  '# Lemo-Opuscar Technical Review Bundle (Pre-Phase 10B)',
  '',
  '- **Animation Studio Commit:** ' + commitHash,
  '- **Audited Reference Repository:** https://github.com/lemomo-ai/lemo-opuscar.git',
  '- **Audited Reference Commit:** ' + auditedRepoCommit,
  '- **Local Isolated Clone:** D:\\studio-references\\lemo-opuscar',
  '',
  '## Bundle Contents',
  '- TECHNICAL_AUDIT_REPORT.md: Findings 1-8 covering structure, deps, MIT vs CC-BY-NC split, motion primitives, and Phase 10B strategy.',
  '- LICENSE_MATRIX.md / license-matrix.json: File-pattern SPDX commercial usability classification.',
  '- PHASE10B_COMPARISON.md: Animation Studio vs lemo-opuscar MIT primitives to prevent rebuilding existing capabilities.',
  '- repo-inventory.json: Directory stats, dependencies, and styles/flat-space-explainer inventory.',
  '- demo-verification.json & demo/*: Isolated local Chromium execution evidence (events, 960x540 stills, readcheck output, 5s video-only H.264 clip).',
  '',
  '## IP & Licensing Notice',
  '- **WARNING — REFERENCE EVIDENCE ONLY:** Rendered demo artifacts under demo/ (including demo-0-5s.mp4 and stills/t_*.jpg showing the Orbi probe) are strictly isolated local verification evidence of the MIT demo runner.',
  '- Do **NOT** register Orbi mascot graphics, third-party marks, or CC-BY-NC-4.0 markdown guides/prompts into D:\\animation-studio\\assets or commercial deliverables.',
  '- Zero CC-BY-NC-4.0 files or prompts from lemo-opuscar are included in this bundle.',
  '',
  '## Unverified / Out-of-Scope Items',
  '- Audio mix (demo/mix.py) and full 52s A/V render were not run because Kokoro TTS WAVs and CC0 Versilian/FreePats samples are gitignored downloads omitted from this audit.',
  '- readcheck.mjs exited 1 on the reference demo (48 labels OK, 7 brief labels flagged BAD).',
  '- The other 98 styles under styles/* were not executed.',
];

const result = createReviewBundleZip({
  zipPath: 'out/review-bundles/lemo-opuscar-technical-review.zip',
  commitHash,
  phase: 'pre-phase-10b-lemo-opuscar-audit',
  readmeMarkdown: readmeLines.join('\n') + '\n',
  items,
});

console.log(JSON.stringify(result, null, 2));
