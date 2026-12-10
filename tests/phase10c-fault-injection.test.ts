import assert from 'node:assert/strict';
import test from 'node:test';
import { runAllFaultInjectionFixtures } from '../src/qa/fault-injection.ts';
import { requiredVietnameseDwellSec, rollupUnifiedQaStatus } from '../src/qa/unified-qa.ts';

test('Phase 10C Unified QA counts both main text and subtext and never masks a hard-gate FAIL', () => {
  assert.equal(
    requiredVietnameseDwellSec('Nhật hoa Mặt Trời', 'Chuyển cảnh iris portal liên tục'),
    3.41,
  );
  const rolled = rollupUnifiedQaStatus(
    [
      { id: 'L1', label: 'L1', hardGate: true, status: 'FAIL', details: ['Short dwell'] },
      { id: 'L2', label: 'L2', hardGate: true, status: 'PASS', details: ['OK'] },
    ],
    { requireHumanApproval: true },
  );
  assert.equal(rolled.automatedStatus, 'FAIL');
  assert.equal(rolled.overallStatus, 'FAIL');

  const notRun = rollupUnifiedQaStatus(
    [
      { id: 'L1', label: 'L1', hardGate: true, status: 'PASS', details: [] },
      { id: 'L2', label: 'L2', hardGate: true, status: 'NOT_RUN', details: [] },
    ],
    { requireHumanApproval: true },
  );
  assert.equal(notRun.overallStatus, 'NOT_RUN');
});

test('Phase 10C Level 9 Fault Injection detects all 15 mandatory failure fixtures cleanly', () => {
  const report = runAllFaultInjectionFixtures(process.cwd());
  assert.equal(report.totalFixtures, 15);
  for (const res of report.results) {
    assert.equal(
      res.detected,
      true,
      `Fault fixture ${res.id} (${res.name}) failed to detect ${res.expectedErrorCode}; got ${JSON.stringify(res.actualErrorCodes)} | ${res.detail}`,
    );
  }
  assert.equal(report.passed, true);
});
