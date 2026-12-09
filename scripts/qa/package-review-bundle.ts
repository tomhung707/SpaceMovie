import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ReviewBundleItem = {
  archiveName: string;
  sourcePath: string;
};

export type BundleManifestEntry = {
  name: string;
  bytes: number;
  sha256: string;
};

function fileSha256(filePath: string): { bytes: number; sha256: string } {
  const buf = fs.readFileSync(filePath);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  return { bytes: buf.length, sha256: hash };
}

export function createReviewBundleZip(options: {
  zipPath: string;
  commitHash: string;
  phase: string;
  readmeMarkdown: string;
  items: ReviewBundleItem[];
  pythonExe?: string;
}): {
  zipPath: string;
  zipBytes: number;
  manifestPath: string;
  entries: BundleManifestEntry[];
} {
  const root = process.cwd();
  const absZip = path.resolve(root, options.zipPath);
  const stagingDir = path.join(path.dirname(absZip), `.staging-${path.basename(absZip, '.zip')}`);

  fs.rmSync(stagingDir, { recursive: true, force: true });
  fs.mkdirSync(stagingDir, { recursive: true });
  fs.mkdirSync(path.dirname(absZip), { recursive: true });

  const forbiddenRx = /(^|[\\/])(node_modules|\.git|\.venv|\.venv-audio|\.venv-reference|\.cache|auth\.json|\.env)/i;
  const entries: BundleManifestEntry[] = [];

  for (const item of options.items) {
    if (forbiddenRx.test(item.sourcePath) || forbiddenRx.test(item.archiveName)) {
      throw new Error(`Forbidden path blocked from review bundle: ${item.sourcePath}`);
    }
    const absSrc = path.resolve(root, item.sourcePath);
    if (!fs.existsSync(absSrc)) {
      throw new Error(`Required review bundle artifact missing: ${absSrc}`);
    }
    const dst = path.join(stagingDir, item.archiveName);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(absSrc, dst);
    const meta = fileSha256(dst);
    entries.push({ name: item.archiveName, bytes: meta.bytes, sha256: meta.sha256 });
  }

  const readmePath = path.join(stagingDir, 'README.md');
  fs.writeFileSync(readmePath, options.readmeMarkdown, 'utf8');
  const readmeMeta = fileSha256(readmePath);
  entries.push({ name: 'README.md', bytes: readmeMeta.bytes, sha256: readmeMeta.sha256 });

  const manifestObj = {
    schemaVersion: '1.0',
    phase: options.phase,
    commitHash: options.commitHash,
    generatedAt: new Date().toISOString(),
    fileCount: entries.length + 1,
    files: entries,
  };
  const manifestPath = path.join(stagingDir, 'manifest.json');
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifestObj, null, 2)}\n`, 'utf8');

  const pyExe =
    options.pythonExe ??
    (fs.existsSync(path.join(root, '.venv-audio/Scripts/python.exe'))
      ? path.join(root, '.venv-audio/Scripts/python.exe')
      : 'python');

  const pyScript = [
    'import os, sys, zipfile',
    'src_dir, out_zip = sys.argv[1], sys.argv[2]',
    'tmp_zip = out_zip + ".tmp"',
    'with zipfile.ZipFile(tmp_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:',
    '    for dirpath, _, filenames in os.walk(src_dir):',
    '        for fn in sorted(filenames):',
    '            full = os.path.join(dirpath, fn)',
    '            rel = os.path.relpath(full, src_dir).replace("\\\\", "/")',
    '            zf.write(full, rel)',
    'os.replace(tmp_zip, out_zip)',
    'with zipfile.ZipFile(out_zip, "r") as zf:',
    '    bad = zf.testzip()',
    '    if bad is not None:',
    '        raise RuntimeError(f"ZIP integrity failed on {bad}")',
    '    print(len(zf.namelist()))',
  ].join('\n');

  execFileSync(pyExe, ['-c', pyScript, stagingDir, absZip], { stdio: 'inherit' });

  const zipBytes = fs.statSync(absZip).size;
  const sidecarManifest = path.join(path.dirname(absZip), `${path.basename(absZip, '.zip')}.manifest.json`);
  fs.copyFileSync(manifestPath, sidecarManifest);
  fs.rmSync(stagingDir, { recursive: true, force: true });

  return { zipPath: absZip, zipBytes, manifestPath: sidecarManifest, entries };
}
