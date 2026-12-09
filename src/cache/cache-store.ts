import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CacheManifestEntrySchema,
  type CacheManifestEntry,
  type CacheNamespace,
} from '../../contracts/cache.schema.ts';

function sortJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortJsonValue);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) {
        sorted[key] = sortJsonValue(v);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortJsonValue(value));
}

export function computeDependencyHash(deps: unknown): string {
  return crypto.createHash('sha256').update(canonicalStringify(deps)).digest('hex');
}

export function sanitizeCacheKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export class FileCacheStore {
  private readonly rootDir: string;

  constructor(rootDir: string = path.resolve(process.cwd(), '.cache')) {
    this.rootDir = rootDir;
  }

  private entryPath(namespace: CacheNamespace, key: string): string {
    return path.join(this.rootDir, namespace, `${sanitizeCacheKey(key)}.json`);
  }

  readValid(
    namespace: CacheNamespace,
    key: string,
    expectedDependencyHash: string,
  ): CacheManifestEntry | null {
    const filePath = this.entryPath(namespace, key);
    if (!fs.existsSync(filePath)) return null;

    let parsed: CacheManifestEntry;
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const result = CacheManifestEntrySchema.safeParse(raw);
      if (!result.success) return null;
      parsed = result.data;
    } catch {
      return null;
    }

    if (parsed.dependencyHash !== expectedDependencyHash) {
      return null;
    }

    for (const artifact of parsed.artifactPaths) {
      const resolved = path.isAbsolute(artifact)
        ? artifact
        : path.resolve(process.cwd(), artifact);
      if (!fs.existsSync(resolved)) {
        return null;
      }
    }

    return parsed;
  }

  write(entry: Omit<CacheManifestEntry, 'schemaVersion' | 'createdAt'>): CacheManifestEntry {
    const fullEntry = CacheManifestEntrySchema.parse({
      ...entry,
      schemaVersion: '1.0',
      createdAt: new Date().toISOString(),
    });
    const filePath = this.entryPath(fullEntry.namespace, fullEntry.key);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, `${JSON.stringify(fullEntry, null, 2)}\n`, 'utf8');
    return fullEntry;
  }

  invalidate(namespace: CacheNamespace, key: string): boolean {
    const filePath = this.entryPath(namespace, key);
    if (!fs.existsSync(filePath)) return false;
    fs.unlinkSync(filePath);
    return true;
  }
}
