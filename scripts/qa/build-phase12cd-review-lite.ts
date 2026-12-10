import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface ManifestEntry {
  archivePath: string;
  sourcePath: string;
  bytes: number;
  sha256: string;
}

const ROOT = process.cwd();
const REVIEW_DIR = path.join(ROOT, 'out/review');
const LITE_ZIP = path.join(REVIEW_DIR, 'phase12cd-tomhung-production-review-lite.zip');
const FULL_ZIP = path.join(REVIEW_DIR, 'phase12cd-tomhung-production-full-archive.zip');
const CHECKSUMS_JSON = path.join(REVIEW_DIR, 'phase12cd-review-checksums.json');
const LITE_MAX_BYTES = 5 * 1024 * 1024;
const FORBIDDEN_EXTS = new Set(['.mp4', '.wav', '.mov', '.mkv', '.avi', '.pcm']);

function sha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function addIfExists(items: Map<string, string>, archivePath: string, absPath: string) {
  if (!fs.existsSync(absPath)) {
    throw new Error(`Missing required review file: ${absPath}`);
  }
  const normalized = archivePath.replace(/\\/g, '/');
  if (FORBIDDEN_EXTS.has(path.extname(absPath).toLowerCase())) {
    throw new Error(`Forbidden media extension in Review Lite candidate: ${absPath}`);
  }
  if (/lemo-opuscar/i.test(absPath) || /lemo-opuscar/i.test(normalized)) {
    throw new Error(`Forbidden reference path in Review Lite: ${absPath}`);
  }
  items.set(normalized, absPath);
}

function createZipViaPython(zipPath: string, filePairs: Array<{ archivePath: string; absPath: string }>, manifestJsonPath?: string) {
  const pythonExe = path.join(ROOT, '.venv-audio/Scripts/python.exe');
  const script = `
import json, sys, zipfile
zip_path = sys.argv[1]
pairs_path = sys.argv[2]
manifest_path = sys.argv[3] if len(sys.argv) > 3 else ""
pairs = json.load(open(pairs_path, encoding="utf-8"))
with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for item in pairs:
        zf.write(item["absPath"], arcname=item["archivePath"])
    if manifest_path:
        zf.write(manifest_path, arcname="manifest.json")
with zipfile.ZipFile(zip_path, "r") as zf:
    bad = zf.testzip()
    if bad is not None:
        raise RuntimeError(f"ZIP CRC failure on {bad}")
`;
  const tmpDir = path.join(ROOT, 'out/phase12cd/tmp-zip-build');
  fs.mkdirSync(tmpDir, { recursive: true });
  const pairsJson = path.join(tmpDir, `${path.basename(zipPath)}.pairs.json`);
  const helperPy = path.join(tmpDir, 'make_zip.py');
  fs.writeFileSync(pairsJson, JSON.stringify(filePairs, null, 2), 'utf8');
  fs.writeFileSync(helperPy, script, 'utf8');
  const args = [helperPy, zipPath, pairsJson];
  if (manifestJsonPath) args.push(manifestJsonPath);
  execFileSync(pythonExe, args, { cwd: ROOT, stdio: 'inherit' });
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

function main() {
  fs.mkdirSync(REVIEW_DIR, { recursive: true });
  const liteItems = new Map<string, string>();

  // 1. All 10 required Phase 12C & 12D reports
  const docNames = [
    'PHASE12C_HARVEST_REPORT.md',
    'PHASE12C_MOTION_ARCHITECTURE_REPORT.md',
    'PHASE12C_CHARACTER_PERFORMANCE_REPORT.md',
    'PHASE12C_RENDER_BENCHMARK.md',
    'PHASE12C_CREATIVE_QA_UPGRADE.md',
    'PHASE12D_CROSS_TOPIC_VALIDATION.md',
    'PHASE12D_TOKEN_EFFICIENCY_REPORT.md',
    'PHASE12D_STANDALONE_CODEX_READINESS.md',
    'PHASE12D_LICENSE_AUDIT.md',
    'PHASE12D_FINAL_REVIEW.md',
  ];
  for (const d of docNames) {
    addIfExists(liteItems, `docs/${d}`, path.join(ROOT, 'docs', d));
  }

  // 2. Metrics digests
  const metricsDir = path.join(ROOT, 'out/phase12cd/metrics');
  for (const name of fs.readdirSync(metricsDir)) {
    const full = path.join(metricsDir, name);
    if (fs.statSync(full).isFile()) {
      addIfExists(liteItems, `metrics/${name}`, full);
    }
  }

  // 3. Skill + references + memory digests
  const skillRoot = path.join(ROOT, '.agents/skills/tomhung-production');
  addIfExists(liteItems, 'skill/SKILL.md', path.join(skillRoot, 'SKILL.md'));
  for (const name of fs.readdirSync(path.join(skillRoot, 'references'))) {
    const full = path.join(skillRoot, 'references', name);
    if (fs.statSync(full).isFile()) {
      addIfExists(liteItems, `skill/references/${name}`, full);
    }
  }
  for (const name of fs.readdirSync(path.join(ROOT, 'memory'))) {
    const full = path.join(ROOT, 'memory', name);
    if (fs.statSync(full).isFile() && name.endsWith('.json')) {
      addIfExists(liteItems, `memory/${name}`, full);
    }
  }

  // 4. WebP Contact Sheets
  addIfExists(
    liteItems,
    'contact-sheets/tomhung-reel-contact-sheet.webp',
    path.join(ROOT, 'out/phase12cd/contact-sheets/tomhung-reel-contact-sheet.webp'),
  );
  addIfExists(
    liteItems,
    'contact-sheets/universe-regression-contact-sheet.webp',
    path.join(ROOT, 'out/cosmic-phase12c-universe-regression/contact-sheet.webp'),
  );
  addIfExists(
    liteItems,
    'contact-sheets/moon-same-face-contact-sheet.webp',
    path.join(ROOT, 'out/cosmic-phase12d-moon-same-face/contact-sheet.webp'),
  );
  addIfExists(
    liteItems,
    'contact-sheets/saturn-float-contact-sheet.webp',
    path.join(ROOT, 'out/cosmic-phase12d-saturn-float/contact-sheet.webp'),
  );

  // 5. Project authoring + QA summaries (lightweight JSON/MD only)
  const slugs = [
    'cosmic-phase12c-universe-regression',
    'cosmic-phase12d-moon-same-face',
    'cosmic-phase12d-saturn-float',
  ];
  for (const slug of slugs) {
    for (const f of ['brief.json', 'script.md', 'source-ledger.json', 'claim-ledger.json', 'comprehension-questions.json', 'qa-report.json', 'benchmark.json']) {
      addIfExists(liteItems, `projects/${slug}/${f}`, path.join(ROOT, 'projects', slug, f));
    }
    addIfExists(liteItems, `projects/${slug}/rendered-motion-qa.json`, path.join(ROOT, 'out', slug, 'rendered-motion-qa.json'));
  }

  // Build manifest.json
  const entries: ManifestEntry[] = [];
  const pairs: Array<{ archivePath: string; absPath: string }> = [];
  for (const [archivePath, absPath] of [...liteItems.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    entries.push({
      archivePath,
      sourcePath: path.relative(ROOT, absPath).replace(/\\/g, '/'),
      bytes: fs.statSync(absPath).size,
      sha256: sha256(absPath),
    });
    pairs.push({ archivePath, absPath });
  }

  const manifestTmp = path.join(ROOT, 'out/phase12cd/manifest.lite.json');
  fs.writeFileSync(
    manifestTmp,
    JSON.stringify(
      {
        schemaVersion: '1.0',
        generatedAt: new Date().toISOString(),
        phaseGate: 'PHASE_12CD_HUMAN_CREATIVE_REVIEW_PENDING',
        entryCount: entries.length,
        entries,
      },
      null,
      2,
    ),
    'utf8',
  );

  createZipViaPython(LITE_ZIP, pairs, manifestTmp);
  const liteBytes = fs.statSync(LITE_ZIP).size;
  if (liteBytes >= LITE_MAX_BYTES) {
    throw new Error(`Review Lite ZIP exceeds 5 MB (${liteBytes} bytes >= ${LITE_MAX_BYTES})`);
  }

  // Tier B: 4 separate MP4 previews
  const mp4Names = [
    'phase12cd-universe-regression-preview.mp4',
    'phase12d-video-01-moon-preview.mp4',
    'phase12d-video-02-saturn-preview.mp4',
    'phase12cd-tomhung-performance-reel.mp4',
  ];
  const mp4Meta = mp4Names.map((name) => {
    const abs = path.join(REVIEW_DIR, name);
    if (!fs.existsSync(abs)) throw new Error(`Missing preview MP4: ${abs}`);
    return {
      file: path.relative(ROOT, abs).replace(/\\/g, '/'),
      bytes: fs.statSync(abs).size,
      sha256: sha256(abs),
    };
  });

  // Tier C: Full Local Archive (Lite entries + publish packages + MP4s)
  const fullPairs = [...pairs];
  for (const m of mp4Meta) {
    fullPairs.push({ archivePath: `previews/${path.basename(m.file)}`, absPath: path.join(ROOT, m.file) });
  }
  for (const slug of slugs) {
    const pubDir = path.join(ROOT, 'projects', slug, 'publish-package');
    if (fs.existsSync(pubDir)) {
      for (const f of fs.readdirSync(pubDir)) {
        const abs = path.join(pubDir, f);
        if (fs.statSync(abs).isFile()) {
          fullPairs.push({ archivePath: `projects/${slug}/publish-package/${f}`, absPath: abs });
        }
      }
    }
  }
  createZipViaPython(FULL_ZIP, fullPairs, manifestTmp);
  fs.rmSync(manifestTmp, { force: true });

  const checksums = {
    generatedAt: new Date().toISOString(),
    tierALiteZip: {
      file: path.relative(ROOT, LITE_ZIP).replace(/\\/g, '/'),
      bytes: liteBytes,
      sha256: sha256(LITE_ZIP),
      manifestEntries: entries.length,
    },
    tierBPreviewMp4s: mp4Meta,
    tierCFullArchive: {
      file: path.relative(ROOT, FULL_ZIP).replace(/\\/g, '/'),
      bytes: fs.statSync(FULL_ZIP).size,
      sha256: sha256(FULL_ZIP),
    },
  };
  fs.writeFileSync(CHECKSUMS_JSON, JSON.stringify(checksums, null, 2), 'utf8');
  console.log(JSON.stringify(checksums, null, 2));
}

main();
