import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AudioRegistrySchema } from '../contracts/registry.schema.ts';
import { hashFileIfExists } from '../src/production/checkpoint.ts';
import { assertReleaseMusic, musicReleaseReadiness, recordMusicMix, recordMusicPreview } from '../src/production/music-license.ts';
import { buildPublicReleasePackage, initProject, preflightProject, resolveDeliveryDir } from '../src/production/pipeline.ts';
import { assertCurrentPreviewQa, writePreviewQaEvidence } from '../src/production/preview-evidence.ts';

test('private review survives unknown rights while master and public packaging require a current, licensed mix', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tomhung-music-gate-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const project = 'projects/music-gate-short';
  initProject({ root, projectDir: project, topic: 'Vì sao bầu trời đêm tối?' });
  const id = 'music-gate-short';
  const out = path.join(root, 'out', id);
  const media = path.join(root, 'public', 'bgm');
  fs.mkdirSync(out, { recursive: true });
  fs.mkdirSync(media, { recursive: true });
  fs.mkdirSync(path.join(root, 'assets'), { recursive: true });
  const originalRegistry = JSON.parse(fs.readFileSync('assets/audio.registry.json', 'utf8'));
  const scoreFile = path.join(media, 'tomhung-nebula-reverie.wav');
  fs.writeFileSync(scoreFile, 'verified fixture bytes');
  const released = originalRegistry.bgm.find(({ id }: { id: string }) => id === 'tomhung-nebula-reverie');
  released.sha256 = hashFileIfExists(scoreFile);
  fs.writeFileSync(path.join(root, 'assets/audio.registry.json'), JSON.stringify(originalRegistry));
  fs.copyFileSync('assets/visual.registry.json', path.join(root, 'assets/visual.registry.json'));
  const registry = AudioRegistrySchema.parse(originalRegistry);
  const wave = path.join(root, 'public', 'audio', id, 'master.wav');
  fs.mkdirSync(path.dirname(wave), { recursive: true });
  fs.writeFileSync(wave, 'fixture mix');
  const preview = path.join(out, 'preview.mp4');
  fs.writeFileSync(preview, 'fixture preview');
  const timeline = path.join(out, 'timeline.json');
  const writeScore = (assetId: string) => fs.writeFileSync(timeline, JSON.stringify({ scoreSpans: [{ assetId, volume: .2 }] }));
  const check = () => musicReleaseReadiness(root, out, wave, preview, registry);

  writeScore('tomhung-quirky-cosmic-bgm');
  recordMusicMix(root, out, wave, registry);
  recordMusicPreview(root, out, wave, preview, registry);
  assert.equal(check().status, 'FAIL');
  assert.equal(check().privateReviewAllowed, true);
  assert.throws(() => assertReleaseMusic(check()), /MUSIC_LICENSE_UNVERIFIED/);
  assert.throws(() => buildPublicReleasePackage({ root, projectDir: project }), /MUSIC_LICENSE_UNVERIFIED/);
  assert.equal(fs.existsSync(path.join(resolveDeliveryDir(root, id), 'public-release')), false);
  const preflight = preflightProject({ root, projectDir: project, forMaster: true });
  assert.ok(preflight.errors.some((error) => error.includes('MUSIC_LICENSE_UNVERIFIED')));

  writeScore('tomhung-nebula-reverie');
  assert.equal(check().status, 'NOT_RUN');
  recordMusicMix(root, out, wave, registry);
  recordMusicPreview(root, out, wave, preview, registry);
  assert.equal(check().status, 'PASS');
  recordMusicMix(root, out, wave, registry);
  assert.equal(check().status, 'PASS', 'An identical remix keeps the current preview evidence.');
  assert.throws(() => buildPublicReleasePackage({ root, projectDir: project }), /humanApproval status is "pending"/);
  fs.appendFileSync(preview, 'new video');
  assert.equal(check().status, 'NOT_RUN');
  fs.appendFileSync(scoreFile, 'different score bytes');
  assert.match(check().errors[0], /MUSIC_LICENSE_CHECKSUM_MISMATCH/);
});

test('the QA bundle cannot be carried to another preview, mix or altered report', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tomhung-preview-gate-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const files = ['brief.json', 'timeline.json', 'preview.mp4', 'master.wav', 'rendered-visual-qa.json',
    'rendered-motion-qa.json', 'audio-qa-report.json', 'audio-qa-v2-report.json', 'hook-qa-report.json'];
  for (const file of files) fs.writeFileSync(path.join(root, file), 'fixture-v1');
  fs.writeFileSync(path.join(root, 'unified-qa-report.json'),
    JSON.stringify({ automatedStatus: 'PASS_WITH_WARNINGS', failedHardGates: [], notRunGates: [] }));
  const preview = path.join(root, 'preview.mp4');
  const mix = path.join(root, 'master.wav');
  const check = () => assertCurrentPreviewQa(root, root, preview, mix, true);
  writePreviewQaEvidence(root, root, preview, mix, true);
  assert.doesNotThrow(check);
  for (const file of ['preview.mp4', 'master.wav', 'audio-qa-v2-report.json', 'hook-qa-report.json']) {
    fs.writeFileSync(path.join(root, file), 'fixture-v2');
    assert.throws(check, /stale or incomplete/);
    fs.writeFileSync(path.join(root, file), 'fixture-v1');
  }
});
