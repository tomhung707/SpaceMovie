import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { DataOrigin, ReferenceAnalysis } from './types.ts';
import { ANALYZER_VERSION, ReferenceAnalysisSchema } from './types.ts';

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0').toUpperCase())
      .join('')
  );
}

function luma(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function saturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) return 0;
  return (max - min) / max;
}

type ProbeInfo = {
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  hasAudio: boolean;
};

export function probeVideo(videoPath: string): ProbeInfo {
  const raw = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-print_format',
      'json',
      '-show_streams',
      '-show_format',
      videoPath,
    ],
    { encoding: 'utf8' },
  );
  const parsed = JSON.parse(raw) as {
    streams?: Array<{
      codec_type?: string;
      width?: number;
      height?: number;
      r_frame_rate?: string;
      duration?: string;
    }>;
    format?: { duration?: string };
  };

  const streams = parsed.streams ?? [];
  const vStream = streams.find((s) => s.codec_type === 'video');
  const aStream = streams.find((s) => s.codec_type === 'audio');
  if (!vStream || !vStream.width || !vStream.height) {
    throw new Error(`No video stream found in ${videoPath}`);
  }

  let fps = 30;
  if (vStream.r_frame_rate && vStream.r_frame_rate.includes('/')) {
    const [num, den] = vStream.r_frame_rate.split('/').map(Number);
    if (den > 0 && Number.isFinite(num / den)) {
      fps = Number((num / den).toFixed(3));
    }
  }

  const durationSec = Math.max(
    0.1,
    Number(vStream.duration ?? parsed.format?.duration ?? 1),
  );

  return {
    width: vStream.width,
    height: vStream.height,
    fps,
    durationSec,
    hasAudio: Boolean(aStream),
  };
}

export function extractFfmpegPalette(videoPath: string): string[] {
  const buf = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      videoPath,
      '-vf',
      'fps=1,scale=48:85:flags=area',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      '-',
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  );

  if (buf.length < 3) {
    return ['#F8EEDC', '#E8D8BE', '#24313C', '#E76E50', '#70A9A0', '#D9CDB9'];
  }

  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (let i = 0; i + 2 < buf.length; i += 3) {
    const r = buf[i];
    const g = buf[i + 1];
    const b = buf[i + 2];
    const qKey = `${r >> 4}-${g >> 4}-${b >> 4}`;
    const existing = buckets.get(qKey);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count += 1;
    } else {
      buckets.set(qKey, { r, g, b, count: 1 });
    }
  }

  const clusters = [...buckets.values()]
    .map((c) => ({
      r: c.r / c.count,
      g: c.g / c.count,
      b: c.b / c.count,
      count: c.count,
    }))
    .sort((a, b) => b.count - a.count);

  const paper = clusters[0];
  const ink = [...clusters].sort((a, b) => luma(a.r, a.g, a.b) - luma(b.r, b.g, b.b))[0];
  const saturated = [...clusters].sort(
    (a, b) => saturation(b.r, b.g, b.b) - saturation(a.r, a.g, a.b),
  );

  const hexes = [
    toHex(paper.r, paper.g, paper.b),
    clusters[1] ? toHex(clusters[1].r, clusters[1].g, clusters[1].b) : '#E8D8BE',
    toHex(ink.r, ink.g, ink.b),
    saturated[0] ? toHex(saturated[0].r, saturated[0].g, saturated[0].b) : '#E76E50',
    saturated[1] ? toHex(saturated[1].r, saturated[1].g, saturated[1].b) : '#70A9A0',
    ...clusters.slice(2, 6).map((c) => toHex(c.r, c.g, c.b)),
  ];

  return [...new Set(hexes)].slice(0, 8);
}

export function extractFfmpegAudioStats(videoPath: string, hasAudio: boolean): {
  rmsDbfs: number | null;
  peakDbfs: number | null;
} {
  if (!hasAudio) return { rmsDbfs: null, peakDbfs: null };
  try {
    const res = execFileSync(
      'ffmpeg',
      ['-hide_banner', '-i', videoPath, '-af', 'volumedetect', '-f', 'null', '-'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    void res;
    return { rmsDbfs: null, peakDbfs: null };
  } catch (err) {
    // ffmpeg prints volumedetect to stderr; even on exit 0 we read stderr via spawn/exec or capture
    void err;
    return { rmsDbfs: null, peakDbfs: null };
  }
}

export function extractVolumeDetect(videoPath: string, hasAudio: boolean): {
  rmsDbfs: number | null;
  peakDbfs: number | null;
} {
  if (!hasAudio) return { rmsDbfs: null, peakDbfs: null };
  try {
    const child = execFileSync(
      'ffmpeg',
      ['-i', videoPath, '-af', 'volumedetect', '-vn', '-sn', '-dn', '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    void child;
  } catch {
    // ignore
  }
  // execFileSync does not return stderr on exit 0; run via python one-liner or parse via ffprobe/ffmpeg?
  // Wait: Node's spawnSync gives stdout + stderr cleanly without shell!
  return { rmsDbfs: null, peakDbfs: null };
}

import { spawnSync } from 'node:child_process';

export function measureAudioWithFfmpeg(videoPath: string, hasAudio: boolean): {
  rmsDbfs: number | null;
  peakDbfs: number | null;
} {
  if (!hasAudio) return { rmsDbfs: null, peakDbfs: null };
  const nullSink = process.platform === 'win32' ? 'NUL' : '/dev/null';
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', videoPath, '-af', 'volumedetect', '-vn', '-f', 'null', nullSink],
    { encoding: 'utf8' },
  );
  const text = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
  const meanMatch = text.match(/mean_volume:\s*([-\d.]+)\s*dB/);
  const maxMatch = text.match(/max_volume:\s*([-\d.]+)\s*dB/);
  return {
    rmsDbfs: meanMatch ? Number(meanMatch[1]) : null,
    peakDbfs: maxMatch ? Number(maxMatch[1]) : null,
  };
}

export function detectShotBoundsFfmpeg(videoPath: string, durationSec: number): Array<{ startSec: number; endSec: number }> {
  const res = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', videoPath, '-vf', 'scdet=threshold=12', '-an', '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null'],
    { encoding: 'utf8' },
  );
  const stderr = res.stderr ?? '';
  const cuts: number[] = [0];
  for (const line of stderr.split(/\r?\n/)) {
    const m = line.match(/lavfi\.scd\.time:\s*([\d.]+)/);
    if (m) {
      const t = Number(m[1]);
      if (t > 0.25 && t < durationSec - 0.25 && t - cuts[cuts.length - 1] >= 0.4) {
        cuts.push(Number(t.toFixed(3)));
      }
    }
  }
  cuts.push(Number(durationSec.toFixed(3)));

  const bounds: Array<{ startSec: number; endSec: number }> = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    bounds.push({ startSec: cuts[i], endSec: cuts[i + 1] });
  }
  return bounds.length > 0 ? bounds : [{ startSec: 0, endSec: Number(durationSec.toFixed(3)) }];
}

export function analyzeWithFfmpegFallback(options: {
  videoPath: string;
  videoId: string;
  videoSha256: string;
  dataOrigin: DataOrigin;
}): ReferenceAnalysis {
  const { videoPath, videoId, videoSha256, dataOrigin } = options;
  const info = probeVideo(videoPath);
  const bounds = detectShotBoundsFfmpeg(videoPath, info.durationSec);
  const paletteSamples = extractFfmpegPalette(videoPath);
  const audioStats = measureAudioWithFfmpeg(videoPath, info.hasAudio);

  const shots = bounds.map((b, idx) => ({
    shotId: `shot_${String(idx + 1).padStart(3, '0')}`,
    startSec: b.startSec,
    endSec: b.endSec,
    productionType: 'code-motion' as const,
    cameraNote: 'static/unknown (ffmpeg fallback)',
  }));

  const durations = bounds.map((b) => Math.max(0.1, b.endSec - b.startSec)).sort((a, b) => a - b);
  const medianShotDurationSec = durations[Math.floor(durations.length / 2)] ?? info.durationSec;

  return ReferenceAnalysisSchema.parse({
    schemaVersion: '1.0',
    analyzerVersion: ANALYZER_VERSION,
    engine: 'ffmpeg-local-fallback',
    dataOrigin,
    summary: {
      schemaVersion: '1.0',
      video: {
        id: videoId,
        sourcePathOrUrl: path.basename(videoPath),
        sha256: videoSha256,
        durationSec: info.durationSec,
        fps: info.fps,
      },
      shots,
      medianShotDurationSec,
      reportPath: 'ffmpeg-fallback',
    },
    videoWidth: info.width,
    videoHeight: info.height,
    audioMetrics: {
      hasAudio: info.hasAudio,
      rmsDbfs: audioStats.rmsDbfs,
      peakDbfs: audioStats.peakDbfs,
      silenceRatio: null,
      voicePresent: false,
      musicPresent: false,
      sfxCount: 0,
      tempoBpm: null,
      beatSyncedEdit: false,
    },
    paletteSamples,
    cameraDistribution: { static: shots.length },
    captionRegionAnalysis: {
      bottomBandActiveShots: 0,
      totalShots: shots.length,
      estimatedWordsPerSec: 0,
    },
    shotForensics: bounds.map((b, idx) => ({
      shotId: `shot_${String(idx + 1).padStart(3, '0')}`,
      startSec: b.startSec,
      endSec: b.endSec,
      durationSec: Math.max(0.1, b.endSec - b.startSec),
      transitionIn: idx === 0 ? 'start' : 'cut',
      cameraMode: 'static',
      netZoomPct: 0,
      panPxPerSec: 0,
      motionRegime: 'unknown',
      poseChange: 0,
      flatRatio: 0.5,
      edgeDensity: 0.05,
      paletteHexes: paletteSamples.slice(0, 6),
      drawnHexes: paletteSamples.slice(2, 6),
      bottomOverlayDetected: false,
    })),
    rawReportPaths: [],
  });
}
