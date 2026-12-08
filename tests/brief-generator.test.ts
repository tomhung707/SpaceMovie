import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AudioRegistrySchema,
  BriefSchema,
  CompiledTimelineSchema,
  StoryboardSchema,
  VisualRegistrySchema,
} from '../contracts/index.ts';
import { generateProductionBrief } from '../src/brief/brief-generator.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

function readJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

test('60s LLM brief prompt fixture produces valid ~60s brief, storyboard, and compiled timeline', () => {
  const visualRegistry = VisualRegistrySchema.parse(readJson('assets/visual.registry.json'));
  const audioRegistry = AudioRegistrySchema.parse(readJson('assets/audio.registry.json'));
  const promptInput = readJson('fixtures/brief/sample-60s-prompt-input.json');

  const result = generateProductionBrief(promptInput, {
    visualRegistry,
    audioRegistry,
  });

  assert.equal(BriefSchema.safeParse(result.brief).success, true);
  assert.equal(StoryboardSchema.safeParse(result.storyboard).success, true);
  assert.equal(result.assetReport.ok, true);
  assert.equal(result.brief.timingSource, 'synthetic');
  assert.ok(
    result.estimatedDurationSec >= 58 && result.estimatedDurationSec <= 62,
    `Expected ~60s duration, got ${result.estimatedDurationSec}s`,
  );

  const timeline = compileTimeline(result.storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  assert.equal(CompiledTimelineSchema.safeParse(timeline).success, true);
  assert.ok(timeline.sfxCues.length >= 4);
});
