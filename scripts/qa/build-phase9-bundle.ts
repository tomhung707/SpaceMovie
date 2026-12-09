import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createReviewBundleZip } from './package-review-bundle.ts';

const root = process.cwd();
const commitHash = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const pythonExe = path.join(root, '.venv-audio/Scripts/python.exe');
const zipPath = path.join(root, 'out/review-bundles/phase9-space-production-review.zip');

const readmeLines = [
  '# Phase 9 — Space Explainer Reusability & Production Review Bundle',
  '',
  '- Commit: ' + commitHash,
  '- Phase: phase9-space-production',
  '- Human approval status: PENDING (User + ChatGPT review)',
  '',
  '## Checkpoint Statuses',
  '- Checkpoint 1 (Pilot V2 Polish): COMPLETE — 8 shots, 49.63s, 540x960 preview rendered (pilot-v2-polished-preview.mp4), 8/8 claims VERIFIED (added NSIDC sea-ice source, clarified chemical-reaction chemosynthesis and elapsed vs 8:20 average travel time, removed scale-context detour).',
  '- Checkpoint 2 (Reusable Visual Architecture Audit): COMPLETE — 12 visual capabilities audited across 4 episodes (27 shots), 10 templates reused, 0 new templates, 0 bounds violations across 1,956 browser frames.',
  '- Checkpoint 3 (3 Test Episodes Prepared): COMPLETE — EP02 (Black Hole), EP03 (Saturn Rings, prepared-only), EP04 (Venus Heat, prepared-only) with NASA/ESA/NOAA/NSIDC ledgers.',
  '- Checkpoint 4 (Video 02 Production Test Preview): COMPLETE — 7 shots, 36.47s, 540x960 preview rendered (video02-preview.mp4) + contact sheet (video02-contact-sheet.webp), -16.01 LUFS / -1.65 dBTP post-AAC, 6/6 claims VERIFIED.',
  '- Checkpoint 5 (Reusability Benchmark & Review Bundle ZIP): COMPLETE — packaged and SHA-256 verified.',
  '',
  '## Known Advisories & Unverified Items',
  '- Video 02 duration is 36.47s (under the 45-60s target window) because the script was kept tight with zero dead air rather than padded.',
  '- Advisory QA warnings (>120 chars per full-shot caption box): 6 shots in Pilot V2 and 3 shots in Video 02; karaoke renders phrase chunks sequentially inside the 9:16 safe box.',
  '- Full HD 1920x1080 / 1080x1920 master renders and YouTube upload are intentionally withheld pending human review.',
  '- Video 03 and Video 04 are prepared-only (not rendered).',
  '- Antigravity Lead token usage is not emitted to workspace logs and is marked unavailable.',
  '',
  '## Contents',
  '- pilot-v2-polished-preview.mp4',
  '- video02-preview.mp4',
  '- video02-contact-sheet.webp',
  '- video02/ (script.md, brief.json, subtitles.srt, claim-ledger.json, source-ledger.json, science-factcheck-report.json, pacing-report.json, qa-report.json, benchmark.json)',
  '- pilot-v2/ (source-ledger.json, claim-ledger.json, science-factcheck-report.json, pacing-report.json, qa-report.json)',
  '- video03/ & video04/ (script.md, asset-plan.json, source-ledger.json, claim-ledger.json)',
  '- PHASE9_REUSABILITY_BENCHMARK.md, reusability-benchmark.json, ROADMAP.md, SPACE_EXPLAINER_BIBLE.md',
  '- README.md & manifest.json (SHA-256 + byte sizes)',
  '',
];

const items = [
  { archiveName: 'pilot-v2-polished-preview.mp4', sourcePath: path.join(root, 'out/cosmic-pilot-short/pilot-v2-polished-preview.mp4') },
  { archiveName: 'video02-preview.mp4', sourcePath: path.join(root, 'out/cosmic-ep02-black-hole/video02-preview.mp4') },
  { archiveName: 'video02-contact-sheet.webp', sourcePath: path.join(root, 'out/cosmic-ep02-black-hole/video02-contact-sheet.webp') },

  { archiveName: 'video02/script.md', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/script.md') },
  { archiveName: 'video02/brief.json', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/brief.json') },
  { archiveName: 'video02/subtitles.srt', sourcePath: path.join(root, 'out/cosmic-ep02-black-hole/subtitles.srt') },
  { archiveName: 'video02/claim-ledger.json', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/claim-ledger.json') },
  { archiveName: 'video02/source-ledger.json', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/source-ledger.json') },
  { archiveName: 'video02/science-factcheck-report.json', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/science-factcheck-report.json') },
  { archiveName: 'video02/pacing-report.json', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/pacing-report.json') },
  { archiveName: 'video02/qa-report.json', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/qa-report.json') },
  { archiveName: 'video02/benchmark.json', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/benchmark.json') },

  { archiveName: 'pilot-v2/source-ledger.json', sourcePath: path.join(root, 'projects/cosmic-pilot-sun-vanish/source-ledger.json') },
  { archiveName: 'pilot-v2/claim-ledger.json', sourcePath: path.join(root, 'projects/cosmic-pilot-sun-vanish/claim-ledger.json') },
  { archiveName: 'pilot-v2/science-factcheck-report.json', sourcePath: path.join(root, 'projects/cosmic-pilot-sun-vanish/science-factcheck-report.json') },
  { archiveName: 'pilot-v2/pacing-report.json', sourcePath: path.join(root, 'projects/cosmic-pilot-sun-vanish/pacing-report.json') },
  { archiveName: 'pilot-v2/qa-report.json', sourcePath: path.join(root, 'projects/cosmic-pilot-sun-vanish/qa-report.json') },

  { archiveName: 'video03/script.md', sourcePath: path.join(root, 'projects/cosmic-ep03-saturn-rings/script.md') },
  { archiveName: 'video03/asset-plan.json', sourcePath: path.join(root, 'projects/cosmic-ep03-saturn-rings/asset-plan.json') },
  { archiveName: 'video03/source-ledger.json', sourcePath: path.join(root, 'projects/cosmic-ep03-saturn-rings/source-ledger.json') },
  { archiveName: 'video03/claim-ledger.json', sourcePath: path.join(root, 'projects/cosmic-ep03-saturn-rings/claim-ledger.json') },

  { archiveName: 'video04/script.md', sourcePath: path.join(root, 'projects/cosmic-ep04-venus-heat/script.md') },
  { archiveName: 'video04/asset-plan.json', sourcePath: path.join(root, 'projects/cosmic-ep04-venus-heat/asset-plan.json') },
  { archiveName: 'video04/source-ledger.json', sourcePath: path.join(root, 'projects/cosmic-ep04-venus-heat/source-ledger.json') },
  { archiveName: 'video04/claim-ledger.json', sourcePath: path.join(root, 'projects/cosmic-ep04-venus-heat/claim-ledger.json') },

  { archiveName: 'PHASE9_REUSABILITY_BENCHMARK.md', sourcePath: path.join(root, 'docs/PHASE9_REUSABILITY_BENCHMARK.md') },
  { archiveName: 'reusability-benchmark.json', sourcePath: path.join(root, 'projects/cosmic-ep02-black-hole/reusability-benchmark.json') },
  { archiveName: 'ROADMAP.md', sourcePath: path.join(root, 'docs/ROADMAP.md') },
  { archiveName: 'SPACE_EXPLAINER_BIBLE.md', sourcePath: path.join(root, 'docs/SPACE_EXPLAINER_BIBLE.md') },
];

const result = createReviewBundleZip({
  zipPath,
  commitHash,
  phase: 'phase9-space-production',
  readmeMarkdown: readmeLines.join('\n'),
  items,
  pythonExe: fs.existsSync(pythonExe) ? pythonExe : 'python',
});

console.log(JSON.stringify(result, null, 2));
