import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { buildCinematicPlan, cinematicTracks, publicAudioPath } from '../../src/audio/mix/cinematic.ts';
import { measureLoopSeam, verifyMasterQc } from '../../src/audio/mix/master-qc.ts';
import { formatAudioReport } from '../../src/audio/mix/render-cinematic.ts';

const { positionals: [timelineFile, master, encoded, ...extra], values } = parseArgs({
  allowPositionals: true,
  options: { 'require-video': { type: 'boolean' } },
});
if (!timelineFile || !master || !encoded || extra.length) {
  throw new Error('Usage: node scripts/audio/verify-master-qc.ts <timeline.json> <master.wav> <delivery.m4a|delivery.mp4> [--require-video]');
}
const timeline = CompiledTimelineSchema.parse(JSON.parse(await fs.readFile(timelineFile, 'utf8')));
const registry = AudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const publicDir = path.join(root, 'public');
const plan = buildCinematicPlan(timeline, registry, publicDir);
const allowance = cinematicTracks.every((track) => plan.tracks[track].every((clip) => clip.gain === 0));
const loops = [...registry.ambience, ...registry.bgm].filter((asset) => asset.loopable);
const seam = await Promise.all(loops.map(async (asset) => ({
  id: asset.id, ...await measureLoopSeam(publicAudioPath(publicDir, asset.path)),
})));
const qc = verifyMasterQc({
  master, encoded, totalFrames: timeline.totalFrames, fps: timeline.fps,
  allowSilence: allowance, expectVideo: values['require-video'],
});
const pass = qc.pass && seam.every((report) => report.pass);
console.log(JSON.stringify({ ...qc, seam, pass }, formatAudioReport, 2));
if (!pass) process.exitCode = 1;
