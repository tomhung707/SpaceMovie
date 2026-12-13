import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { runAudioQaV2 } from '../../src/audio/audio-qa-v2.ts';
import { auditLevel6Audio, buildLevel6AudioAuditInput } from '../../src/audio/audio-qa.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { formatAudioReport, mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import type { DirectedAudioEvent, MusicSegment } from '../../src/audio/sound-director.ts';
import { exportSubtitles } from '../../src/audio/subtitles/export.ts';

const { positionals: [timelineFile, output, ...extra], values } = parseArgs({
  allowPositionals: true,
  options: {
    aac: { type: 'string' }, video: { type: 'string' }, stems: { type: 'string' }, subtitles: { type: 'string' },
    manifest: { type: 'string' }, 'repeat-mix': { type: 'string' }, 'native-donor-stems': { type: 'boolean' },
    'sfx-timeline': { type: 'string' }, 'audio-qa-v2': { type: 'string' },
  },
});
const extension = (filename: string) => path.extname(filename).toLowerCase();
const repeatMixPath = values['repeat-mix'];
if (!timelineFile || !output || extra.length || extension(output) !== '.wav' ||
    (values.aac && extension(values.aac) !== (values.video ? '.mp4' : '.m4a')) ||
    (repeatMixPath && extension(repeatMixPath) !== '.wav')) {
  throw new Error('Usage: node scripts/audio/mix-cinematic.ts <timeline.json> <output.wav> [--aac delivery.m4a|delivery.mp4] [--video preview.mp4] [--stems directory] [--subtitles output-base] [--manifest vo.manifest.json] [--repeat-mix previous.wav] [--sfx-timeline path] [--audio-qa-v2 path]');
}
const rawRegistry = JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8'));
const timeline = CompiledTimelineSchema.parse(JSON.parse(await fs.readFile(timelineFile, 'utf8')));
const registry = CinematicAudioRegistrySchema.parse(rawRegistry);
const audioRegistry = AudioRegistrySchema.parse(rawRegistry);
const manifest = values.manifest ? VoManifestSchema.parse(JSON.parse(await fs.readFile(values.manifest, 'utf8'))) : undefined;
const publicDir = path.join(root, 'public');
const result = await mixCinematic({
  timeline, registry, publicDir, output,
  encodedOutput: values.aac, video: values.video, stemsDir: values.stems,
  nativeDonorStems: values['native-donor-stems'],
});
const subtitles = values.subtitles && await exportSubtitles(timeline, values.subtitles);
const level6 = manifest || repeatMixPath ? await auditLevel6Audio(buildLevel6AudioAuditInput({
  masterPath: output, repeatMixPath, stemsDir: values.stems, manifest, publicDir, timeline, registry,
})) : undefined;

let audioQaV2;
if (values['audio-qa-v2'] && values.stems) {
  let sfxTimeline: DirectedAudioEvent[] = [];
  let musicArc: MusicSegment[] = [];
  const sfxTimelinePath = values['sfx-timeline'];
  if (sfxTimelinePath) {
    try {
      const parsed = JSON.parse(await fs.readFile(sfxTimelinePath, 'utf8')) as {
        sfxTimeline?: DirectedAudioEvent[];
        musicArc?: MusicSegment[];
      };
      sfxTimeline = parsed.sfxTimeline ?? [];
      musicArc = parsed.musicArc ?? [];
    } catch {
      // Fallback to compiled timeline spans below
    }
  }
  if (!sfxTimeline.length) {
    sfxTimeline = timeline.sfxCues.map((cue) => ({
      id: cue.id,
      shotId: cue.shotId,
      globalFrame: cue.globalFrame,
      timeSec: Number((cue.globalFrame / timeline.fps).toFixed(2)),
      category: cue.source === 'motion-contact' ? 'character' : 'foreground',
      assetId: cue.sfxAssetId,
      semanticTrigger: cue.type,
      pan: cue.spatial?.pan ?? 0,
      volume: cue.volume,
      source: 'authored',
    }));
  }
  if (!musicArc.length) {
    musicArc = (timeline.scoreSpans ?? []).map((sp) => ({
      shotId: sp.id,
      section: 'explanation',
      assetId: sp.assetId,
      volume: sp.volume,
      startSec: Number((sp.globalStartFrame / timeline.fps).toFixed(2)),
      endSec: Number((sp.globalEndFrame / timeline.fps).toFixed(2)),
    }));
  }
  const alignmentStatus =
    level6?.status === 'pass'
      ? 'AUDIO_QA_PASS'
      : level6?.status === 'incomplete'
        ? 'AUDIO_QA_INCOMPLETE'
        : level6?.status === 'fail'
          ? 'AUDIO_QA_FAIL'
          : 'NOT_RUN';
  const preset = timeline.rhythmicAudio?.audioMixPreset ?? 'cinematic-balanced';
  const masteringPreset = timeline.rhythmicAudio?.masteringPreset ?? 'shorts-14lufs';
  audioQaV2 = await runAudioQaV2({
    masterPath: output,
    stemsDir: values.stems,
    sfxTimeline,
    musicArc,
    registry: audioRegistry,
    preset,
    masteringPreset,
    alignmentStatus,
    durationSec: Number((timeline.totalFrames / timeline.fps).toFixed(2)),
    masteringGainDb: result.masteringGainDb,
    allowIntentionalSilence: preset === 'original-soft' && musicArc.length === 0,
  });
  await fs.mkdir(path.dirname(values['audio-qa-v2']), { recursive: true });
  await fs.writeFile(values['audio-qa-v2'], `${JSON.stringify(audioQaV2, null, 2)}\n`, 'utf8');
}

console.log(JSON.stringify({ ...result, subtitles, level6, ...(audioQaV2 ? { audioQaV2 } : {}) }, formatAudioReport, 2));
