import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function arg(prefix: string): string | undefined {
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

const root = process.cwd();
const outZip = path.resolve(root, arg('--out=') ?? 'out/review/phase11c-tomhung-cinematic-motion-review.zip');
const standaloneSlug = arg('--standalone-slug=');
const stageDir = path.join(root, 'out/.phase11c-zip-stage');

fs.rmSync(stageDir, { recursive: true, force: true });
fs.mkdirSync(stageDir, { recursive: true });
fs.mkdirSync(path.dirname(outZip), { recursive: true });

function copyIntoStage(srcRel: string, dstRel: string) {
  const src = path.resolve(root, srcRel);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required review bundle file: ${srcRel}`);
  }
  const dst = path.join(stageDir, dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function copyDirTree(srcRel: string, dstRel: string) {
  const src = path.resolve(root, srcRel);
  if (!fs.existsSync(src)) return;
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const childSrc = path.join(srcRel, ent.name);
    const childDst = path.join(dstRel, ent.name);
    if (ent.isDirectory()) copyDirTree(childSrc, childDst);
    else copyIntoStage(childSrc, childDst);
  }
}

// Required docs & skills
copyIntoStage('docs/PHASE11C_ROOT_CAUSE_AUDIT.md', 'docs/PHASE11C_ROOT_CAUSE_AUDIT.md');
copyIntoStage('docs/PHASE11C_REFERENCE_MOTION_BREAKDOWN.md', 'docs/PHASE11C_REFERENCE_MOTION_BREAKDOWN.md');
copyIntoStage('docs/ANIMATION_LIBRARY.md', 'docs/ANIMATION_LIBRARY.md');
copyIntoStage('docs/CAMERA_PRESET_CATALOG.md', 'docs/CAMERA_PRESET_CATALOG.md');
copyIntoStage('skills/motion-director/SKILL.md', 'skills/motion-director/SKILL.md');
copyDirTree('.agents/skills/tomhung-production', 'skills/tomhung-production');

// Benchmark & showcase MP4s + contact sheets
copyIntoStage('out/phase11c-benchmarks/M1/M1-motion-camera-canary.mp4', 'videos/M1-motion-camera-canary.mp4');
copyIntoStage('out/phase11c-benchmarks/M2/M2-object-motion-reel.mp4', 'videos/M2-object-motion-reel.mp4');
copyIntoStage('out/phase11c-benchmarks/M3/M3-black-hole-cinematic.mp4', 'videos/M3-black-hole-cinematic.mp4');
copyIntoStage('out/phase11c-benchmarks/M4/M4-universe-scale-cinematic.mp4', 'videos/M4-universe-scale-cinematic.mp4');
copyIntoStage('out/phase11c-benchmarks/M5/M5-earth-rotation-cinematic.mp4', 'videos/M5-earth-rotation-cinematic.mp4');

for (const id of ['M1', 'M2', 'M3', 'M4', 'M5']) {
  copyIntoStage(`out/phase11c-benchmarks/${id}/contact-sheet.webp`, `contact-sheets/${id}-contact-sheet.webp`);
}

// Side-by-side A/B comparisons
for (const ab of ['E1-vs-M3', 'E2-vs-M4', 'E3-vs-M5']) {
  copyIntoStage(`out/phase11c-ab/${ab}.mp4`, `ab/${ab}.mp4`);
  copyIntoStage(`out/phase11c-ab/${ab}-contact-sheet.webp`, `ab/${ab}-contact-sheet.webp`);
}

// Fresh standalone benchmark
if (standaloneSlug) {
  copyIntoStage(`out/${standaloneSlug}/preview.mp4`, `videos/M6-standalone-${standaloneSlug}.mp4`);
  copyIntoStage(`out/${standaloneSlug}/contact-sheet.webp`, `contact-sheets/M6-standalone-contact-sheet.webp`);
  for (const f of ['brief.json', 'script.md', 'source-ledger.json', 'claim-ledger.json', 'comprehension-questions.json']) {
    if (fs.existsSync(path.join(root, 'projects', standaloneSlug, f))) {
      copyIntoStage(`projects/${standaloneSlug}/${f}`, `standalone-project/${f}`);
    }
  }
  copyDirTree(`projects/${standaloneSlug}/publish-package`, 'standalone-project/publish-package');
}

// All Phase 11C reports
copyDirTree('out/phase11c-reports', 'reports');

// Bundle README
fs.writeFileSync(
  path.join(stageDir, 'README.md'),
  `# Phase 11C Review Bundle — TomHưng Cinematic Motion Engine (\`cosmic-motion-1.3.0\`)

**Status:** \`HUMAN_REVIEW_PENDING\`

## Contents
- \`docs/\` & \`skills/\`: Root-cause audit, \`flat-space-explainer\` MIT reference breakdown, 29-preset Animation Library docs & digest, 16-preset Camera Catalog, \`motion-director\` & updated \`tomhung-production\` Master Production Skill.
- \`videos/\`: \`M1-motion-camera-canary.mp4\`, \`M2-object-motion-reel.mp4\`, upgraded \`M3\`/\`M4\`/\`M5\`, and fresh topic-only standalone benchmark video (\`M6-standalone-*.mp4\`).
- \`ab/\`: Side-by-side comparison videos & contact sheets (\`E1-vs-M3\`, \`E2-vs-M4\`, \`E3-vs-M5\`).
- \`contact-sheets/\`: Keyframe strips for visual inspection.
- \`reports/\`: Optical flow & static dwell metrics, Rendered Motion Quality QA reports, SVG+JSON camera trajectories, 15-negative + 5-positive QA suite results, token usage, performance/reuse, runtime lock diff, license provenance, git summary, and known limitations.
- \`manifest.json\`: Full SHA-256 checksum & size inventory of every file in this archive.
`,
  'utf8',
);

// Compute manifest.json over every file inside stageDir
const files: Array<{ path: string; bytes: number; sha256: string }> = [];
function walkStage(rel: string) {
  const full = path.join(stageDir, rel);
  for (const ent of fs.readdirSync(full, { withFileTypes: true })) {
    const childRel = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) walkStage(childRel);
    else if (childRel !== 'manifest.json') {
      const buf = fs.readFileSync(path.join(stageDir, childRel));
      files.push({
        path: childRel.replace(/\\/g, '/'),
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
  `${JSON.stringify({ schemaVersion: '1.0', generatedAt: new Date().toISOString(), fileCount: files.length, files }, null, 2)}\n`,
  'utf8',
);

// Zip deterministically via Python zipfile (handles large MP4 archives cleanly)
const py = fs.existsSync(path.join(root, '.venv-audio/Scripts/python.exe'))
  ? path.join(root, '.venv-audio/Scripts/python.exe')
  : 'python';
const zipScript = [
  'import pathlib, zipfile, sys',
  'stage = pathlib.Path(sys.argv[1])',
  'out_zip = pathlib.Path(sys.argv[2])',
  'with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:',
  '  for p in sorted(stage.rglob("*")):',
  '    if p.is_file(): zf.write(p, p.relative_to(stage).as_posix())',
].join('\n');

execFileSync(py, ['-c', zipScript, stageDir, outZip], { stdio: 'inherit' });
fs.rmSync(stageDir, { recursive: true, force: true });
console.log(`Built Review ZIP: ${outZip} (${(fs.statSync(outZip).size / (1024 * 1024)).toFixed(2)} MB, ${files.length + 1} files)`);
