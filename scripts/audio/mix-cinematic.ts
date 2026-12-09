import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { formatAudioReport, mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { exportSubtitles } from '../../src/audio/subtitles/export.ts';

const { positionals: [timelineFile, output, ...extra], values } = parseArgs({
  allowPositionals: true,
  options: { aac: { type: 'string' }, video: { type: 'string' }, stems: { type: 'string' }, subtitles: { type: 'string' } },
});
const extension = (filename: string) => path.extname(filename).toLowerCase();
if (!timelineFile || !output || extra.length || extension(output) !== '.wav' ||
    (values.aac && extension(values.aac) !== (values.video ? '.mp4' : '.m4a'))) {
  throw new Error('Usage: node scripts/audio/mix-cinematic.ts <timeline.json> <output.wav> [--aac delivery.m4a|delivery.mp4] [--video preview.mp4] [--stems directory] [--subtitles output-base]');
}
const timeline = CompiledTimelineSchema.parse(JSON.parse(await fs.readFile(timelineFile, 'utf8')));
const registry = CinematicAudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const result = await mixCinematic({
  timeline, registry, publicDir: path.join(root, 'public'), output,
  encodedOutput: values.aac, video: values.video, stemsDir: values.stems,
});
const subtitles = values.subtitles && await exportSubtitles(timeline, values.subtitles);
console.log(JSON.stringify({ ...result, subtitles }, formatAudioReport, 2));
