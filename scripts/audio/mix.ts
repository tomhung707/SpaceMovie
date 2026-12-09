import fs from 'node:fs/promises';
import path from 'node:path';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { root, temporaryAudioDir, writeAtomic } from '../../src/audio/local-runtime.ts';
import { computeDuckingGain } from '../../src/audio/mix/ducking.ts';
import { ffmpeg, loudnessTarget, measureLoudness, verifyLoudness } from '../../src/audio/mix/ffmpeg.ts';

const [timelineFile, output, bgmId] = process.argv.slice(2);
if (!timelineFile || !output || path.extname(output).toLowerCase() !== '.wav') {
  throw new Error('Usage: node scripts/audio/mix.ts <timeline.json> <output.wav> [registered-bgm-id]');
}
const timeline = CompiledTimelineSchema.parse(JSON.parse(await fs.readFile(timelineFile, 'utf8')));
const registry = AudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const bgm = registry.bgm.find((asset) => asset.id === bgmId);
if (bgmId && !bgm) throw new Error(`Unregistered BGM: ${bgmId}`);
const sfxById = new Map(registry.sfx.map((asset) => [asset.id, asset]));
const samplesPerFrame = 48000 / timeline.fps;
const trackSamples = timeline.totalFrames * samplesPerFrame;
const inputs = ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo'];
const filters: string[] = [];
const voiceTracks = ['silence'];
const effectTracks: string[] = [];
filters.push(`[0:a]atrim=end_sample=${trackSamples}[silence]`);
let inputIndex = 0;

function addTrack(relativePath: string, startFrame: number, frames: number, volume: number, loop = false) {
  const publicDir = path.join(root, 'public');
  const filename = path.resolve(publicDir, relativePath);
  if (!filename.startsWith(`${publicDir}${path.sep}`)) throw new Error(`Expected path inside public/: ${relativePath}`);
  if (loop) inputs.push('-stream_loop', '-1');
  inputs.push('-i', filename);
  const index = ++inputIndex;
  const label = `track${index}`;
  filters.push(`[${index}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,` +
    `atrim=end_sample=${frames * samplesPerFrame},volume=${volume},adelay=${startFrame * samplesPerFrame}S:all=1[${label}]`);
  return label;
}

for (const span of timeline.voSpans) {
  voiceTracks.push(addTrack(span.audioPath, span.globalStartFrame, span.durationFrames, 1));
}
for (const cue of timeline.sfxCues) {
  const asset = sfxById.get(cue.sfxAssetId);
  if (!asset) throw new Error(`Unregistered SFX cue: ${cue.sfxAssetId}`);
  effectTracks.push(addTrack(asset.path, cue.globalFrame, cue.durationFrames, cue.volume));
}
if (bgm) effectTracks.push(addTrack(bgm.path, 0, timeline.totalFrames, 0.2, true));

const temp = await temporaryAudioDir();
try {
  if (effectTracks.length) {
    const config = timeline.ducking;
    const commands = [];
    let previous = -1;
    for (let frame = 0; frame < timeline.totalFrames; frame++) {
      const gain = timeline.voSpans.length
        ? Math.min(1, computeDuckingGain(frame, timeline.voSpans, config) / Math.max(0.001, config.baseGain))
        : 1;
      // Place commands just before the target packet to absorb FFmpeg timestamp quantization.
      if (gain !== previous) commands.push(`${(Math.max(0, frame - 0.25) / timeline.fps).toFixed(6)} volume@duck volume ${gain};`);
      previous = gain;
    }
    await fs.writeFile(path.join(temp, 'ducking.txt'), commands.join('\n'));
    const effects = effectTracks.map((label) => `[${label}]`).join('');
    filters.push(`${effects}amix=inputs=${effectTracks.length}:normalize=0:dropout_transition=0,` +
      `asetnsamples=n=${samplesPerFrame}:p=0,asendcmd=f=ducking.txt,volume@duck=1[effects]`);
    voiceTracks.push('effects');
  }
  filters.push(`${voiceTracks.map((label) => `[${label}]`).join('')}amix=inputs=${voiceTracks.length}:` +
    `duration=first:normalize=0:dropout_transition=0[mix]`);
  await fs.writeFile(path.join(temp, 'mix.ffgraph'), filters.join(';\n'));
  const premaster = path.join(temp, 'premaster.wav');
  ffmpeg(['-v', 'error', ...inputs, '-/filter_complex', 'mix.ffgraph', '-map', '[mix]', '-c:a', 'pcm_f32le', premaster], temp);

  const raw = measureLoudness(premaster);
  if (!Number.isFinite(raw.integratedLufs)) throw new Error('The mix has no measurable program loudness');
  const targetGainDb = loudnessTarget.integrated - raw.integratedLufs;
  const peakLimited = raw.truePeakDbtp + targetGainDb > -1.1;
  const masterFilter = peakLimited
    ? `volume=${targetGainDb}dB,alimiter=limit=0.87:level=false:attack=5:release=50`
    : `volume=${targetGainDb}dB`;
  const master = path.join(temp, 'master.wav');
  ffmpeg(['-v', 'error', '-i', premaster, '-af', masterFilter, '-c:a', 'pcm_s24le', master]);
  const qc = verifyLoudness(master);
  console.log(JSON.stringify({ premaster: raw, gainDb: targetGainDb, peakLimited, master: qc }, null, 2));
  if (!qc.pass) throw new Error('Mix exceeds the loudness/true-peak budget. Adjust cue levels or source dynamics.');
  await writeAtomic(path.resolve(output), await fs.readFile(master));
} finally {
  await fs.rm(temp, { recursive: true, force: true });
}
