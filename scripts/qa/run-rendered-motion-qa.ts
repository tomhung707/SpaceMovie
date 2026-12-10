import fs from 'node:fs';
import path from 'node:path';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { runRenderedMotionQa } from '../../src/qa/rendered-motion-qa.ts';

const [, , timelinePath, videoPath, outDir, sampleFpsArg] = process.argv;
if (!timelinePath || !videoPath || !outDir) {
  console.error('Usage: node scripts/qa/run-rendered-motion-qa.ts <timeline.json> <video.mp4> <outDir> [sampleFps]');
  process.exit(2);
}

const timeline = JSON.parse(fs.readFileSync(path.resolve(timelinePath), 'utf8')) as CompiledTimeline;
const sampleFps = sampleFpsArg ? Number(sampleFpsArg) : 6;
const res = runRenderedMotionQa({
  timeline,
  videoPath: path.resolve(videoPath),
  outDir: path.resolve(outDir),
  sampleFps,
});

console.log(JSON.stringify({
  briefId: res.report.briefId,
  status: res.report.status,
  errorCodes: res.report.errorCodes,
  metrics: res.report.metrics,
  qaReportPath: res.qaReportPath,
}, null, 2));
