import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { auditLevel6Audio, buildLevel6AudioAuditInput } from '../../src/audio/audio-qa.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { formatAudioReport, mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { exportSubtitles } from '../../src/audio/subtitles/export.ts';

const { positionals: [timelineFile, output, ...extra], values } = parseArgs({
  allowPositionals: true,
  options: {
    aac: { type: 'string' }, video: { type: 'string' }, stems: { type: 'string' }, subtitles: { type: 'string' },
    manifest: { type: 'string' }, 'repeat-mix': { type: 'string' },
  },
});
const extension = (filename: string) => path.extname(filename).toLowerCase();
const repeatMixPath = values['repeat-mix'];
if (!timelineFile || !output || extra.length || extension(output) !== '.wav' ||
    (values.aac && extension(values.aac) !== (values.video ? '.mp4' : '.m4a')) ||
    (repeatMixPath && extension(repeatMixPath) !== '.wav')) {
  throw new Error('Usage: node scripts/audio/mix-cinematic.ts <timeline.json> <output.wav> [--aac delivery.m4a|delivery.mp4] [--video preview.mp4] [--stems directory] [--subtitles output-base] [--manifest vo.manifest.json] [--repeat-mix previous.wav]');
}
const timeline = CompiledTimelineSchema.parse(JSON.parse(await fs.readFile(timelineFile, 'utf8')));
const registry = CinematicAudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const manifest = values.manifest ? VoManifestSchema.parse(JSON.parse(await fs.readFile(values.manifest, 'utf8'))) : undefined;
const publicDir = path.join(root, 'public');
const result = await mixCinematic({
  timeline, registry, publicDir, output,
  encodedOutput: values.aac, video: values.video, stemsDir: values.stems,
});
const subtitles = values.subtitles && await exportSubtitles(timeline, values.subtitles);
const level6 = manifest || repeatMixPath ? await auditLevel6Audio(buildLevel6AudioAuditInput({
  masterPath: output, repeatMixPath, stemsDir: values.stems, manifest, publicDir, timeline, registry,
})) : undefined;
console.log(JSON.stringify({ ...result, subtitles, level6 }, formatAudioReport, 2));
