import { spawnSync } from 'node:child_process';
import type { MasteringPreset } from '../../../contracts/audio.schema.ts';

export function ffmpeg(args: string[], cwd?: string) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], {
    cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`FFmpeg exited ${result.status}\n${result.stderr}`);
  return result.stderr;
}

export const loudnessTarget = { integrated: -16, truePeak: -1, tolerance: 1 };
const shortsTarget = { integrated: -14, truePeak: -1.5, tolerance: 1 };

export function loudnessPreset(preset?: MasteringPreset) {
  return preset === 'shorts-14lufs' ? { target: shortsTarget, lra: 7 } : { target: loudnessTarget, lra: 11 };
}

function loudnormFilter(integrated: number, truePeak: number, lra: number) {
  return 'loudnorm=I=' + integrated + ':TP=' + truePeak + ':LRA=' + lra;
}

export function measureLoudnorm(input: string, preset?: MasteringPreset) {
  const { target, lra } = loudnessPreset(preset);
  const filter = loudnormFilter(target.integrated, target.truePeak, lra);
  const log = ffmpeg(['-i', input, '-vn', '-af', filter + ':print_format=json', '-f', 'null', '-']);
  const reportText = log.match(/\{[^{}]*"input_i"[^{}]*\}/s)?.[0];
  if (!reportText) throw new Error('FFmpeg did not report loudness');
  const report = JSON.parse(reportText);
  const number = (value: string) => value === '-inf' ? -Infinity : Number(value);
  return {
    integratedLufs: number(report.input_i), truePeakDbtp: number(report.input_tp),
    lra: number(report.input_lra), threshold: number(report.input_thresh), offset: number(report.target_offset),
  };
}

export function buildLoudnormSecondPass(
  measured: ReturnType<typeof measureLoudnorm>, preset: MasteringPreset, integrated: number, ceiling: number,
) {
  return [
    loudnormFilter(integrated, ceiling, loudnessPreset(preset).lra),
    'measured_I=' + measured.integratedLufs, 'measured_TP=' + measured.truePeakDbtp,
    'measured_LRA=' + measured.lra, 'measured_thresh=' + measured.threshold,
    'offset=' + measured.offset, 'linear=true',
  ].join(':');
}

export function measureLoudness(input: string, preset?: MasteringPreset) {
  const { integratedLufs, truePeakDbtp } = measureLoudnorm(input, preset);
  return { integratedLufs, truePeakDbtp };
}

export function verifyLoudness(input: string, preset?: MasteringPreset) {
  const measured = measureLoudness(input, preset);
  const { target } = loudnessPreset(preset);
  const pass = Math.abs(measured.integratedLufs - target.integrated) <= target.tolerance &&
    Number.isFinite(measured.truePeakDbtp) && measured.truePeakDbtp <= target.truePeak;
  return { ...measured, target, pass };
}
