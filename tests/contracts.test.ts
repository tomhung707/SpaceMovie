import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AudioRegistrySchema,
  BriefSchema,
  VisualRegistrySchema,
  validateProjectAssets,
} from '../contracts/index.ts';

function readJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

const demoBrief = BriefSchema.parse(readJson('projects/demo/brief.json'));
const visualRegistry = VisualRegistrySchema.parse(readJson('assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(readJson('assets/audio.registry.json'));

test('demo brief and split asset registries validate cleanly', () => {
  const report = validateProjectAssets(demoBrief, visualRegistry, audioRegistry);
  assert.equal(report.ok, true);
  assert.deepEqual(report.missingAssets, []);
  assert.deepEqual(report.licenseIssues, []);
});

test('rejects duplicate shot id and out-of-bounds event', () => {
  const badEvent = structuredClone(demoBrief);
  badEvent.shots[0].events = [{ type: 'success', frame: 120 }];
  assert.equal(BriefSchema.safeParse(badEvent).success, false);

  const dupShot = structuredClone(demoBrief);
  dupShot.shots[1].id = dupShot.shots[0].id;
  assert.equal(BriefSchema.safeParse(dupShot).success, false);
});

test('missing-asset report identifies missing character, style, and disallowed license', () => {
  const brokenBrief = structuredClone(demoBrief);
  brokenBrief.style = 'nonexistent-style';
  brokenBrief.shots[0].character = 'unknown-char';

  const brokenAudio = structuredClone(audioRegistry);
  brokenAudio.sfx[0].license = 'CC-BY-NC-4.0';

  const report = validateProjectAssets(brokenBrief, visualRegistry, brokenAudio);
  assert.equal(report.ok, false);
  assert.ok(report.missingAssets.some((m) => m.kind === 'style' && m.id === 'nonexistent-style'));
  assert.ok(report.missingAssets.some((m) => m.kind === 'character' && m.id === 'unknown-char'));
  assert.ok(report.licenseIssues.some((issue) => issue.includes('footstep')));
});
