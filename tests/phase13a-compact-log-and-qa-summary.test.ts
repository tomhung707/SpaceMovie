import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildCompactQaSummary, mapAudioQaStatusToVerdict } from '../src/production/pipeline.ts';
import { buildCinematicCaptionChunks } from '../src/audio/subtitles/stabilize.ts';

test('render-compact-log caps noisy Remotion stdout while writing 100% raw output to disk', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'compact-log-test-'));
  try {
    const fakeCli = path.join(tmpDir, 'fake-remotion.mjs');
    const diskLog = path.join(tmpDir, 'nested', 'render-preview.log');
    fs.writeFileSync(
      fakeCli,
      `
console.log('Bundling 50%');
console.log('Bundling 100%');
for (let i = 0; i <= 1500; i++) {
  console.log('Rendered ' + i + '/1500, time remaining: 1m 0s');
}
`,
      'utf8',
    );

    const res = spawnSync(
      process.execPath,
      [path.resolve('scripts/production/render-compact-log.mjs'), diskLog, fakeCli],
      { encoding: 'utf8' },
    );

    assert.equal(res.status, 0);
    assert.ok(res.stdout.includes('Bundling 100%'));
    assert.ok(res.stdout.includes('Rendered 25%'));
    assert.ok(res.stdout.includes('Rendered 100%'));
    assert.ok(res.stdout.length < 1024, `Expected compact stdout <1KB, got ${res.stdout.length}`);

    const raw = fs.readFileSync(diskLog, 'utf8');
    assert.ok(raw.includes('Rendered 753/1500'));
    assert.ok(raw.includes('Rendered 1500/1500'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('render-compact-log prints failing log tail on non-zero exit', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'compact-log-fail-'));
  try {
    const fakeCli = path.join(tmpDir, 'fail-remotion.mjs');
    const diskLog = path.join(tmpDir, 'render-fail.log');
    fs.writeFileSync(
      fakeCli,
      `
console.log('Bundling 100%');
console.error('Fatal frame decode error on frame 42');
process.exit(3);
`,
      'utf8',
    );

    const res = spawnSync(
      process.execPath,
      [path.resolve('scripts/production/render-compact-log.mjs'), diskLog, fakeCli],
      { encoding: 'utf8' },
    );

    assert.equal(res.status, 3);
    assert.ok(res.stderr.includes('Fatal frame decode error on frame 42'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('mapAudioQaStatusToVerdict and buildCompactQaSummary surface warnings honestly without masking', () => {
  assert.equal(mapAudioQaStatusToVerdict('pass'), 'AUDIO_QA_PASS');
  assert.equal(mapAudioQaStatusToVerdict('incomplete'), 'AUDIO_QA_INCOMPLETE');
  assert.equal(mapAudioQaStatusToVerdict('fail'), 'AUDIO_QA_FAIL');
  assert.equal(mapAudioQaStatusToVerdict(null), 'NOT_RUN');

  const summary = buildCompactQaSummary({
    spaceQa: {
      overallStatus: 'PASS_WITH_WARNINGS',
      automatedChecks: { overallStatus: 'PASS', checks: [{ id: 'caption-safe-zone', label: 'Safe zone', status: 'pass', details: [] }] },
      explainerChecks: [{ id: 'pacing-and-dead-air', label: 'Pacing', status: 'warn', details: ['Shot s04 exceeds 8.5s'] }],
    } as never,
    audioQa: {
      status: 'incomplete',
      details: ['ALIGNMENT_FALLBACK: 6 low-confidence'],
      loudness: { integratedLufs: -14.21 },
      minimumHeadroomDb: 20.995,
    },
    renderedMotionStatus: 'PASS',
    renderedVisualStatus: 'FAIL',
    unifiedQa: {
      overallStatus: 'FAIL', automatedStatus: 'FAIL',
      failedHardGates: ['L2-rendered-visual'], notRunGates: ['L10-regression'],
    },
    renderedMotionIssuesCount: 0,
    creativeQaStatus: 'PASS',
    creativeQaIssuesCount: 0,
    previewPath: 'out/demo/preview.mp4',
    contactSheetPath: 'out/demo/contact-sheet.webp',
    renderLogPath: 'out/demo/render-preview.log',
    bundleLitePath: 'out/review-bundles/demo-review-lite.zip',
  });

  assert.equal(summary.spaceQaStatus, 'PASS_WITH_WARNINGS');
  assert.equal(summary.overallQaStatus, 'FAIL');
  assert.equal(summary.renderedVisualQaStatus, 'FAIL');
  assert.deepEqual(summary.failedHardGates, ['L2-rendered-visual']);
  assert.equal(summary.spaceQaWarnings.length, 1);
  assert.equal(summary.spaceQaWarnings[0].id, 'pacing-and-dead-air');
  assert.equal(summary.audioQaVerdict, 'AUDIO_QA_INCOMPLETE');
  assert.equal(summary.audioLoudnessLufs, -14.21);
  assert.equal(summary.audioHeadroomDb, 20.995);
});

test('portrait phrase captions split a long opening page at measured boundaries', () => {
  const tokens = [
    { text: ' Mặt Trời', startMs: 60, endMs: 280 },
    { text: ' chiếm', startMs: 280, endMs: 480 },
    { text: ' hơn chín mươi', startMs: 480, endMs: 740 },
    { text: ' chín phần trăm', startMs: 740, endMs: 1_110 },
  ];
  assert.deepEqual(buildCinematicCaptionChunks(tokens, 34), [
    { text: 'Mặt Trời chiếm hơn chín mươi', startMs: 60, endMs: 740 },
    { text: 'chín phần trăm', startMs: 740, endMs: 1_110 },
  ]);
});
