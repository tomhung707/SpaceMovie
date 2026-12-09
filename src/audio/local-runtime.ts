import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { CacheManifestEntrySchema, type CacheNamespace } from '../../contracts/cache.schema.ts';

export const root = fileURLToPath(new URL('../..', import.meta.url));
const cacheRoot = path.join(root, '.cache');
const exec = promisify(execFile);
export const python = path.join(root, '.venv-audio', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');

export function hash(value: string | Buffer) {
  return createHash('sha256').update(value).digest('hex');
}

export function normalizeText(text: string) {
  return text.normalize('NFC').replace(/\s+/gu, ' ').trim();
}

export async function writeAtomic(filename: string, data: string | Buffer) {
  await fs.mkdir(path.dirname(filename), { recursive: true });
  const staging = `${filename}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(staging, data, { flag: 'wx' });
    await fs.rename(staging, filename);
  } finally {
    await fs.rm(staging, { force: true });
  }
}

export async function temporaryAudioDir() {
  await fs.mkdir(cacheRoot, { recursive: true });
  return fs.mkdtemp(path.join(cacheRoot, 'audio-work-'));
}

export function speechEnvironment() {
  return {
    ...process.env,
    HF_HOME: process.env.HF_HOME ?? path.join(cacheRoot, 'huggingface'),
    HF_HUB_OFFLINE: process.env.HF_HUB_OFFLINE ?? '1',
    HF_HUB_DISABLE_TELEMETRY: '1',
    HF_HUB_DISABLE_IMPLICIT_TOKEN: '1',
    PYTHONDONTWRITEBYTECODE: '1',
  };
}

export async function localWorker(mode: 'tts' | 'align', input: object): Promise<unknown> {
  const temp = await temporaryAudioDir();
  const inputPath = path.join(temp, 'input.json');
  const outputPath = path.join(temp, 'output.json');
  try {
    await fs.writeFile(inputPath, JSON.stringify(input));
    await exec(python, ['-X', 'utf8', path.join(root, 'scripts/audio/local.py'), mode, inputPath, outputPath], {
      cwd: root,
      env: speechEnvironment(),
      maxBuffer: 4 * 1024 * 1024,
    });
    return JSON.parse(await fs.readFile(outputPath, 'utf8'));
  } catch (error) {
    const failure = error as Error & { stderr?: string };
    throw new Error(`Local ${mode} failed: ${failure.stderr?.trim() || failure.message}`, { cause: error });
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

export function cachePath(namespace: CacheNamespace, filename: string) {
  return path.join(cacheRoot, namespace, filename);
}

export async function readCache(namespace: CacheNamespace, key: string) {
  try {
    const entry = CacheManifestEntrySchema.parse(JSON.parse(await fs.readFile(cachePath(namespace, `${key}.json`), 'utf8')));
    if (entry.key === key && entry.namespace === namespace && entry.dependencyHash === key) return entry;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code && (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return undefined;
}

export async function writeCache(namespace: CacheNamespace, key: string, inputsMeta: Record<string, unknown>, payload: unknown, artifactPaths: string[] = []) {
  const entry = CacheManifestEntrySchema.parse({
    schemaVersion: '1.0', key, namespace, dependencyHash: key,
    createdAt: new Date().toISOString(), inputsMeta, payload, artifactPaths,
  });
  await writeAtomic(cachePath(namespace, `${key}.json`), JSON.stringify(entry, null, 2));
}
