import assert from 'node:assert/strict';
import test from 'node:test';
import { runPhase10dNegativeTestSuite } from '../src/qa/phase10d-negative-tests.ts';

test('Phase 10D Semantic Visual QA catches all 8 mandatory negative cases', () => {
  const report = runPhase10dNegativeTestSuite(process.cwd());
  for (const c of report.cases) {
    assert.ok(
      c.passed,
      `Expected negative fixture ${c.id} to detect ${c.expectedErrorCode}, got [${c.detectedCodes.join(', ')}]`,
    );
  }
  assert.equal(report.detectedCount, 8);
  assert.equal(report.passed, true);
});
