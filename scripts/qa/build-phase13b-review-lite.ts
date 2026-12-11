import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const LITE_ZIP = path.join(ROOT, 'out', 'review', 'phase13b-sound-design-review-lite.zip');
const FULL_ZIP = path.join(ROOT, 'out', 'review', 'phase13b-sound-design-full-archive.zip');
const METRICS_DIR = path.join(ROOT, 'out', 'phase13b', 'metrics');

const TIER_A_REL_FILES = [
  'docs/PHASE13B_SOUND_DESIGN_REPORT.md',
  'docs/PHASE13B_AUDIO_MIX_BENCHMARK.md',
  'docs/PHASE13B_AUDIO_QA_REPORT.md',
  'out/phase13b/metrics/audio-metrics.json',
  'out/phase13b/metrics/sfx-event-timeline.json',
  'out/phase13b/metrics/audio-registry-digest.json',
  'out/phase13b/metrics/license-manifest.json',
  'out/phase13b/metrics/audio-qa-v2-summary.json',
  'out/phase13b/metrics/git-diff-summary.txt',
  '.agents/skills/tomhung-production/SKILL.md',
  'memory/creative-preferences.json',
  'memory/production-defaults.json',
];

const TIER_B_MP4_RELS = [
  'out/review/phase13b-audio-original.mp4',
  'out/review/phase13b-audio-cinematic-balanced.mp4',
  'out/review/phase13b-audio-cinematic-energetic.mp4',
  'out/review/phase13b-venus-enhanced.mp4',
  'out/review/phase13b-earth-rings-enhanced.mp4',
];

const MAX_LITE_BYTES = 5 * 1024 * 1024;
const MAX_MP4_BYTES = 10 * 1024 * 1024;

function sha256File(filePath: string): string {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function copyIntoStage(stageDir: string, relPath: string): void {
  const src = path.join(ROOT, relPath);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required deliverable file: ${relPath}`);
  }
  const dst = path.join(stageDir, relPath);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function zipDirectory(sourceDir: string, destZip: string, compressionLevel: 'Optimal' | 'Fastest'): void {
  fs.mkdirSync(path.dirname(destZip), { recursive: true });
  if (fs.existsSync(destZip)) fs.rmSync(destZip, { force: true });
  const ps = [
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    `[System.IO.Compression.ZipFile]::CreateFromDirectory('${sourceDir.replace(/'/g, "''")}', '${destZip.replace(/'/g, "''")}', [System.IO.Compression.CompressionLevel]::${compressionLevel}, $false)`,
  ].join('; ');
  execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true, stdio: 'inherit' });
}

function unzipDirectory(zipPath: string, extractDir: string): void {
  if (fs.existsSync(extractDir)) fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });
  const ps = [
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    `[System.IO.Compression.ZipFile]::ExtractToDirectory('${zipPath.replace(/'/g, "''")}', '${extractDir.replace(/'/g, "''")}')`,
  ].join('; ');
  execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true, stdio: 'inherit' });
}

function main() {
  // Verify forbidden patterns absent from Tier A
  for (const rel of TIER_A_REL_FILES) {
    if (/\.(mp4|wav|m4a)$/i.test(rel) || /^(src|contracts|node_modules|\.cache|\.venv)/i.test(rel)) {
      throw new Error(`Forbidden Tier A entry: ${rel}`);
    }
  }

  // Verify Tier B MP4 sizes and hashes
  const tierBManifest = TIER_B_MP4_RELS.map((rel) => {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) throw new Error(`Missing Tier B MP4: ${rel}`);
    const bytes = fs.statSync(abs).size;
    if (bytes >= MAX_MP4_BYTES) {
      throw new Error(`Tier B MP4 exceeds 10 MB limit (${bytes} bytes): ${rel}`);
    }
    return { path: rel, bytes, sha256: sha256File(abs) };
  });

  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'phase13b-bundle-'));
  try {
    // 1. Stage Tier A Review ZIP Lite
    const liteStage = path.join(tmpBase, 'lite');
    fs.mkdirSync(liteStage, { recursive: true });
    const liteEntries: Array<{ path: string; bytes: number; sha256: string }> = [];
    for (const rel of TIER_A_REL_FILES) {
      copyIntoStage(liteStage, rel);
      const abs = path.join(liteStage, rel);
      liteEntries.push({ path: rel, bytes: fs.statSync(abs).size, sha256: sha256File(abs) });
    }
    const liteManifest = {
      schemaVersion: '1.0',
      bundle: 'phase13b-sound-design-review-lite',
      generatedAt: new Date().toISOString(),
      entries: liteEntries,
    };
    fs.writeFileSync(path.join(liteStage, 'manifest.json'), `${JSON.stringify(liteManifest, null, 2)}\n`, 'utf8');

    zipDirectory(liteStage, LITE_ZIP, 'Optimal');
    const liteBytes = fs.statSync(LITE_ZIP).size;
    if (liteBytes >= MAX_LITE_BYTES) {
      throw new Error(`Tier A Review ZIP Lite exceeds 5 MB (${liteBytes} bytes)`);
    }

    // Extract & verify 100% CRC / SHA-256 on Tier A
    const verifyDir = path.join(tmpBase, 'verify-lite');
    unzipDirectory(LITE_ZIP, verifyDir);
    const extractedManifest = JSON.parse(fs.readFileSync(path.join(verifyDir, 'manifest.json'), 'utf8')) as typeof liteManifest;
    for (const entry of extractedManifest.entries) {
      const exPath = path.join(verifyDir, entry.path);
      if (!fs.existsSync(exPath)) throw new Error(`Missing extracted Tier A entry: ${entry.path}`);
      if (/\.(mp4|wav|m4a)$/i.test(entry.path)) throw new Error(`Forbidden media inside Tier A: ${entry.path}`);
      const actualSha = sha256File(exPath);
      if (actualSha !== entry.sha256) {
        throw new Error(`SHA-256 mismatch on extracted ${entry.path}: ${actualSha} !== ${entry.sha256}`);
      }
    }

    // 2. Stage Tier C Local Full Archive (Tier A + 5 Tier B MP4s + masters)
    const fullStage = path.join(tmpBase, 'full');
    fs.mkdirSync(fullStage, { recursive: true });
    for (const rel of [...TIER_A_REL_FILES, ...TIER_B_MP4_RELS]) {
      copyIntoStage(fullStage, rel);
    }
    const workDir = path.join(ROOT, 'out', 'phase13b', 'work');
    if (fs.existsSync(workDir)) {
      for (const sub of fs.readdirSync(workDir)) {
        const masterWav = path.join('out', 'phase13b', 'work', sub, 'master.wav');
        if (fs.existsSync(path.join(ROOT, masterWav))) {
          copyIntoStage(fullStage, masterWav.replace(/\\/g, '/'));
        }
      }
    }
    zipDirectory(fullStage, FULL_ZIP, 'Fastest');
    const fullBytes = fs.statSync(FULL_ZIP).size;

    const summary = {
      schemaVersion: '1.0',
      generatedAt: new Date().toISOString(),
      tierA: {
        path: 'out/review/phase13b-sound-design-review-lite.zip',
        bytes: liteBytes,
        sha256: sha256File(LITE_ZIP),
        verifiedExtractedFiles: extractedManifest.entries.length,
        crcAndSha256Verified: true,
      },
      tierB: tierBManifest,
      tierC: {
        path: 'out/review/phase13b-sound-design-full-archive.zip',
        bytes: fullBytes,
        sha256: sha256File(FULL_ZIP),
      },
    };
    fs.writeFileSync(path.join(METRICS_DIR, 'review-bundle-checksums.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }
}

main();
