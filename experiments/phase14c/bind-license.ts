import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { evaluateHookPlan, readHookPlan } from '../../src/production/hook-director.ts';
import { musicReleaseReadiness, recordMusicPreview } from '../../src/production/music-license.ts';

const [projectId, preview] = process.argv.slice(2);
const root = process.cwd();
assert.ok(projectId.startsWith('cosmic-phase14c-'));
const donor = path.join(root, 'out', projectId);
const project = path.join(root, 'projects', projectId);
const mixedWav = path.join(root, 'public', 'audio', projectId, 'master.wav');
const mixedAac = path.join(donor, 'master-audio.m4a');
const registry = AudioRegistrySchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'assets', 'audio.registry.json'), 'utf8')));
const audioHash = (file: string) => execFileSync('ffmpeg', ['-v', 'error', '-nostdin', '-i', file, '-map', '0:a:0',
  '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-'], {encoding: 'utf8', timeout: 30_000}).trim();
const payload = audioHash(preview);
assert.equal(payload, audioHash(mixedAac), 'Preview AAC differs from the locked mix');
recordMusicPreview(root, donor, mixedWav, preview, registry);
const gate = musicReleaseReadiness(root, donor, mixedWav, preview, registry);
assert.equal(gate.status, 'PASS');
assert.deepEqual(gate.licenses.assets.map(a => a.id), ['tomhung-nebula-reverie']);
const hookPlan = readHookPlan(project);
assert.ok(hookPlan);
const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(project, 'brief.json'), 'utf8')));
const timeline = CompiledTimelineSchema.parse(JSON.parse(fs.readFileSync(path.join(donor, 'timeline.json'), 'utf8')));
const claims = JSON.parse(fs.readFileSync(path.join(project, 'claim-ledger.json'), 'utf8')) as {claims: {id: string; shotIds: string[]}[]};
const hookQa = evaluateHookPlan({plan:hookPlan,brief,timeline,
  payoffClaimIds:claims.claims.filter(c=>c.shotIds.includes(hookPlan.payoffShotId)).map(c=>c.id)});
console.log(JSON.stringify({ ...gate, previewAac: payload, compiledHookQa:hookQa }, null, 2));
