import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function arg(prefix: string): string | undefined {
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

const root = process.cwd();
const outZip = path.resolve(root, arg('--out=') ?? 'out/review/phase11c-review-lite.zip');
const standaloneSlug = arg('--standalone-slug=') ?? 'cosmic-sao-moc-bao-ve-trai-dat-nhu-the-nao';
const stageDir = path.join(root, 'out/.phase11c-lite-stage');

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });
fs.mkdirSync(path.dirname(outZip), { recursive: true });

function copyIntoStage(srcRel: string, dstRel: string) {
  const src = path.resolve(root, srcRel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required lite review file: ${srcRel}`);
  }
  const dst = path.join(stageDir, dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyFilteredDir(srcRel: string, dstRel: string, exts: string[]) {
  const src = path.resolve(root, srcRel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required lite review directory: ${srcRel}`);
  }
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const childSrc = path.join(srcRel, ent.name);
    const childDst = path.join(dstRel, ent.name);
    if (ent.isDirectory()) {
      copyFilteredDir(childSrc, childDst, exts);
    } else if (exts.some((ext) => ent.name.toLowerCase().endsWith(ext))) {
      copyIntoStage(childSrc, childDst);
    }
  }
}

// 1. Final Summary & Root Cause Audit
copyIntoStage('out/phase11c-reports/PHASE11C_FINAL_SUMMARY.md', 'reports/PHASE11C_FINAL_SUMMARY.md');
copyIntoStage('docs/PHASE11C_ROOT_CAUSE_AUDIT.md', 'reports/PHASE11C_ROOT_CAUSE_AUDIT.md');

// 2. Motion Analysis
copyIntoStage('out/phase11c-reports/optical-flow-static-dwell-report.json', 'reports/optical-flow-static-dwell-report.json');
copyIntoStage('out/phase11c-reports/negative-positive-qa-report.json', 'reports/negative-positive-qa-report.json');
copyFilteredDir('out/phase11c-reports/motion-qa', 'reports/motion-qa', ['.json']);

// 3. Camera Analysis
copyIntoStage('docs/CAMERA_PRESET_CATALOG.md', 'reports/CAMERA_PRESET_CATALOG.md');
copyFilteredDir('out/phase11c-reports/camera-trajectories', 'reports/camera-trajectories', ['.json', '.svg']);

// 4. Creative QA Reports
copyIntoStage('out/phase11c-benchmarks/M3/unified-qa-report.json', 'reports/creative-qa/M3-unified-qa-report.json');
copyIntoStage('out/phase11c-benchmarks/M4/unified-qa-report.json', 'reports/creative-qa/M4-unified-qa-report.json');
copyIntoStage('out/phase11c-benchmarks/M5/unified-qa-report.json', 'reports/creative-qa/M5-unified-qa-report.json');
copyIntoStage(`out/${standaloneSlug}/unified-qa-report.json`, 'reports/creative-qa/standalone-jupiter-unified-qa-report.json');

// 5. Token Usage, Regression, Runtime Diff & Clean Visual Fix Proof
copyIntoStage('out/phase11c-reports/token-usage-report.json', 'reports/token-usage-report.json');
copyIntoStage('out/phase11c-reports/regression-report.json', 'reports/regression-report.json');
copyIntoStage('out/phase11c-reports/runtime-lock-diff.txt', 'reports/runtime-lock-diff.txt');
copyIntoStage('out/phase11c-reports/clean-visual-fix-verification.json', 'reports/clean-visual-fix-verification.json');

// 6. Registry Digests
copyIntoStage('.agents/skills/tomhung-production/references/asset-registry-digest.json', 'digests/asset-registry-digest.json');
copyIntoStage('.agents/skills/tomhung-production/references/motion-registry-digest.json', 'digests/motion-registry-digest.json');

// 7. Compressed WebP Contact Sheets
for (const id of ['M1', 'M2', 'M3', 'M4', 'M5']) {
  copyIntoStage(`out/phase11c-benchmarks/${id}/contact-sheet.webp`, `contact-sheets/${id}-contact-sheet.webp`);
}
copyIntoStage(`out/${standaloneSlug}/contact-sheet.webp`, 'contact-sheets/M6-standalone-contact-sheet.webp');
for (const ab of ['E1-vs-M3', 'E2-vs-M4', 'E3-vs-M5']) {
  copyIntoStage(`out/phase11c-ab/${ab}-contact-sheet.webp`, `contact-sheets/${ab}-contact-sheet.webp`);
}
copyIntoStage('out/phase11c-clean-visual-canary/contact-sheet.webp', 'contact-sheets/clean-visual-canary-contact-sheet.webp');

// 8. README
fs.writeFileSync(
  path.join(stageDir, 'README.md'),
  `# Phase 11C Review ZIP Lite (\`cosmic-motion-1.3.0\` + Clean Visual Policy Hotfix)

**Status:** \`CONDITIONAL_ENGINEERING_APPROVAL\` (awaiting user go-ahead before Phase 12; no 1080p master, no upload)

## Lightweight Review Policy
This Lite ZIP strictly excludes MP4/WAV media, repo source trees, caches, and dependencies (< 5 MB target) for easy upload/inspection.
Preview MP4s are delivered as separate H.264/AAC files alongside this archive in \`out/review/\`:
- \`E1-vs-M3-review.mp4\`
- \`E2-vs-M4-review.mp4\`
- \`E3-vs-M5-review.mp4\`
- \`standalone-jupiter-review.mp4\`

Full archive (\`phase11c-tomhung-cinematic-motion-review.zip\`) remains stored locally in \`out/review/\`.

## Contents
- \`reports/\`: Final summary, root cause audit, optical flow + static dwell metrics, 15+5 negative/positive QA, camera trajectories & catalog, Creative QA reports (M3–M5 + standalone), token usage, regression results, runtime diff, and Clean Visual canary verification (` +
    '`showScaleDisclaimerWhenRequired: false`' +
    `).
- \`digests/\`: Compact asset and motion registry digests.
- \`contact-sheets/\`: WebP visual contact sheets across M1–M6, A/B comparisons, and Clean Visual canary.
- \`manifest.json\`: SHA-256 & byte-size inventory of every member.
`,
  'utf8',
);

const files: Array<{ path: string; bytes: number; sha256: string }> = [];
function walkStage(rel: string) {
  const full = path.join(stageDir, rel);
  for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
    const childRel = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      walkStage(childRel);
    } else if (childRel !== 'manifest.json') {
      const normalized = childRel.replace(/\\/g, '/');
      if (/\.(mp4|wav|mov|mkv)$/i.test(normalized)) {
        throw new Error(`Lite ZIP must not include media file: ${normalized}`);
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
walkStage('');
files.sort((a, b) => a.path.localeCompare(b.path));
fs.writeFileSync(
  path.join(stageDir, 'manifest.json'),
  `${JSON.stringify({ schemaVersion: '1.0', mode: 'lite', generatedAt: new Date().toISOString(), fileCount: files.length, files }, null, 2)}\n`,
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
if (zipBytes >= 5 * 1024 * 1024) {
  throw new Error(`Review ZIP Lite exceeds 5 MB limit: ${zipBytes} bytes`);
}
console.log(`Built Review ZIP Lite: ${outZip} (${(zipBytes / (1024 * 1024)).toFixed(2)} MB / ${zipBytes} bytes, ${files.length + 1} files)`);
