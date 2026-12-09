import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { cinematicTracks, publicAudioPath } from '../../src/audio/mix/cinematic.ts';
import { measureLoopSeam, verifyMasterQc } from '../../src/audio/mix/master-qc.ts';
import { buildAvailableCinematicPlan, formatAudioReport } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';

const { positionals: [timelineFile, master, encoded, ...extra], values } = parseArgs({
  allowPositionals: true,
  options: { 'require-video': { type: 'boolean' } },
});
if (!timelineFile || !master || !encoded || extra.length) {
  throw new Error('Usage: node scripts/audio/verify-master-qc.ts <timeline.json> <master.wav> <delivery.m4a|delivery.mp4> [--require-video]');
}
const timeline = CompiledTimelineSchema.parse(JSON.parse(await fs.readFile(timelineFile, 'utf8')));
const registry = CinematicAudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const publicDir = path.join(root, 'public');
const plan = await buildAvailableCinematicPlan(timeline, registry, publicDir);
const allowance = cinematicTracks.every((track) => plan.tracks[track].every((clip) => clip.gain === 0));
const loops = [...registry.ambience, ...registry.bgm].filter((asset) => asset.loopable);
const loopReports = await Promise.all(loops.map(async (asset) => {
  const filename = publicAudioPath(publicDir, asset.path);
  try {
    return { id: asset.id, ...await measureLoopSeam(filename) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' &&
        asset.path.startsWith('audio/phase6b/') && !plan.loops.includes(filename)) return { id: asset.id };
    throw error;
  }
}));
const seam = loopReports.filter((report) => 'pass' in report);
const unavailableLoops = loopReports.filter((report) => !('pass' in report)).map(({ id }) => id);
const qc = verifyMasterQc({
  master, encoded, totalFrames: timeline.totalFrames, fps: timeline.fps,
  allowSilence: allowance, expectVideo: values['require-video'],
});
const pass = qc.pass && seam.every((report) => report.pass);
console.log(JSON.stringify({ ...qc, seam, unavailableLoops, unavailableVariants: plan.unavailableVariants, pass }, formatAudioReport, 2));
if (!pass) process.exitCode = 1;
