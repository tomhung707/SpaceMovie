import fs from 'node:fs';
import path from 'node:path';
import type { AudioRegistry } from '../../contracts/registry.schema.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { hashFileIfExists, stableHash, writeFileAtomic } from './checkpoint.ts';

export const TOMHUNG_RELEASE_BGM = 'tomhung-nebula-reverie';

export function auditMusicLicenses(root: string, timeline: Pick<CompiledTimeline, 'scoreSpans'>, registry: AudioRegistry) {
  const ids = [...new Set((timeline.scoreSpans ?? []).filter(({ volume }) => volume > 0).map(({ assetId }) => assetId))].sort();
  const assets = ids.map((id) => {
    const asset = registry.bgm.find((entry) => entry.id === id);
    const source = asset && path.resolve(root, 'public', asset.path.replace(/^public[/\\]/, ''));
    const withinPublic = source && !path.relative(path.resolve(root, 'public'), source).startsWith('..') &&
      !path.isAbsolute(path.relative(path.resolve(root, 'public'), source));
    const actualSha256 = withinPublic ? hashFileIfExists(source) : null;
    const status = asset?.commercialRights !== 'VERIFIED_COMMERCIAL' || !asset.author || !asset.attribution ||
      !asset.licenseEvidence || !asset.sha256
      ? 'UNVERIFIED' as const
      : actualSha256 !== asset.sha256 ? 'CHECKSUM_MISMATCH' as const : 'VERIFIED_COMMERCIAL' as const;
    return { id, status, sha256: actualSha256, registeredSha256: asset?.sha256 ?? null, source: asset?.source ?? null,
      license: asset?.license ?? null, attribution: asset?.attribution ?? null, evidence: asset?.licenseEvidence ?? null };
  });
  return { status: assets.every((asset) => asset.status === 'VERIFIED_COMMERCIAL') ? 'PASS' as const : 'FAIL' as const, assets };
}

const mixEvidenceName = 'music-mix-evidence.json';
function readJsonIfPresent(file: string) {
  if (!fs.existsSync(file)) return undefined;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

function writeEvidence(outDir: string, value: unknown) {
  writeFileAtomic(path.join(outDir, mixEvidenceName), JSON.stringify(value, null, 2) + '\n');
}

function mixIdentity(root: string, outDir: string, masterWav: string, registry: AudioRegistry) {
  const timelineFile = path.join(outDir, 'timeline.json');
  const timeline = readJsonIfPresent(timelineFile) as CompiledTimeline | undefined;
  const masterSha256 = hashFileIfExists(masterWav);
  return timeline && masterSha256 ? {
    timelineSha256: hashFileIfExists(timelineFile), masterSha256,
    sources: auditMusicLicenses(root, timeline, registry).assets.map(({ id, sha256 }) => ({ id, sha256 })),
  } : null;
}

export function recordMusicMix(root: string, outDir: string, masterWav: string, registry: AudioRegistry) {
  const identity = mixIdentity(root, outDir, masterWav, registry);
  if (!identity) throw new Error('Music evidence requires the compiled timeline and mixed WAV.');
  const previous = readJsonIfPresent(path.join(outDir, mixEvidenceName));
  if (!previous || stableHash(previous.identity) !== stableHash(identity)) writeEvidence(outDir, { identity });
}

export function musicMixIsCurrent(root: string, outDir: string, masterWav: string, registry: AudioRegistry) {
  const evidence = readJsonIfPresent(path.join(outDir, mixEvidenceName));
  const identity = mixIdentity(root, outDir, masterWav, registry);
  return Boolean(evidence && identity && stableHash(evidence.identity) === stableHash(identity));
}

export function recordMusicPreview(root: string, outDir: string, masterWav: string, preview: string, registry: AudioRegistry) {
  if (!musicMixIsCurrent(root, outDir, masterWav, registry)) return;
  writeEvidence(outDir, { identity: mixIdentity(root, outDir, masterWav, registry), previewSha256: hashFileIfExists(preview) });
}

export function musicReleaseReadiness(root: string, outDir: string, masterWav: string, preview: string, registry: AudioRegistry) {
  const timeline = readJsonIfPresent(path.join(outDir, 'timeline.json')) as CompiledTimeline | undefined;
  const licenses = timeline ? auditMusicLicenses(root, timeline, registry) : { status: 'NOT_RUN' as const, assets: [] };
  const proof = readJsonIfPresent(path.join(outDir, mixEvidenceName));
  const previewHash = hashFileIfExists(preview);
  const binding = Boolean(previewHash && proof?.previewSha256 === previewHash && musicMixIsCurrent(root, outDir, masterWav, registry));
  const errors = licenses.assets.filter(({ status }) => status !== 'VERIFIED_COMMERCIAL')
    .map(({ id, status }) => `[MUSIC_LICENSE_${status}] ${id}`);
  if (!binding) errors.push('[MUSIC_MIX_EVIDENCE_MISSING_OR_STALE] Run the mix and preview with the intended music.');
  return {
    gate: 'music-license', status: licenses.status === 'FAIL' ? 'FAIL' : binding ? 'PASS' : 'NOT_RUN',
    licenses, previewSha256: previewHash, mixedPreviewVerified: binding, errors, privateReviewAllowed: true,
  };
}

export function assertReleaseMusic(readiness: ReturnType<typeof musicReleaseReadiness>) {
  if (readiness.status !== 'PASS') throw new Error(`Music License Gate blocked release. ${readiness.errors.join(' | ')}`);
}
