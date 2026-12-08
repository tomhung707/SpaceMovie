import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AudioRegistrySchema,
  BriefSchema,
  VisualRegistrySchema,
} from '../contracts/index.ts';
import { generateProductionBrief } from '../src/brief/brief-generator.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { formatQaReportMarkdown, runProjectQa } from '../src/qa/qa-runner.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

function readJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

const visualRegistry = VisualRegistrySchema.parse(readJson('assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(readJson('assets/audio.registry.json'));

test('QA harness passes on 12s demo and 60s generated short (with synthetic timing warning)', () => {
  const demoBrief = BriefSchema.parse(readJson('projects/demo/brief.json'));
  const demoSb = buildStoryboard(demoBrief);
  const demoTl = compileTimeline(demoSb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const demoQa = runProjectQa({
    brief: demoBrief,
    storyboard: demoSb,
    timeline: demoTl,
    visualRegistry,
    audioRegistry,
    compileTimeMs: 4.2,
  });
  assert.equal(demoQa.overallStatus, 'PASS_WITH_WARNINGS');
  assert.equal(demoQa.checks.some((c) => c.status === 'fail'), false);
  assert.match(formatQaReportMarkdown(demoQa), /QA & Benchmark Report/);

  const gen60 = generateProductionBrief(
    readJson('fixtures/brief/sample-60s-prompt-input.json'),
    { visualRegistry, audioRegistry },
  );
  const tl60 = compileTimeline(gen60.storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const qa60 = runProjectQa({
    brief: gen60.brief,
    storyboard: gen60.storyboard,
    timeline: tl60,
    visualRegistry,
    audioRegistry,
  });
  assert.equal(qa60.overallStatus, 'PASS_WITH_WARNINGS');
  assert.equal(qa60.benchmarks.shotCount, 10);
});

test('QA harness flags missing assets, low caption contrast, and out-of-bounds SFX', () => {
  const demoBrief = BriefSchema.parse(readJson('projects/demo/brief.json'));
  const demoSb = buildStoryboard(demoBrief);
  const demoTl = compileTimeline(demoSb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  const brokenBrief = structuredClone(demoBrief);
  brokenBrief.shots[0].character = 'ghost-char';

  const brokenTl = structuredClone(demoTl);
  brokenTl.captionStyle.outline = '#FFFFFF';
  brokenTl.captionStyle.color = '#FAFAFA';
  brokenTl.sfxCues[0].globalFrame = 9999;

  const report = runProjectQa({
    brief: brokenBrief,
    storyboard: demoSb,
    timeline: brokenTl,
    visualRegistry,
    audioRegistry,
  });
  assert.equal(report.overallStatus, 'FAIL');
  assert.equal(report.checks.find((c) => c.id === 'assets-and-licenses')?.status, 'fail');
  assert.equal(report.checks.find((c) => c.id === 'caption-safe-zone')?.status, 'fail');
  assert.equal(report.checks.find((c) => c.id === 'sfx-timing')?.status, 'fail');
});
