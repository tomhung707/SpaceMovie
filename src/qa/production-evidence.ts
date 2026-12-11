import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { MOTION_RUNTIME_VERSION } from '../../contracts/motion.schema.ts';

export const productionEvidencePath = '.cache/production-qa/evidence.json';

export function productionQaFingerprint(root: string) {
  const files = execFileSync('git', [
    'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--',
    'src', 'contracts', 'assets', 'scripts/audio', 'scripts/production', 'scripts/qa', 'tests',
    'package.json', 'package-lock.json',
  ], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const hash = createHash('sha256');
  for (const file of [...new Set(files)].sort()) {
    const content = fs.readFileSync(path.join(root, file));
    hash.update(file + '\0' + content.length + '\0').update(content);
  }
  return hash.digest('hex');
}

export function readProductionQaEvidence(root: string) {
  const evidenceFile = path.join(root, productionEvidencePath);
  if (!fs.existsSync(evidenceFile)) return {};
  try {
    const report = JSON.parse(fs.readFileSync(evidenceFile, 'utf8'));
    if (report.runtimeVersion !== MOTION_RUNTIME_VERSION || report.fingerprint !== productionQaFingerprint(root)) {
      throw new Error('QA evidence fingerprint does not match the current runtime and tests.');
    }
    const gate = (passed: boolean, details: string[]) => ({
      status: passed ? 'PASS' as const : 'FAIL' as const,
      details: [...details, `Evidence: ${productionEvidencePath}, SHA-256 runtime fingerprint ${report.fingerprint}.`],
    });
    const faults = report.faultInjection;
    const tests = report.regression;
    if (typeof faults?.passed !== 'boolean' || typeof tests?.passed !== 'boolean' ||
        !Number.isInteger(faults.detectedCount) || !Array.isArray(tests.testFiles) || !tests.testFiles.length) {
      throw new Error('Production QA evidence is incomplete.');
    }
    return {
      faultInjectionStatus: gate(faults.passed && faults.detectedCount === 15 && faults.totalFixtures === 15,
        [`Detected ${faults.detectedCount}/15 fault fixtures.`]),
      regressionStatus: gate(tests.passed && tests.pass > 0 && tests.fail === 0,
        [`${tests.pass} passed, ${tests.fail} failed, ${tests.skipped} skipped across ${tests.testFiles.length} regression files.`]),
    };
  } catch (error) {
    const missing = { status: 'NOT_RUN' as const, details: [String(error)] };
    return { faultInjectionStatus: missing, regressionStatus: missing };
  }
}
