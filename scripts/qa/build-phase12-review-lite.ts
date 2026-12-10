import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function arg(prefix: string): string | undefined {
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

const root = process.cwd();
const outLiteZip = path.resolve(root, arg('--out=') ?? 'out/review/phase12-rnd-benchmark-review-lite.zip');
const outFullZip = path.resolve(root, arg('--full-out=') ?? 'out/review/phase12-rnd-benchmark-full-archive.zip');
const liteStage = path.join(root, 'out/.phase12-lite-stage');
const fullStage = path.join(root, 'out/.phase12-full-stage');

const visRoot = path.resolve(root, '../studio-visual');
const audRoot = path.resolve(root, '../studio-audio');
const lemoRoot = 'D:/studio-references/lemo-opuscar';

for (const d of [liteStage, fullStage]) {
  fs.rmSync(d, { recursive: true, force: true });
  fs.mkdirSync(d, { recursive: true });
}
fs.mkdirSync(path.dirname(outLiteZip), { recursive: true });

function copyFileToStage(baseStage: string, absSrc: string, dstRel: string) {
  if (!fs.existsSync(absSrc)) {
    throw new Error(`Missing required file: ${absSrc}`);
  }
  const dst = path.join(baseStage, dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(absSrc, dst);
}

function addToBoth(absSrc: string, dstRel: string) {
  copyFileToStage(liteStage, absSrc, dstRel);
  copyFileToStage(fullStage, absSrc, dstRel);
}

// 1. All Phase 12 Architecture, Research, QA, Benchmark, Harvesting & Roadmap Docs
const phase12Docs = [
  'docs/PHASE12_LEMO_DEEP_RESEARCH.md',
  'docs/PHASE12_REFERENCE_VIDEO_ANALYSIS.md',
  'docs/PHASE12_LICENSE_MATRIX.md',
  'docs/PHASE12_CRITICAL_ARCHITECTURE_AUDIT.md',
  'docs/PHASE12_TOMHUNG_PERFORMANCE_PLAN.md',
  'docs/PHASE12_CREATIVE_QA_REPORT.md',
  'docs/PHASE12_ABC_BENCHMARK.md',
  'docs/PHASE12_ASSET_HARVESTING_PLAN.md',
  'docs/PHASE12_PRODUCTION_ROADMAP.md',
];
for (const rel of phase12Docs) {
  addToBoth(path.resolve(root, rel), `reports/${path.basename(rel)}`);
}

// 2. Quantitative Metrics, Flow, Audio & Technical QA Reports
const reportFiles: Array<[string, string]> = [
  [path.join(root, 'out/phase12/PHASE12_TOKEN_METRICS.json'), 'reports/metrics/PHASE12_TOKEN_METRICS.json'],
  [path.join(root, 'out/phase12/reports/optical-flow-abc.json'), 'reports/metrics/optical-flow-abc.json'],
  [path.join(root, 'out/phase12/reports/camera-trajectories-abc.json'), 'reports/metrics/camera-trajectories-abc.json'],
  [path.join(root, 'out/phase12/reports/registry-reuse-inventory.json'), 'reports/metrics/registry-reuse-inventory.json'],
  [path.join(root, 'out/phase12/reports/technical-qa-A.json'), 'reports/metrics/technical-qa-A.json'],
  [path.join(root, 'out/phase12/reports/technical-qa-B.json'), 'reports/metrics/technical-qa-B.json'],
  [path.join(root, 'out/phase12/reports/technical-qa-C.json'), 'reports/metrics/technical-qa-C.json'],
  [path.join(root, 'out/phase12/reports/technical-qa-ABC.json'), 'reports/metrics/technical-qa-ABC.json'],
  [path.join(root, 'out/phase12/reports/git-diff-summary.txt'), 'reports/metrics/git-diff-summary.txt'],
  [path.join(root, 'out/phase12/A-studio/benchmark-summary.json'), 'reports/metrics/A-benchmark-summary.json'],
  [path.join(root, 'out/phase12/A-studio/unified-qa-report.json'), 'reports/metrics/A-unified-qa-report.json'],
  [path.join(lemoRoot, 'films/phase12-universe-scale/out/readcheck.txt'), 'reports/metrics/B-readcheck.txt'],
  [path.join(audRoot, 'out/phase12/C-hybrid/audio-comparison-report.md'), 'reports/metrics/C-audio-comparison-report.md'],
  [path.join(audRoot, 'out/phase12/C-hybrid/audio-events-c.json'), 'reports/metrics/C-audio-events.json'],
];
for (const [src, dst] of reportFiles) {
  addToBoth(src, dst);
}

// 3. Digests & Shared Benchmark Pack Metadata (zero large audio/VO files)
const digestFiles: Array<[string, string]> = [
  [path.join(root, '.agents/skills/tomhung-production/references/asset-registry-digest.json'), 'digests/asset-registry-digest.json'],
  [path.join(root, '.agents/skills/tomhung-production/references/motion-registry-digest.json'), 'digests/motion-registry-digest.json'],
  [path.join(root, 'out/phase12/shared-benchmark-pack/script.md'), 'digests/shared-benchmark-pack/script.md'],
  [path.join(root, 'out/phase12/shared-benchmark-pack/source-ledger.json'), 'digests/shared-benchmark-pack/source-ledger.json'],
  [path.join(root, 'out/phase12/shared-benchmark-pack/claim-ledger.json'), 'digests/shared-benchmark-pack/claim-ledger.json'],
  [path.join(root, 'out/phase12/shared-benchmark-pack/comprehension-questions.json'), 'digests/shared-benchmark-pack/comprehension-questions.json'],
  [path.join(root, 'projects/cosmic-phase12-a-studio/brief.json'), 'digests/A-studio-brief.json'],
];
for (const [src, dst] of digestFiles) {
  addToBoth(src, dst);
}

// 4. WebP Contact Sheets & Reference Frame Sheet
const sheetFiles: Array<[string, string]> = [
  [path.join(root, 'out/phase12/contact-sheets/A-studio-contact-sheet.webp'), 'contact-sheets/A-studio-contact-sheet.webp'],
  [path.join(root, 'out/phase12/contact-sheets/B-lemo-contact-sheet.webp'), 'contact-sheets/B-lemo-contact-sheet.webp'],
  [path.join(root, 'out/phase12/contact-sheets/C-hybrid-contact-sheet.webp'), 'contact-sheets/C-hybrid-contact-sheet.webp'],
  [path.join(root, 'out/phase12/contact-sheets/ABC-compare-contact-sheet.webp'), 'contact-sheets/ABC-compare-contact-sheet.webp'],
  [path.join(root, 'out/phase12/reference-analysis/flat-space-sheet.webp'), 'contact-sheets/reference-flat-space-sheet.webp'],
];
for (const [src, dst] of sheetFiles) {
  addToBoth(src, dst);
}

// 5. Experimental Version C Source Excerpts (Original MIT-algorithmic TS/TSX only; zero Lemo CC-BY-NC .md)
const expFiles: Array<[string, string]> = [
  [path.join(visRoot, 'src/visual/experiments/phase12-universe-data.ts'), 'experiments/C-visual/phase12-universe-data.ts'],
  [path.join(visRoot, 'src/visual/experiments/Phase12UniverseJourney.tsx'), 'experiments/C-visual/Phase12UniverseJourney.tsx'],
  [path.join(visRoot, 'src/visual/experiments/Phase12RemotionRoot.ts'), 'experiments/C-visual/Phase12RemotionRoot.ts'],
  [path.join(audRoot, 'src/audio/phase12-rhythmic-events.ts'), 'experiments/C-audio/phase12-rhythmic-events.ts'],
  [path.join(audRoot, 'scripts/audio/phase12-rhythmic-mix.ts'), 'experiments/C-audio/phase12-rhythmic-mix.ts'],
];
for (const [src, dst] of expFiles) {
  addToBoth(src, dst);
}

// 6. Extra Full-Archive-Only artifacts (4 preview MP4s + C master audio + large visual audit PNG + B SRT)
const fullOnlyFiles: Array<[string, string]> = [
  [path.join(root, 'out/review/phase12-A-studio-preview.mp4'), 'media/phase12-A-studio-preview.mp4'],
  [path.join(root, 'out/review/phase12-B-lemo-preview.mp4'), 'media/phase12-B-lemo-preview.mp4'],
  [path.join(root, 'out/review/phase12-C-hybrid-preview.mp4'), 'media/phase12-C-hybrid-preview.mp4'],
  [path.join(root, 'out/review/phase12-ABC-scale-compare.mp4'), 'media/phase12-ABC-scale-compare.mp4'],
  [path.join(visRoot, 'out/phase12/C-hybrid/visual-audit-preview.png'), 'contact-sheets/C-visual-audit-preview.png'],
  [path.join(audRoot, 'out/phase12/C-hybrid/master-audio-c.m4a'), 'media/C-master-audio.m4a'],
  [path.join(lemoRoot, 'films/phase12-universe-scale/subtitles_vi.srt'), 'digests/B-subtitles_vi.srt'],
  [path.join(lemoRoot, 'films/phase12-universe-scale/CREDITS'), 'digests/B-CREDITS'],
  [path.join(root, 'out/phase12/shared-benchmark-pack/subtitles.srt'), 'digests/shared-benchmark-pack/subtitles.srt'],
];
for (const [src, dst] of fullOnlyFiles) {
  if (fs.existsSync(src)) {
    copyFileToStage(fullStage, src, dst);
  }
}

// 7. README.md (for Lite & Full)
const readmeContent = `# Phase 12 R&D & A/B/C Benchmark Review Package

- **Status:** \`HUMAN_CREATIVE_REVIEW_PENDING\`
- **Topic:** *"Vũ trụ lớn đến mức nào?"* (9:16 vertical, 540×960 preview, 30 FPS, 1,379 frames / 45.967 s)
- **Runtime Baseline Lock:** \`a198776bfce774d28f64013a86f043199c84408a\`

## 3-Tier Delivery Structure
1. **Tier A — Review ZIP Lite (this archive, < 5 MB):** Strictly excludes \`.mp4\`, \`.wav\`, \`.m4a\`, caches, \`node_modules\`, \`.venv\`, secrets, full repos, and \`CC-BY-NC-4.0\` Lemo \`.md\` files.
2. **Tier B — Separate Preview MP4s (\`D:\\animation-studio\\out\\review\\\`):**
   - \`phase12-A-studio-preview.mp4\` (Studio Baseline M4 clone, Clean Visual compliant)
   - \`phase12-B-lemo-preview.mp4\` (Lemo Native \`scale-zoom-explainer\` SVG + Baseline A VO)
   - \`phase12-C-hybrid-preview.mp4\` (Hybrid Remotion logarithmic camera + TomHưng + \`-14 LUFS\` rhythmic mix)
   - \`phase12-ABC-scale-compare.mp4\` (Side-by-side 3-up comparison, 22s–45.97s)
3. **Tier C — Full Local Archive:** \`out/review/phase12-rnd-benchmark-full-archive.zip\`

## Contents
- \`reports/\`: All Phase 12 research, license audit, architecture audit, TomHưng acting plan, Creative QA, A/B/C Benchmark, Harvesting Plan, and Roadmap docs.
- \`reports/metrics/\`: Token telemetry, dense optical flow across A/B/C, camera trajectories, registry reuse inventory, \`ffprobe\`/\`ebur128\`, and \`git-diff-summary.txt\`.
- \`digests/\`: Compact registry digests, shared benchmark pack ledgers, and Baseline A brief.
- \`contact-sheets/\`: WebP visual contact sheets across A, B, C, ABC compare, and reference film.
- \`experiments/\`: Unmerged experimental TypeScript sources from \`worker/visual\` (\`9002783\`) and \`worker/audio\` (\`01ac0b9\`).
- \`manifest.json\`: Exact SHA-256 & byte-size ledger of every file in the archive.
`;

fs.writeFileSync(path.join(liteStage, 'README.md'), readmeContent, 'utf8');
fs.writeFileSync(path.join(fullStage, 'README.md'), readmeContent, 'utf8');

function finalizeManifestAndZip(stageDir: string, outZip: string, mode: 'lite' | 'full') {
  const files: Array<{ path: string; bytes: number; sha256: string }> = [];
  function walk(rel: string) {
    const full = path.join(stageDir, rel);
    for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${ent.name}` : ent.name;
      if (ent.isDirectory()) {
        walk(childRel);
      } else if (childRel !== 'manifest.json') {
        const normalized = childRel.replace(/\\/g, '/');
        if (mode === 'lite') {
          if (/\.(mp4|wav|m4a|mov|mkv|ogg|mp3)$/i.test(normalized)) {
            throw new Error(`Lite ZIP must not include media file: ${normalized}`);
          }
          if (/lemo-opuscar/i.test(normalized) && /\.md$/i.test(normalized)) {
            throw new Error(`Lite ZIP must not include Lemo markdown prose: ${normalized}`);
          }
        }
        const buf = fs.readFileSync(path.join(stageDir, childRel));
        files.push({
          path: normalized,
          bytes: buf.length,
          sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        });
      }
    }
  }
  walk('');
  files.sort((a, b) => a.path.localeCompare(b.path));
  fs.writeFileSync(
    path.join(stageDir, 'manifest.json'),
    `${JSON.stringify({ schemaVersion: '1.0', mode, generatedAt: new Date().toISOString(), fileCount: files.length, files }, null, 2)}\n`,
    'utf8',
  );

  const py = fs.existsSync(path.join(root, '.venv-audio/Scripts/python.exe'))
    ? path.join(root, '.venv-audio/Scripts/python.exe')
    : 'python';
  const zipScript = [
    'import pathlib, zipfile, sys',
    'stage = pathlib.Path(sys.argv[1])',
    'out_zip = pathlib.Path(sys.argv[2])',
    'with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:',
    '  for p in sorted(stage.rglob("*")):',
    '    if p.is_file(): zf.write(p, p.relative_to(stage).as_posix())',
  ].join('\n');

  execFileSync(py, ['-c', zipScript, stageDir, outZip], { stdio: 'inherit' });
  fs.rmSync(stageDir, { recursive: true, force: true });

  const zipBytes = fs.statSync(outZip).size;
  if (mode === 'lite' && zipBytes >= 5 * 1024 * 1024) {
    throw new Error(`Review ZIP Lite exceeds 5 MB limit: ${zipBytes} bytes`);
  }
  console.log(`Built ${mode} ZIP: ${outZip} (${(zipBytes / (1024 * 1024)).toFixed(2)} MB / ${zipBytes} bytes, ${files.length + 1} files)`);
}

finalizeManifestAndZip(liteStage, outLiteZip, 'lite');
finalizeManifestAndZip(fullStage, outFullZip, 'full');
