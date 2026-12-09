import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { EpisodeOutlineSchema } from '../contracts/story-engine.schema.ts';
import {
  checkCharacterLockCompliance,
  extractEpisodeContextSlice,
  loadSeriesMemory,
  proposeIdea,
  promoteEpisodeToCanon,
} from '../src/story/series-memory.ts';
import { evaluateEpisodeOutline } from '../src/story/story-critic.ts';

const ROOT = process.cwd();

test('Phase 6A: Series Memory isolates unapprovedIdeas and slices only relevant canon context', async () => {
  const memory = await loadSeriesMemory(path.join(ROOT, 'projects/tomhung-series/series-memory.json'));
  assert.equal(memory.protagonist.characterId, 'tomhung-v1');
  assert.equal(memory.protagonist.voiceId, 'voice-tomhung');
  assert.ok(memory.unapprovedIdeas.some((idea) => idea.id === 'idea-gatec-ep01'));

  const slice = extractEpisodeContextSlice(memory, {
    episodeId: 'ep01-draft',
    locationIds: ['wayfarer-inn'],
    characterIds: ['tomhung-v1'],
    tags: ['compass', 'inn'],
  });

  assert.equal(slice.includesDraftIdeas, false);
  assert.equal(slice.relevantLocations.length, 1);
  assert.equal(slice.relevantLocations[0]?.id, 'wayfarer-inn');
  const serialized = JSON.stringify(slice);
  assert.equal(serialized.includes('idea-gatec-ep01'), false);
  assert.equal(serialized.includes('Vị khách cuối cùng của quán trọ'), false);

  const lockPass = checkCharacterLockCompliance(memory, {
    characterId: 'tomhung-v1',
    voiceId: 'voice-tomhung',
    narratorVoiceId: 'narrator-vi-cinematic',
  });
  assert.equal(lockPass.ok, true);

  const lockFail = checkCharacterLockCompliance(memory, {
    characterId: 'traveler',
    voiceId: 'narrator-vi-cinematic',
    narratorVoiceId: 'narrator-vi-cinematic',
  });
  assert.equal(lockFail.ok, false);
  assert.equal(lockFail.errors.length, 3);

  const withDraft = proposeIdea(memory, {
    id: 'idea-ep02-fog-bell',
    category: 'episode',
    title: 'Tháp chuông sương',
    pitch: 'Chuông đồng ngân không cần dây kéo.',
    proposedBy: 'unit-test',
    createdAt: '2026-12-09T15:00:00+07:00',
  });
  assert.equal(withDraft.unapprovedIdeas.length, memory.unapprovedIdeas.length + 1);

  const promoted = promoteEpisodeToCanon(
    withDraft,
    {
      episodeNumber: 1,
      episodeId: 'ep01-approved-test',
      title: 'Tập 1 đã duyệt',
      logline: 'TomHưng giải mã bí ẩn.',
      outcome: 'Thành công.',
      locationIds: ['wayfarer-inn'],
      characterIds: ['tomhung-v1'],
    },
    'idea-gatec-ep01',
  );
  assert.equal(promoted.previousEpisodes.some((ep) => ep.episodeId === 'ep01-approved-test'), true);
  assert.equal(promoted.unapprovedIdeas.some((idea) => idea.id === 'idea-gatec-ep01'), false);
});

test('Phase 6A: Deterministic Story Critic passes cohesive sample outline with pending human gate', async () => {
  const memory = await loadSeriesMemory(path.join(ROOT, 'projects/tomhung-series/series-memory.json'));
  const rawOutline = JSON.parse(
    await fs.readFile(path.join(ROOT, 'projects/tomhung-series/sample-outline-ep01.json'), 'utf8'),
  );
  const outline = EpisodeOutlineSchema.parse(rawOutline);

  const report = evaluateEpisodeOutline(outline, memory);
  assert.equal(report.deterministicStatus, 'PASS');
  assert.equal(report.humanApproval.status, 'pending');
  assert.ok(report.overallScore >= 8);
  assert.ok(report.criteria.every((c) => c.status === 'pass'));
});

test('Phase 6A: Story Critic catches weak hook, missing foreshadowing, flat conflict, and unlocked protagonist', async () => {
  const memory = await loadSeriesMemory(path.join(ROOT, 'projects/tomhung-series/series-memory.json'));
  const base = EpisodeOutlineSchema.parse(
    JSON.parse(
      await fs.readFile(path.join(ROOT, 'projects/tomhung-series/sample-outline-ep01.json'), 'utf8'),
    ),
  );

  const broken = structuredClone(base);
  broken.hook.hookWithinSeconds = 26;
  broken.protagonistId = 'traveler';
  broken.protagonistVoiceId = 'narrator-vi-cinematic';
  broken.setupPayoffs[0]!.foreshadowed = false;
  broken.setupPayoffs[1]!.foreshadowed = false;
  broken.beats.forEach((b) => {
    b.conflictTension = 4;
    b.propsUsed = [];
    b.spokenOrVoiceCount = 4;
  });

  const report = evaluateEpisodeOutline(broken, memory);
  assert.equal(report.deterministicStatus, 'FAIL');
  const byId = Object.fromEntries(report.criteria.map((c) => [c.id, c.status]));
  assert.equal(byId['hook-strength'], 'fail');
  assert.equal(byId['escalating-conflict'], 'fail');
  assert.equal(byId['twist-foreshadowing'], 'fail');
  assert.equal(byId['show-dont-tell'], 'fail');
  assert.equal(byId['character-lock-canon'], 'fail');
});
