import { execFileSync } from 'node:child_process';
import { createReviewBundleZip, type ReviewBundleItem } from './package-review-bundle.ts';

function gitHead(): string {
  return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
}

const commitHash = gitHead();

const items: ReviewBundleItem[] = [
  { archiveName: 'motion-canary.mp4', sourcePath: 'out/cosmic-motion-canary/motion-canary.mp4' },
  { archiveName: 'motion-benchmark-preview.mp4', sourcePath: 'out/cosmic-motion-earth-marble/motion-benchmark-preview.mp4' },
  { archiveName: 'pilot-old-15s.mp4', sourcePath: 'out/phase10b-review-assets/pilot-old-15s.mp4' },
  { archiveName: 'pilot-new-15s.mp4', sourcePath: 'out/phase10b-review-assets/pilot-new-15s.mp4' },
  { archiveName: 'ab-side-by-side.mp4', sourcePath: 'out/phase10b-review-assets/ab-side-by-side.mp4' },

  { archiveName: 'contact-sheets/canary-contact-sheet.webp', sourcePath: 'out/cosmic-motion-canary/canary-contact-sheet.webp' },
  { archiveName: 'contact-sheets/benchmark-contact-sheet.webp', sourcePath: 'out/cosmic-motion-earth-marble/benchmark-contact-sheet.webp' },
  { archiveName: 'contact-sheets/benchmark-shots-contact-sheet.webp', sourcePath: 'out/cosmic-motion-earth-marble/contact-sheet.webp' },
  { archiveName: 'contact-sheets/pilot-old-contact-sheet.webp', sourcePath: 'out/phase10b-review-assets/pilot-old-contact-sheet.webp' },
  { archiveName: 'contact-sheets/pilot-new-contact-sheet.webp', sourcePath: 'out/phase10b-review-assets/pilot-new-contact-sheet.webp' },

  { archiveName: 'original-asset-character-sheet.webp', sourcePath: 'out/phase10b-review-assets/original-asset-character-sheet.webp' },

  { archiveName: 'timelines/canary-timeline.json', sourcePath: 'projects/cosmic-motion-canary/timeline.json' },
  { archiveName: 'timelines/benchmark-timeline.json', sourcePath: 'projects/cosmic-motion-earth-marble/timeline.json' },
  { archiveName: 'timelines/pilot-new-15s-timeline.json', sourcePath: 'projects/cosmic-pilot-sun-vanish-motion-ab/timeline.json' },
  { archiveName: 'subtitles/benchmark-subtitles.srt', sourcePath: 'out/cosmic-motion-earth-marble/subtitles.srt' },
  { archiveName: 'subtitles/pilot-new-subtitles.srt', sourcePath: 'out/cosmic-pilot-motion-ab/subtitles.srt' },

  { archiveName: 'REFERENCE_MAPPING.md', sourcePath: 'docs/references/cosmic-motion/REFERENCE_MAPPING.md' },
  { archiveName: 'MOTION_GRAPHICS_BIBLE.md', sourcePath: 'docs/MOTION_GRAPHICS_BIBLE.md' },
  { archiveName: 'art-direction-report.md', sourcePath: 'out/phase10b-review-assets/art-direction-report.md' },
  { archiveName: 'LICENSE_PROVENANCE.md', sourcePath: 'docs/references/cosmic-motion/LICENSE_PROVENANCE.md' },

  { archiveName: 'motion-qa-report.json', sourcePath: 'out/phase10b-review-assets/motion-qa-report.json' },
  { archiveName: 'source-ledger.json', sourcePath: 'projects/cosmic-motion-earth-marble/source-ledger.json' },
  { archiveName: 'claim-ledger.json', sourcePath: 'projects/cosmic-motion-earth-marble/claim-ledger.json' },
  { archiveName: 'science-factcheck-report.json', sourcePath: 'projects/cosmic-motion-earth-marble/science-factcheck-report.json' },
  { archiveName: 'pilot-source-ledger.json', sourcePath: 'projects/cosmic-pilot-sun-vanish-motion-ab/source-ledger.json' },
  { archiveName: 'pilot-claim-ledger.json', sourcePath: 'projects/cosmic-pilot-sun-vanish-motion-ab/claim-ledger.json' },

  { archiveName: 'performance-cache-report.json', sourcePath: 'out/phase10b-review-assets/performance-cache-report.json' },
  { archiveName: 'token-usage-report.json', sourcePath: 'out/phase10b-review-assets/token-usage-report.json' },
  { archiveName: 'git-commit-summary.txt', sourcePath: 'out/phase10b-review-assets/git-commit-summary.txt' },
];

const readmeLines = [
  '# Phase 10B — Professional Motion Graphics Engine Review Bundle',
  '',
  '- **Repository Commit (main):** ' + commitHash,
  '- **StylePack ID:** cosmic-motion-v1 (renderer: svg-motion, dimension: 2.5d)',
  '- **Human Approval Status:** pending (awaiting user and ChatGPT visual review)',
  '',
  '## Checkpoints Included',
  '1. **Checkpoint A (`motion-canary.mp4`):** 6.00s (180 frames, 540x960, 30fps) testing multi-layer parallax, target-following camera retargeting, persistent objects, kinetic typography, metric counter, and continuous iris-portal transition.',
  '2. **Checkpoint B (`motion-benchmark-preview.mp4`):** 17.23s (517 frames, 720x1280, 30fps) on NASA-verified topic "Nếu Trái Đất nhỏ bằng một viên bi, Mặt Trời sẽ lớn đến mức nào?", synthesized via VieNeu-TTS V3 Turbo local, forced alignment, semantic SFX, and zero runtime edits.',
  '3. **Checkpoint C (`pilot-old-15s.mp4`, `pilot-new-15s.mp4`, `ab-side-by-side.mp4`):** Fair 12.03s (361 frames, 720x1280) opening A/B comparison of cosmic-pilot-sun-vanish using identical VO stems, alignment captions, and science claims.',
  '4. **Original Asset & Character Sheet (`original-asset-character-sheet.webp`):** Showcases original Earth, Sun, Saturn, Venus, Mercury, Black Hole, Marble, and all 6 guide-probe-v1 poses.',
  '5. **Checkpoint D Reports:** Static + Chrome measured readability/determinism QA, hardware/render timings, cache & approval invalidation test verification, and Codex runner token telemetry.',
  '',
  '## Stop Gate & Deliberately Unverified / Deferred Items',
  '- Full HD 1080x1920 masters for EP02-04 and batch series migration were NOT rendered per Phase 10B Stop Gate.',
  '- Zero CC-BY-NC-4.0 docs/prompts, third-party mascots (Orbi/Clawd), CODEX_HOME credentials, node_modules, or caches are included.',
];

const result = createReviewBundleZip({
  zipPath: 'out/review-bundles/phase10b-motion-graphics-review.zip',
  commitHash,
  phase: 'phase10b-motion-graphics-engine',
  readmeMarkdown: readmeLines.join('\n') + '\n',
  items,
});

console.log(JSON.stringify(result, null, 2));
