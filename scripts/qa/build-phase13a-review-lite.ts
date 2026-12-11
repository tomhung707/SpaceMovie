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
const REVIEW_DIR = path.join(ROOT, 'out', 'review');
const LITE_ZIP = path.join(REVIEW_DIR, 'phase13a-tomhung-pilot-review-lite.zip');
const FULL_ZIP = path.join(REVIEW_DIR, 'phase13a-tomhung-pilot-full-archive.zip');
const CHECKSUMS_JSON = path.join(REVIEW_DIR, 'phase13a-review-checksums.json');
const LITE_MAX_BYTES = 5 * 1024 * 1024;
const FORBIDDEN_EXTS = new Set(['.mp4', '.wav', '.m4a', '.mov', '.mkv', '.avi', '.pcm']);

function sha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function addIfExists(items: Map<string, string>, archivePath: string, absPath: string, allowMedia = false) {
  if (!fs.existsSync(absPath)) {
    throw new Error(`Missing required review file: ${absPath}`);
  }
  const normalized = archivePath.replace(/\\/g, '/');
  if (!allowMedia && FORBIDDEN_EXTS.has(path.extname(absPath).toLowerCase())) {
    throw new Error(`Forbidden media extension in Review Lite candidate: ${absPath}`);
  }
  if (/lemo-opuscar/i.test(absPath) || /lemo-opuscar/i.test(normalized)) {
    throw new Error(`Forbidden reference path in Review Lite: ${absPath}`);
  }
  items.set(normalized, absPath);
}

function createZipViaPython(
  zipPath: string,
  filePairs: Array<{ archivePath: string; absPath: string }>,
  manifestJsonPath?: string,
) {
  const pythonExe = fs.existsSync(path.join(ROOT, '.venv-audio/Scripts/python.exe'))
    ? path.join(ROOT, '.venv-audio/Scripts/python.exe')
    : 'python';
  const script = `
import hashlib, json, os, shutil, sys, tempfile, zipfile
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
    if manifest_path:
        scratch = tempfile.mkdtemp(prefix="phase13a_zip_verify_")
        try:
            zf.extractall(scratch)
            m = json.load(open(os.path.join(scratch, "manifest.json"), encoding="utf-8"))
            for entry in m.get("files", []):
                target = os.path.join(scratch, entry["archivePath"])
                digest = hashlib.sha256(open(target, "rb").read()).hexdigest()
                if digest != entry["sha256"]:
                    raise RuntimeError(f"SHA mismatch for {entry['archivePath']}: {digest} != {entry['sha256']}")
            print(f"Verified {len(m.get('files', []))} files + CRC + SHA-256 in scratch extract.")
        finally:
            shutil.rmtree(scratch, ignore_errors=True)
`;
  const tmpDir = path.join(ROOT, 'out', 'phase13a', 'tmp-zip-build');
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

  // 1. Required Phase 13A reports
  const docs = [
    'TOMHUNG_QUICK_START.md',
    'PHASE13A_TOKEN_OPTIMIZATION_REPORT.md',
    'PHASE13A_PILOT_PRODUCTION_REPORT.md',
    'PHASE13A_AUDIO_ALIGNMENT_REPORT.md',
  ];
  for (const d of docs) {
    addIfExists(liteItems, `docs/${d}`, path.join(ROOT, 'docs', d));
  }

  // 2. Metrics JSONs & digests
  const metricsDir = path.join(ROOT, 'out', 'phase13a', 'metrics');
  for (const name of fs.readdirSync(metricsDir)) {
    const full = path.join(metricsDir, name);
    if (fs.statSync(full).isFile()) {
      addIfExists(liteItems, `metrics/${name}`, full);
    }
  }

  // 3. Compressed WebP contact sheets
  const sheetsDir = path.join(ROOT, 'out', 'phase13a', 'contact-sheets');
  for (const name of fs.readdirSync(sheetsDir)) {
    if (name.endsWith('.webp')) {
      addIfExists(liteItems, `contact-sheets/${name}`, path.join(sheetsDir, name));
    }
  }

  // 4. Polished skill, cache, and memory snapshots
  addIfExists(liteItems, 'skill/SKILL.md', path.join(ROOT, '.agents/skills/tomhung-production/SKILL.md'));
  addIfExists(
    liteItems,
    'skill/checked-runtime-baseline.json',
    path.join(ROOT, '.agents/skills/tomhung-production/references/checked-runtime-baseline.json'),
  );
  for (const mem of ['brand-memory.json', 'production-defaults.json', 'source-cache.json', 'topic-history.json']) {
    addIfExists(liteItems, `memory/${mem}`, path.join(ROOT, 'memory', mem));
  }

  // 5. Compact storyboards/scripts/ledgers/QA for all 3 pilots + compacted brief summary
  const pilotSlugs = [
    'cosmic-tai-sao-tren-sao-kim-mot-vong-tu-quay-la',
    'cosmic-dieu-gi-xay-ra-neu-trai-dat-co-vanh-dai',
    'cosmic-tai-sao-khi-nhin-vao-vu-tru-chung-ta-dan',
  ];
  for (const slug of pilotSlugs) {
    const proj = path.join(ROOT, 'projects', slug);
    const out = path.join(ROOT, 'out', slug);
    for (const f of ['script.md', 'source-ledger.json', 'claim-ledger.json', 'qa-report.json', 'pacing-report.json', 'benchmark.json']) {
      if (fs.existsSync(path.join(proj, f))) {
        addIfExists(liteItems, `projects/${slug}/${f}`, path.join(proj, f));
      }
    }
    for (const f of ['creative-qa-report.json', 'audio-qa-report.json', 'semantic-visual-qa.json', 'rendered-visual-qa.json']) {
      if (fs.existsSync(path.join(out, f))) {
        addIfExists(liteItems, `out/${slug}/${f}`, path.join(out, f));
      }
    }
  }

  // Build manifest.json for Lite ZIP
  const litePairs = Array.from(liteItems.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([archivePath, absPath]) => ({ archivePath, absPath }));

  const manifestEntries: ManifestEntry[] = litePairs.map(({ archivePath, absPath }) => ({
    archivePath,
    sourcePath: path.relative(ROOT, absPath).replace(/\\/g, '/'),
    bytes: fs.statSync(absPath).size,
    sha256: sha256(absPath),
  }));

  const manifestObj = {
    schemaVersion: '1.0',
    packageType: 'phase13a-review-lite',
    maxAllowedBytes: LITE_MAX_BYTES,
    fileCount: manifestEntries.length,
    files: manifestEntries,
  };
  const tmpManifestPath = path.join(ROOT, 'out', 'phase13a', 'manifest.lite.json');
  fs.writeFileSync(tmpManifestPath, `${JSON.stringify(manifestObj, null, 2)}\n`, 'utf8');

  createZipViaPython(LITE_ZIP, litePairs, tmpManifestPath);
  fs.rmSync(tmpManifestPath, { force: true });

  const liteSize = fs.statSync(LITE_ZIP).size;
  if (liteSize >= LITE_MAX_BYTES) {
    throw new Error(`Review Lite ZIP exceeds 5 MB limit: ${liteSize} bytes`);
  }

  // Build local Full Archive ZIP (Lite + full briefs, storyboards, publish-packages & 3 separate MP4s)
  const fullItems = new Map(liteItems);
  for (const slug of pilotSlugs) {
    const proj = path.join(ROOT, 'projects', slug);
    for (const f of ['brief.json', 'comprehension-questions.json', 'storyboard.json']) {
      if (fs.existsSync(path.join(proj, f))) {
        addIfExists(fullItems, `projects/${slug}/${f}`, path.join(proj, f), true);
      }
    }
    const pubDir = path.join(proj, 'publish-package');
    if (fs.existsSync(pubDir)) {
      for (const pf of fs.readdirSync(pubDir)) {
        const pfull = path.join(pubDir, pf);
        if (fs.statSync(pfull).isFile()) {
          addIfExists(fullItems, `projects/${slug}/publish-package/${pf}`, pfull, true);
        }
      }
    }
  }

  const tierBMp4s = [
    'phase13a-01-venus-preview.mp4',
    'phase13a-02-earth-rings-preview.mp4',
    'phase13a-03-looking-into-the-past-preview.mp4',
  ];
  for (const mp4 of tierBMp4s) {
    addIfExists(fullItems, `videos/${mp4}`, path.join(REVIEW_DIR, mp4), true);
  }

  const fullPairs = Array.from(fullItems.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([archivePath, absPath]) => ({ archivePath, absPath }));
  createZipViaPython(FULL_ZIP, fullPairs);

  const checksums = {
    schemaVersion: '1.0',
    tierA_reviewLiteZip: {
      path: LITE_ZIP,
      bytes: liteSize,
      sha256: sha256(LITE_ZIP),
    },
    tierB_separateMp4s: tierBMp4s.map((mp4) => {
      const p = path.join(REVIEW_DIR, mp4);
      return {
        filename: mp4,
        path: p,
        bytes: fs.statSync(p).size,
        sha256: sha256(p),
      };
    }),
    tierC_fullArchiveZip: {
      path: FULL_ZIP,
      bytes: fs.statSync(FULL_ZIP).size,
      sha256: sha256(FULL_ZIP),
    },
  };
  fs.writeFileSync(CHECKSUMS_JSON, `${JSON.stringify(checksums, null, 2)}\n`, 'utf8');
  console.log(JSON.stringify(checksums, null, 2));
}

main();
