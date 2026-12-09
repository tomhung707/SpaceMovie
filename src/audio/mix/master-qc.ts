import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { ffmpeg, loudnessTarget, measureLoudness } from './ffmpeg.ts';
import { masterSampleRate } from './cinematic.ts';

type ProbeStream = {
  codec_type: string;
  codec_name: string;
  start_time?: string;
  duration?: string;
  duration_ts?: number;
  time_base?: string;
  sample_rate?: string;
  channels?: number;
};

function probe(filename: string) {
  const data = execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', filename], {
    encoding: 'utf8', windowsHide: true,
  });
  return (JSON.parse(data) as { streams: ProbeStream[] }).streams;
}

function timeBounds(stream: ProbeStream) {
  const [num, den] = (stream.time_base ?? '').split('/').map(Number);
  const duration = stream.duration_ts !== undefined && den ? stream.duration_ts * num / den : Number(stream.duration);
  const start = Number(stream.start_time ?? 0);
  return { start, duration, end: start + duration };
}

function samplePeak(input: string) {
  const log = ffmpeg(['-i', input, '-map', '0:a:0', '-af',
    'astats=measure_perchannel=none:measure_overall=Peak_level:reset=0', '-f', 'null', '-']);
  const peak = log.match(/Peak level dB:\s*(-?(?:\d+(?:\.\d+)?|inf))/u)?.[1];
  if (!peak) throw new Error(`FFmpeg did not report sample peak for ${input}`);
  return peak === '-inf' ? -Infinity : Number(peak);
}

function signalQc(input: string, allowSilence: boolean) {
  const level = measureLoudness(input);
  const samplePeakDbfs = samplePeak(input);
  const silent = samplePeakDbfs === -Infinity;
  // astats prints six decimal places. This cutoff covers both full-scale PCM24 rails.
  const noClipping = samplePeakDbfs < -0.000001;
  const pass = noClipping && (silent && allowSilence ||
    Math.abs(level.integratedLufs - loudnessTarget.integrated) <= loudnessTarget.tolerance &&
    Number.isFinite(level.truePeakDbtp) && level.truePeakDbtp <= loudnessTarget.truePeak);
  return { ...level, samplePeakDbfs, silent, noClipping, pass };
}

export async function measureLoopSeam(filename: string) {
  const wav = await fs.readFile(filename);
  if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 16) !== 'WAVEfmt ' ||
      wav.readUInt32LE(16) !== 16 || wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(22) !== 2 ||
      wav.readUInt32LE(24) !== masterSampleRate || wav.readUInt16LE(34) !== 16 || wav.toString('ascii', 36, 40) !== 'data' ||
      wav.readUInt32LE(40) !== wav.length - 44 || (wav.length - 44) % 4 !== 0) {
    throw new Error(`Expected a canonical 48 kHz stereo PCM16 loop: ${filename}`);
  }
  const frames = (wav.length - 44) / 4;
  const window = masterSampleRate / 20;
  if (frames < window * 2) throw new Error(`Loop is shorter than the seam analysis windows: ${filename}`);
  const sample = (frame: number, channel: number) => wav.readInt16LE(44 + frame * 4 + 2 * channel);
  const channels = [0, 1].map((channel) => {
    const jumpLsb = Math.abs(sample(0, channel) - sample(frames - 1, channel));
    const slopeChangeLsb = Math.abs(
      (sample(1, channel) - sample(0, channel)) - (sample(frames - 1, channel) - sample(frames - 2, channel)),
    );
    let before = 0;
    let after = 0;
    for (let i = 0; i < window; i++) {
      before += sample(frames - window + i, channel)**2;
      after += sample(i, channel)**2;
    }
    const rmsChangeDb = 10 * Math.log10(Math.max(1, after) / Math.max(1, before));
    return { jumpLsb, slopeChangeLsb, rmsChangeDb: Number(rmsChangeDb.toFixed(3)) };
  });
  return {
    filename, frames, channels,
    pass: channels.every((channel) => channel.jumpLsb === 0 && channel.slopeChangeLsb <= 2 && Math.abs(channel.rmsChangeDb) <= 6),
  };
}

export function verifyMasterQc(input: {
  master: string; encoded: string; totalFrames: number; fps: number; allowSilence?: boolean; expectVideo?: boolean;
}) {
  const { master, encoded, totalFrames, fps, allowSilence = false, expectVideo = false } = input;
  const masterStream = probe(master).find((stream) => stream.codec_type === 'audio');
  const encodedStreams = probe(encoded);
  const audio = encodedStreams.find((stream) => stream.codec_type === 'audio');
  const video = encodedStreams.find((stream) => stream.codec_type === 'video');
  if (!masterStream || !audio) throw new Error('Expected an audio stream in both the master and delivery file');
  const expectedSeconds = totalFrames / fps;
  const frameToleranceSeconds = 1 / fps;
  const pcmTime = timeBounds(masterStream);
  const aacTime = timeBounds(audio);
  const videoTime = video && timeBounds(video);
  const stereo48k = (stream: ProbeStream) => Number(stream.sample_rate) === masterSampleRate && stream.channels === 2;
  const withinFrame = (time: number, expected: number) => Math.abs(time - expected) <= frameToleranceSeconds + 1e-9;
  const startDeltaSeconds = videoTime ? aacTime.start - videoTime.start : null;
  const endDeltaSeconds = videoTime ? aacTime.end - videoTime.end : null;
  const avPass = videoTime
    ? withinFrame(videoTime.start, 0) && withinFrame(videoTime.end, expectedSeconds) &&
      withinFrame(startDeltaSeconds!, 0) && withinFrame(endDeltaSeconds!, 0)
    : !expectVideo;
  const syncPass = Math.abs(pcmTime.duration - expectedSeconds) <= 1 / masterSampleRate &&
    Math.abs(pcmTime.start) <= 1 / masterSampleRate &&
    withinFrame(aacTime.start, 0) && withinFrame(aacTime.end, expectedSeconds) && avPass;
  const pcm = signalQc(master, allowSilence);
  const aac = signalQc(encoded, allowSilence);
  const formatPass = masterStream.codec_name === 'pcm_s24le' && audio.codec_name === 'aac' &&
    stereo48k(masterStream) && stereo48k(audio);

  return {
    pcm, aac, loudnessTarget, formatPass, expectedSeconds, frameToleranceSeconds, syncPass,
    pcmTime, aacTime, videoTime: videoTime ?? null, startDeltaSeconds, endDeltaSeconds,
    pass: pcm.pass && aac.pass && formatPass && syncPass,
  };
}
