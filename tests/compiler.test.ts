import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AudioRegistrySchema,
  BriefSchema,
  CompiledTimelineSchema,
  VisualRegistrySchema,
  VoManifestSchema,
} from '../contracts/index.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import {
  activeShotFromTimeline,
  compileTimeline,
} from '../src/compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

function readJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

const demoBrief = BriefSchema.parse(readJson('projects/demo/brief.json'));
const visualRegistry = VisualRegistrySchema.parse(readJson('assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(readJson('assets/audio.registry.json'));
const voManifest = VoManifestSchema.parse(
  readJson('fixtures/audio/demo-vo-manifest.fixture.json'),
);

test('demo brief compiles to exact 360 frames and cut boundaries', () => {
  const sb = buildStoryboard(demoBrief);
  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  assert.equal(tl.totalFrames, 360);
  assert.equal(tl.timingSource, 'synthetic');
  assert.equal(activeShotFromTimeline(tl, 119).shot.id, 's01');
  assert.equal(activeShotFromTimeline(tl, 120).shot.id, 's02');
  assert.equal(activeShotFromTimeline(tl, 120).localFrame, 0);
  assert.equal(activeShotFromTimeline(tl, 240).shot.id, 's03');
  assert.equal(tl.sfxCues.length, 5);
});

test('aligned-vo mode uses authoritative audio duration instead of manual frames', () => {
  const voBrief = structuredClone(demoBrief);
  voBrief.timingSource = 'aligned-vo';
  for (const shot of voBrief.shots) {
    shot.durationFrames = 999; // manual value should be ignored in favor of VO durationMs
    shot.caption = [];
    shot.events = [];
  }

  assert.throws(() => buildStoryboard(voBrief), /no VoManifest/i);

  const sb = buildStoryboard(voBrief, voManifest);
  assert.equal(sb.shots[0].durationSource, 'audio-vo');
  assert.equal(sb.shots[0].durationFrames, 66); // ceil(2200ms * 30 / 1000)
  assert.equal(sb.shots[1].durationFrames, 63); // ceil(2100ms * 30 / 1000)
  assert.equal(sb.shots[2].durationFrames, 72); // ceil(2400ms * 30 / 1000)

  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  assert.equal(tl.totalFrames, 201);
  assert.equal(tl.voSpans.length, 3);
  assert.equal(tl.timingSource, 'aligned-vo');
});

test('transition overlap shifts global shot frames and validates bounds', () => {
  const overlapBrief = structuredClone(demoBrief);
  overlapBrief.shots[1].transitionIn = { type: 'fade', overlapFrames: 15 };
  const sb = buildStoryboard(overlapBrief);
  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  assert.equal(tl.shots[1].globalStartFrame, 105);
  assert.equal(tl.totalFrames, 345);
  assert.equal(CompiledTimelineSchema.safeParse(tl).success, true);

  const invalidOverlap = structuredClone(tl);
  invalidOverlap.shots[1].transitionIn.overlapFrames = 120;
  assert.equal(CompiledTimelineSchema.safeParse(invalidOverlap).success, false);
});
