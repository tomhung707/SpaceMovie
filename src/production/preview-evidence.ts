import fs from 'node:fs';
import path from 'node:path';
import { hashFileIfExists, stableHash, writeFileAtomic } from './checkpoint.ts';

export const previewQaEvidenceFile = 'preview-qa-evidence.json';
const reportNames = ['unified-qa-report.json', 'rendered-visual-qa.json', 'rendered-motion-qa.json',
  'audio-qa-report.json', 'audio-qa-v2-report.json'] as const;

function inputs(projectDir: string, preview: string, mix: string) {
  return { previewSha256: hashFileIfExists(preview), mixSha256: hashFileIfExists(mix),
    timelineSha256: hashFileIfExists(path.join(projectDir, 'timeline.json')),
    briefSha256: hashFileIfExists(path.join(projectDir, 'brief.json')) };
}

export function writePreviewQaEvidence(projectDir: string, outDir: string, preview: string, mix: string, hasHook: boolean) {
  const names = hasHook ? [...reportNames, 'hook-qa-report.json'] : reportNames;
  const evidence = {
    ...inputs(projectDir, preview, mix),
    reports: Object.fromEntries(names.map((name) => [name, hashFileIfExists(path.join(outDir, name))])),
  };
  writeFileAtomic(path.join(outDir, previewQaEvidenceFile), JSON.stringify(evidence, null, 2) + '\n');
}

export function assertCurrentPreviewQa(projectDir: string, outDir: string, preview: string, mix: string, hasHook: boolean) {
  const pathToEvidence = path.join(outDir, previewQaEvidenceFile);
  if (!fs.existsSync(pathToEvidence)) throw new Error('Preview QA evidence missing. Resume production before approval or release.');
  const { reports, ...bound } = JSON.parse(fs.readFileSync(pathToEvidence, 'utf8')) as
    ReturnType<typeof inputs> & { reports: Record<string, string | null> };
  const current = inputs(projectDir, preview, mix);
  const names = hasHook ? [...reportNames, 'hook-qa-report.json'] : reportNames;
  if (Object.values(current).some((hash) => !hash) || stableHash(bound) !== stableHash(current) ||
      names.some((name) => !reports?.[name] || reports[name] !== hashFileIfExists(path.join(outDir, name)))) {
    throw new Error('Preview QA evidence is stale or incomplete. Resume production on the current preview and mix.');
  }
  const qa = JSON.parse(fs.readFileSync(path.join(outDir, 'unified-qa-report.json'), 'utf8'));
  if (!['PASS', 'PASS_WITH_WARNINGS'].includes(qa.automatedStatus) || qa.failedHardGates.length || qa.notRunGates.length) {
    throw new Error('Preview requires completed technical QA without hard-gate failures before approval or release.');
  }
}
