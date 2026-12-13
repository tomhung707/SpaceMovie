import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { CompiledTimeline } from '../../../contracts/timeline.schema.ts';
import { temporaryAudioDir } from '../local-runtime.ts';
import { resolveAudioMixPreset } from './audio-presets.ts';
import {
  buildCinematicPlan, buildDuckedMasterGraph, buildTrackGraph, cinematicTracks,
  duckingKeyframes, masterSampleRate, publicAudioPath, type MixClip,
} from './cinematic.ts';
import { buildLoudnormSecondPass, ffmpeg, loudnessPreset, measureLoudnorm } from './ffmpeg.ts';
import { measureLoopSeam, verifyMasterQc, verifyVoHeadroom } from './master-qc.ts';
import type { CinematicAudioRegistry } from './sound-library.ts';

const maxInputs = 20;

export async function buildAvailableCinematicPlan(timeline: CompiledTimeline, registry: CinematicAudioRegistry, publicDir: string) {
  const takes = new Set(registry.sfx.flatMap((asset) => asset.variantIds ?? []));
  const unavailable = await Promise.all(registry.sfx.filter(({ id }) => takes.has(id)).map(async (asset) => {
    try {
      const stat = await fs.stat(publicAudioPath(publicDir, asset.path));
      return stat.isFile() ? undefined : asset.id;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ENOTDIR') return asset.id;
      throw error;
    }
  }));
  const unavailableVariants = unavailable.filter((id) => id !== undefined);
  const missing = new Set(unavailableVariants);
  const available = missing.size ? {
    ...registry,
    sfx: registry.sfx.map((asset) => asset.variantIds
      ? { ...asset, variantIds: asset.variantIds.filter((id) => !missing.has(id)) }
      : asset),
  } : registry;
  // Keep the registered entries so an explicitly named missing take still fails during render.
  return { ...buildCinematicPlan(timeline, available, publicDir), unavailableVariants };
}

async function renderFloat(
  temp: string, destination: string, render: { inputs: string[]; graph: string }, stems: Record<string, string> = {},
) {
  const graphPath = path.join(temp, 'mix.ffgraph');
  await fs.writeFile(graphPath, render.graph);
  const outputs = Object.entries({ mix: destination, ...stems }).flatMap(([label, filename]) =>
    ['-map', `[${label}]`, '-c:a', 'pcm_f32le', '-fflags', '+bitexact', filename]);
  ffmpeg(['-v', 'error', ...render.inputs, '-filter_complex_threads', '1', '-/filter_complex', graphPath, ...outputs], temp);
}

async function renderStem(clips: MixClip[], totalSamples: number, temp: string, name: string) {
  let group = [...clips].sort((a, b) => a.start - b.start);
  const mergedFiles: string[] = [];
  while (group.length > maxInputs) {
    const next: MixClip[] = [];
    for (let i = 0; i < group.length; i += maxInputs) {
      const batch = group.slice(i, i + maxInputs);
      const start = batch[0].start;
      const end = Math.max(...batch.map((clip) => clip.end));
      const filename = path.join(temp, `${name}-batch-${mergedFiles.length}.wav`);
      await renderFloat(temp, filename, buildTrackGraph(batch, start, end));
      mergedFiles.push(filename);
      next.push({ filename, start, end, gain: 1 });
    }
    group = next;
  }
  const filename = path.join(temp, `${name}.wav`);
  await renderFloat(temp, filename, buildTrackGraph(group, 0, totalSamples));
  for (const batch of mergedFiles) await fs.unlink(batch);
  return filename;
}

async function writeEnvelope(filename: string, gains: Float32Array, samplesPerFrame: number) {
  const output = await fs.open(filename, 'wx');
  // Stream blocks so running time stays independent of the in-memory audio size.
  const framesPerBlock = 64;
  const bytes = Buffer.alloc(samplesPerFrame * framesPerBlock * 4);
  try {
    for (let start = 0; start < gains.length - 1; start += framesPerBlock) {
      const frames = Math.min(framesPerBlock, gains.length - 1 - start);
      let address = 0;
      for (let frame = start; frame < start + frames; frame++) {
        const from = gains[frame];
        const slope = (gains[frame + 1] - from) / samplesPerFrame;
        for (let sample = 0; sample < samplesPerFrame; sample++) {
          bytes.writeFloatLE(from + slope * sample, address);
          address += 4;
        }
      }
      await output.writeFile(bytes.subarray(0, address));
    }
  } finally {
    await output.close();
  }
}

async function publish(source: string, output: string) {
  const destination = path.resolve(output);
  const staging = `${destination}.${randomUUID()}.tmp`;
  await fs.mkdir(path.dirname(destination), { recursive: true });
  try {
    await fs.copyFile(source, staging);
    await fs.rename(staging, destination);
  } finally {
    await fs.rm(staging, { force: true });
  }
}

export async function mixCinematic(input: {
  timeline: CompiledTimeline; registry: CinematicAudioRegistry; publicDir: string; output: string;
  encodedOutput?: string; video?: string; stemsDir?: string; nativeDonorStems?: boolean;
}) {
  const { timeline, registry, publicDir, output, encodedOutput, video, stemsDir } = input;
  const plan = await buildAvailableCinematicPlan(timeline, registry, publicDir);
  const loopQc = await Promise.all(plan.loops.map(measureLoopSeam));
  const failedLoops = loopQc.filter((loop) => !loop.pass);
  if (failedLoops.length) throw new Error(`Loop seam QC failed: ${JSON.stringify(failedLoops)}`);
  const temp = await temporaryAudioDir();
  try {
    const stems = [];
    for (const track of cinematicTracks) {
      stems.push(await renderStem(plan.tracks[track], plan.totalSamples, temp, track));
    }
    const envelope = path.join(temp, 'ducking.f32');
    await writeEnvelope(envelope, duckingKeyframes(timeline), plan.samplesPerFrame);
    const premaster = path.join(temp, 'premaster.wav');
    const rhythmic = plan.rhythmic;
    const presetConfig = timeline.rhythmicAudio?.audioMixPreset
      ? resolveAudioMixPreset(timeline.rhythmicAudio.audioMixPreset)
      : undefined;
    const checkHeadroom = rhythmic !== undefined && timeline.voSpans.length > 0;
    const exportAuditStems = Boolean(stemsDir) || checkHeadroom;
    const auditStems: Record<string, string> = exportAuditStems ? {
      dialogue: path.join(temp, 'voice-stem.wav'),
      background: path.join(temp, 'background.wav'),
      sfx: path.join(temp, 'sfx.wav'),
      ...(rhythmic ? {
        underscore: path.join(temp, 'underscore.wav'),
        sfxPostDuck: path.join(temp, 'sfx-post-duck.wav'),
      } : {}),
    } : {};
    await renderFloat(
      temp,
      premaster,
      buildDuckedMasterGraph(stems, envelope, exportAuditStems, rhythmic?.breathPockets, presetConfig, timeline.ducking),
      auditStems,
    );
    const headroom = checkHeadroom ? await verifyVoHeadroom({
      voice: auditStems.dialogue, background: auditStems.background,
      underscore: auditStems.underscore, sfx: auditStems.sfxPostDuck,
    }, rhythmic.minVoHeadroomDb, plan.totalSamples) : undefined;
    if (headroom && !headroom.pass) throw new Error('VO headroom QC failed: ' + JSON.stringify(headroom));

    const master = path.join(temp, 'master.wav');
    const encoded = path.join(temp, video ? 'master.mp4' : 'master.m4a');
    const masteringPreset = rhythmic?.masteringPreset;
    const { target } = loudnessPreset(masteringPreset);
    const measured = measureLoudnorm(premaster, masteringPreset);
    const { integratedLufs, truePeakDbtp } = measured;
    const raw = { integratedLufs, truePeakDbtp };
    const allowSilence = cinematicTracks.every((track) => plan.tracks[track].every((clip) => clip.gain === 0));
    const silent = raw.truePeakDbtp === -Infinity;
    if (!(allowSilence && silent) && !Number.isFinite(raw.integratedLufs)) {
      throw new Error('The premaster is below the integrated-loudness measurement gate');
    }
    let gain = silent ? 0 : target.integrated - raw.integratedLufs;
    let ceiling = target.truePeak - 0.65;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const limit = 10**(ceiling / 20);
      const normalize = masteringPreset === 'shorts-14lufs' && !silent
        ? [buildLoudnormSecondPass(measured, masteringPreset, raw.integratedLufs + gain, ceiling)]
        : [
          'aresample=192000:dither_method=none', 'volume=' + gain + 'dB',
          'alimiter=limit=' + limit + ':level=0:attack=5:release=50:latency=1',
        ];
      const filters = [
        ...normalize,
        `aresample=${masterSampleRate}:dither_method=none`, `apad=whole_len=${plan.totalSamples}`, `atrim=end_sample=${plan.totalSamples}`,
      ];
      ffmpeg(['-v', 'error', '-y', '-i', premaster, '-af', filters.join(','), '-c:a', 'pcm_s24le', '-fflags', '+bitexact', master]);
      const encode = video
        ? ['-i', video, '-i', master, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy']
        : ['-i', master, '-map', '0:a:0'];
      ffmpeg(['-v', 'error', '-y', ...encode, '-c:a', 'aac', '-b:a', '256k',
        '-movie_timescale', String(masterSampleRate), '-movflags', '+faststart', encoded]);
      const qc = verifyMasterQc({
        master, encoded, totalFrames: timeline.totalFrames, fps: timeline.fps,
        allowSilence, expectVideo: Boolean(video), masteringPreset,
      });
      if (qc.pass) {
        if (stemsDir) {
          for (const [i, track] of cinematicTracks.entries()) {
            // The Native mix uses ambience plus the audited dialogue and QA stems below.
            if (input.nativeDonorStems && track !== 'ambience') continue;
            const name = track === 'dialogue' ? 'dialogue-track' : track;
            await publish(stems[i], path.join(stemsDir, `${name}.wav`));
          }
          await publish(stems[cinematicTracks.indexOf('score')], path.join(stemsDir, 'bgm.wav'));
          for (const [name, filename] of Object.entries(auditStems)) {
            await publish(filename, path.join(stemsDir, name === 'sfxPostDuck' ? 'sfx-post-duck.wav' : name + '.wav'));
          }
        }
        if (encodedOutput) await publish(encoded, encodedOutput);
        await publish(master, output);
        return {
          premaster: raw, masteringGainDb: gain, limiterCeilingDb: ceiling, attempt,
          unavailableVariants: plan.unavailableVariants, loopQc, qc, ...(headroom ? { headroom } : {}),
        };
      }
      if (attempt === 3 || !qc.formatPass || !qc.syncPass || allowSilence) {
        throw new Error(`Master QC failed: ${JSON.stringify(qc, formatAudioReport)}`);
      }
      const maxPeak = Math.max(qc.pcm.truePeakDbtp, qc.aac.truePeakDbtp);
      if (maxPeak > target.truePeak) ceiling -= maxPeak - target.truePeak + 0.2;
      if (Math.abs(qc.pcm.integratedLufs - target.integrated) > target.tolerance ||
          Math.abs(qc.aac.integratedLufs - target.integrated) > target.tolerance) {
        gain += target.integrated - qc.pcm.integratedLufs;
      }
    }
    throw new Error('Mastering ended without a verification result');
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

export const formatAudioReport = (_: string, value: unknown) =>
  typeof value === 'number' && !Number.isFinite(value) ? String(value) : value;
