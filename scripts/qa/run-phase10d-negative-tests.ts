import fs from 'node:fs';
import path from 'node:path';
import { runPhase10dNegativeTestSuite } from '../../src/qa/phase10d-negative-tests.ts';

const outPath = path.resolve(process.cwd(), 'out/phase10d-qa/negative-test-report.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const report = runPhase10dNegativeTestSuite(process.cwd());
fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ totalFixtures: report.totalFixtures, detectedCount: report.detectedCount, passed: report.passed }, null, 2));
if (!report.passed) {
  console.error(report.cases.filter((c) => !c.passed));
  process.exit(1);
}
