import { spawnSync } from 'node:child_process';

export function ffmpeg(args: string[], cwd?: string) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], {
    cwd, encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`FFmpeg exited ${result.status}\n${result.stderr}`);
  return result.stderr;
}

export const loudnessTarget = { integrated: -16, truePeak: -1, tolerance: 1 };

export function measureLoudness(input: string) {
  const log = ffmpeg(['-i', input, '-vn', '-af', 'loudnorm=I=-16:TP=-1:LRA=11:print_format=json', '-f', 'null', '-']);
  const reportText = log.match(/\{[^{}]*"input_i"[^{}]*\}/s)?.[0];
  if (!reportText) throw new Error('FFmpeg did not report loudness');
  const report = JSON.parse(reportText);
  const integratedLufs = report.input_i === '-inf' ? -Infinity : Number(report.input_i);
  const truePeakDbtp = report.input_tp === '-inf' ? -Infinity : Number(report.input_tp);
  return { integratedLufs, truePeakDbtp };
}

export function verifyLoudness(input: string) {
  const measured = measureLoudness(input);
  const pass = Math.abs(measured.integratedLufs - loudnessTarget.integrated) <= loudnessTarget.tolerance &&
    Number.isFinite(measured.truePeakDbtp) && measured.truePeakDbtp <= loudnessTarget.truePeak;
  return { ...measured, target: loudnessTarget, pass };
}
