import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { MOTION_RUNTIME_VERSION } from '../../contracts/motion.schema.ts';
import { runAllFaultInjectionFixtures } from '../../src/qa/fault-injection.ts';
import { productionEvidencePath, productionQaFingerprint } from '../../src/qa/production-evidence.ts';
import { writeFileAtomic } from '../../src/production/checkpoint.ts';

const root = process.cwd();
const fingerprint = productionQaFingerprint(root);
const testFiles = [
  'tests/compiler.test.ts',
  'tests/integration.test.ts',
  'tests/space-explainer-qa.test.ts',
  'tests/phase10c-fault-injection.test.ts',
  'tests/phase10-production.test.ts',
  'tests/phase11a-standalone-production.test.ts',
  'tests/phase11b-production-validation.test.ts',
  'tests/phase13a-compact-log-and-qa-summary.test.ts',
  'tests/phase13b-production-lock.test.ts',
  'tests/phase13c-hook-director.test.ts',
  'tests/tomhung-music-release.test.ts',
  'tests/visual/hd2d.test.ts',
  'tests/visual/cinematic-editing.test.ts',
  'tests/visual/ep01-visual.test.ts',
  'tests/visual/clean-visual-standard.test.ts',
  'tests/audio/phase13b-sound-director-and-qa.test.ts',
];
const tests = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...testFiles], {
  cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
});
if (tests.error) throw tests.error;
const count = (key: string) => Number(tests.stdout.match(new RegExp(`^# ${key} (\\d+)$`, 'm'))?.[1] ?? 0);
const faultInjection = runAllFaultInjectionFixtures(root);
assert.equal(productionQaFingerprint(root), fingerprint, 'Runtime or tests changed during the verification run');
const regression = {
  passed: tests.status === 0 && count('pass') > 0 && count('fail') === 0,
  testFiles,
  pass: count('pass'),
  fail: count('fail'),
  skipped: count('skipped'),
};
const file = path.join(root, productionEvidencePath);
fs.mkdirSync(path.dirname(file), { recursive: true });
writeFileAtomic(path.join(path.dirname(file), 'regression.tap'), tests.stdout + tests.stderr);
writeFileAtomic(file, JSON.stringify({
  runtimeVersion: MOTION_RUNTIME_VERSION, fingerprint, executedAt: new Date().toISOString(), faultInjection, regression,
}, null, 2) + '\n');
console.log(JSON.stringify({ detectedFaults: faultInjection.detectedCount, regression, file }));
if (!faultInjection.passed || !regression.passed) process.exitCode = 1;
