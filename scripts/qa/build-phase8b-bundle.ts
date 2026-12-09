import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createReviewBundleZip } from './package-review-bundle.ts';

function main() {
  const root = process.cwd();
  const commitHash = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const shortSha = commitHash.slice(0, 7);

  const benchPath = path.join(root, 'projects/cosmic-pilot-sun-vanish/benchmark.json');
  const qaPath = path.join(root, 'projects/cosmic-pilot-sun-vanish/qa-report.json');
  const pacingPath = path.join(root, 'projects/cosmic-pilot-sun-vanish/pacing-report.json');
  const bench = JSON.parse(fs.readFileSync(benchPath, 'utf8'));
  const qa = JSON.parse(fs.readFileSync(qaPath, 'utf8'));
  const pacing = JSON.parse(fs.readFileSync(pacingPath, 'utf8'));

  const readmeMarkdown = `# Phase 8B Review Bundle — Cosmic Explainer Pilot V2 (\`cosmic-pilot-sun-vanish\`)

- **Main Commit:** \`${commitHash}\` (\`${shortSha}\`)
- **Preview Asset:** \`preview-v2.mp4\` (\`540x960\`, \`${bench.totalDurationSec}s\`, \`${bench.totalFrames}\` frames @ \`${bench.fps}\` fps, full VieNeu-TTS audio + BGM + ambience + SFX)
- **Baseline Asset:** \`preview-v1.mp4\` (\`540x960\`, \`47.9s\`, \`1437\` frames)
- **Full HD Master (\`1080x1920\`):** Intentionally **NOT rendered yet** (waiting for User + ChatGPT preview V2 review & approval).

## Checkpoint Status

1. **Checkpoint 1 — Science Research & Script Polish:** **COMPLETE**
   - Verified 7 canonical NASA / LIGO / NOAA URLs via HTTP 200 in \`source-ledger.json\`.
   - Mapped 9 grounded claims (\`CL-01\`..\`CL-09\`) across all 9 V2 shots in \`claim-ledger.json\` (\`100%\` claim coverage, \`0\` unsourced quantitative claims).
   - Removed unverified V1 numbers (\`-73°C\`, \`<0°C\`, million-year survival assertions); explicitly labeled Sun disappearance as a thought experiment, tangent departure as a simplified two-body model, and Moon darkness as loss of reflected sunlight.
2. **Checkpoint 2 — Codex Visual (\`worker/visual\` @ \`0191a9b\`):** **COMPLETE & MERGED**
   - Removed embedded 16:9 box frame in 9:16 portrait mode.
   - Added 5 distinct native vertical layouts (\`full-bleed-hero\`, \`vertical-flow\`, \`split-comparison\`, \`immersive-diagram\`, \`cinematic-data\`), dedicated \`reflected-sunlight\` (Moon physically shown) & \`hydrothermal-ecosystem\` (seafloor chimney, mineral plume, chemosynthetic bacteria & tubeworms) templates, and \`"Minh họa không theo tỉ lệ"\` disclaimers inside YouTube Shorts UI safe bounds.
3. **Checkpoint 3 — Codex Audio (\`worker/audio\` @ \`895e12e\`):** **COMPLETE & MERGED**
   - Tuned \`narrator-vi-explainer\` (\`Thiện Minh\`) to natural \`1.0x\` pace with balanced pauses; expanded \`COSMIC_PRONUNCIATION_MAP\` (\`NASA\`, \`NOAA\`, \`LIGO\`, \`AU\`, \`ISS\`, \`km\`, \`km/s\`).
   - Mixed V2 master audio via offline VieNeu-TTS + forced alignment (\`-16.03 LUFS\`, \`-1.64 dBTP\` post-AAC, loop seams \`pass\`, zero clipping).
4. **Checkpoint 4 — Integration & Dedicated Space Explainer QA:** **COMPLETE**
   - Automated checks + \`runSpaceExplainerQa\` completed: \`claimCoveragePct=${qa.claimCoveragePct}%\`, \`deadAirShotIds=${JSON.stringify(pacing.deadAirShotIds)}\`, avg beat \`${pacing.avgBeatSec}s\`.
5. **Checkpoint 5 — Preview Render & Review Bundle:** **COMPLETE**
   - Inspected \`pilot-contact-sheet.webp\`, \`comparison-contact-sheet.webp\`, and individual V2 keyframes visually.

## Open Warnings, Trade-offs & Unverified Items

- **QA Status (\`${qa.overallStatus}\`):** \`caption-safe-zone\` emits advisory warnings because full-shot spoken Vietnamese sentences exceed 120 chars total per 5–6s shot (\`123–142\` chars), even though on-screen karaoke captions split cleanly into 1–2 line 4–6 word pages via \`@remotion/captions\` inside Shorts bounds (\`left: 72, right: 156, bottom: 295\`).
- **Render Speed Trade-off:** V2 \`540x960\` preview render took \`${bench.v2Preview540x960RenderSec}s\` (vs V1's warm \`29.16s\` re-render), reflecting richer full-bleed vector gradients/diagrams and cold Remotion render pass.
- **Not Yet Human-Verified:**
  1. Human subjective listening check of \`preview-v2.mp4\` Vietnamese prosody and music/SFX mix balance.
  2. Live device/mobile YouTube Shorts player overlay check.
  3. \`humanApproval.status\` remains \`"${qa.humanApproval.status}"\`. Full HD \`1080x1920\` render waits for user approval.
`;

  const result = createReviewBundleZip({
    zipPath: 'out/review-bundles/phase8b-cosmic-pilot-review.zip',
    commitHash,
    phase: 'phase8b-cosmic-pilot-v2',
    readmeMarkdown,
    items: [
      { archiveName: 'preview-v2.mp4', sourcePath: 'out/cosmic-pilot-short/preview-v2.mp4' },
      { archiveName: 'preview-v1.mp4', sourcePath: 'out/cosmic-pilot-short/preview-v1.mp4' },
      { archiveName: 'comparison-contact-sheet.webp', sourcePath: 'out/cosmic-pilot-short/comparison-contact-sheet.webp' },
      { archiveName: 'pilot-contact-sheet.webp', sourcePath: 'out/cosmic-pilot-short/pilot-contact-sheet.webp' },
      { archiveName: 'brief.json', sourcePath: 'projects/cosmic-pilot-sun-vanish/brief.json' },
      { archiveName: 'subtitles.srt', sourcePath: 'out/cosmic-pilot-short/subtitles.srt' },
      { archiveName: 'script.md', sourcePath: 'projects/cosmic-pilot-sun-vanish/script.md' },
      { archiveName: 'source-ledger.json', sourcePath: 'projects/cosmic-pilot-sun-vanish/source-ledger.json' },
      { archiveName: 'claim-ledger.json', sourcePath: 'projects/cosmic-pilot-sun-vanish/claim-ledger.json' },
      { archiveName: 'science-factcheck-report.json', sourcePath: 'projects/cosmic-pilot-sun-vanish/science-factcheck-report.json' },
      { archiveName: 'qa-report.json', sourcePath: 'projects/cosmic-pilot-sun-vanish/qa-report.json' },
      { archiveName: 'pacing-report.json', sourcePath: 'projects/cosmic-pilot-sun-vanish/pacing-report.json' },
      { archiveName: 'benchmark.json', sourcePath: 'projects/cosmic-pilot-sun-vanish/benchmark.json' },
      { archiveName: 'SPACE_EXPLAINER_BIBLE.md', sourcePath: 'docs/SPACE_EXPLAINER_BIBLE.md' },
      { archiveName: 'style-dna.json', sourcePath: 'docs/references/cosmic-explainer/style-dna.json' },
      { archiveName: 'motion-patterns.json', sourcePath: 'docs/references/cosmic-explainer/motion-patterns.json' },
      { archiveName: 'pacing-profile.json', sourcePath: 'docs/references/cosmic-explainer/pacing-profile.json' },
    ],
  });

  console.log(
    JSON.stringify(
      {
        zipPath: result.zipPath,
        zipBytes: result.zipBytes,
        manifestPath: result.manifestPath,
        commitHash,
        archivedFiles: result.entries.length + 1,
      },
      null,
      2,
    ),
  );
}

main();
