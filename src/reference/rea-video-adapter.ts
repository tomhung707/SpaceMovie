import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { extractFfmpegPalette } from './ffmpeg-analyzer.ts';
import type { DataOrigin, ReferenceAnalysis } from './types.ts';
import {
  ANALYZER_VERSION,
  REA_VIDEO_PINNED_COMMIT,
  ReferenceAnalysisSchema,
} from './types.ts';

type RawReaBreakdown = {
  source?: {
    width?: number;
    height?: number;
    fps?: number;
    duration?: number;
    has_audio?: boolean;
  };
  audio?: {
    has_audio?: boolean;
    rms_dbfs?: number | null;
    peak_dbfs?: number | null;
    silence_ratio?: number | null;
    voice?: { present?: boolean };
    music?: { present?: boolean };
    sfx?: { count?: number };
    tempo_bpm?: number | null;
    beat_synced_edit?: boolean;
  };
  shots?: Array<{
    id?: string;
    start?: number;
    end?: number;
    duration?: number;
    transition_in?: string;
    base?: { label?: string };
    features?: {
      camera?: string;
      net_zoom_pct?: number;
      pan_px_per_s?: number;
      motion_regime?: string;
      pose_change?: number;
      flat_ratio?: number;
      edge_density?: number;
    };
    overlay?: {
      boxes?: Array<{ band?: string }>;
    };
    text?: {
      items?: unknown[];
    };
    motion?: {
      palette?: {
        colours?: Array<{ hex?: string }>;
      };
      drawn?: string[];
    };
  }>;
};

function mapProductionLabel(
  label?: string,
): 'code-motion' | '2d-animation' | 'live-action' | '3d' | 'screen-recording' | 'hybrid' {
  switch (label) {
    case 'code_render':
      return 'code-motion';
    case 'anim_2d':
    case 'still_motion':
      return '2d-animation';
    case 'cg_3d':
      return '3d';
    case 'screen_capture':
      return 'screen-recording';
    case 'live_action':
      return 'live-action';
    default:
      return 'hybrid';
  }
}

function normalizeHex(hex: string): string | null {
  const m = hex.trim().match(/^#([0-9a-fA-F]{6})$/);
  return m ? `#${m[1].toUpperCase()}` : null;
}

export function resolveReaVideoPython(repoRoot: string = process.cwd()): string | null {
  const winVenv = path.join(repoRoot, '.venv-reference', 'Scripts', 'python.exe');
  if (fs.existsSync(winVenv)) return winVenv;
  const posixVenv = path.join(repoRoot, '.venv-reference', 'bin', 'python');
  if (fs.existsSync(posixVenv)) return posixVenv;
  return null;
}

export function parseReaVideoBreakdown(options: {
  breakdownPath: string;
  videoPath: string;
  videoId: string;
  videoSha256: string;
  dataOrigin: DataOrigin;
  rawReportPaths: string[];
}): ReferenceAnalysis {
  const { breakdownPath, videoPath, videoId, videoSha256, dataOrigin, rawReportPaths } = options;
  const raw = JSON.parse(fs.readFileSync(breakdownPath, 'utf8')) as RawReaBreakdown;
  const rawShots = raw.shots ?? [];
  if (rawShots.length === 0) {
    throw new Error(`rea-video breakdown at ${breakdownPath} contained 0 shots.`);
  }

  const cameraDistribution: Record<string, number> = {};
  const palettePool: string[] = [];
  let bottomBandActiveShots = 0;
  let totalTextItems = 0;

  const shotForensics = rawShots.map((s, idx) => {
    const startSec = Number(s.start ?? 0);
    const endSec = Math.max(startSec + 0.1, Number(s.end ?? startSec + (s.duration ?? 1)));
    const durationSec = Math.max(0.1, Number(s.duration ?? endSec - startSec));
    const cameraMode = s.features?.camera ?? 'static';
    cameraDistribution[cameraMode] = (cameraDistribution[cameraMode] ?? 0) + 1;

    const paletteHexes = (s.motion?.palette?.colours ?? [])
      .map((c) => (c.hex ? normalizeHex(c.hex) : null))
      .filter((h): h is string => h !== null);
    const drawnHexes = (s.motion?.drawn ?? [])
      .map(normalizeHex)
      .filter((h): h is string => h !== null);

    for (const h of [...paletteHexes, ...drawnHexes]) {
      if (!palettePool.includes(h)) palettePool.push(h);
    }

    const bottomOverlayDetected = Boolean(
      s.overlay?.boxes?.some((b) => b.band === 'bottom'),
    );
    if (bottomOverlayDetected) bottomBandActiveShots += 1;
    totalTextItems += s.text?.items?.length ?? 0;

    return {
      shotId: s.id ?? `shot_${String(idx + 1).padStart(3, '0')}`,
      startSec,
      endSec,
      durationSec,
      transitionIn: s.transition_in ?? (idx === 0 ? 'start' : 'cut'),
      cameraMode,
      netZoomPct: Number(s.features?.net_zoom_pct ?? 0),
      panPxPerSec: Number(s.features?.pan_px_per_s ?? 0),
      motionRegime: s.features?.motion_regime ?? 'unknown',
      poseChange: Math.max(0, Number(s.features?.pose_change ?? 0)),
      flatRatio: Math.max(0, Math.min(1, Number(s.features?.flat_ratio ?? 0))),
      edgeDensity: Math.max(0, Math.min(1, Number(s.features?.edge_density ?? 0))),
      paletteHexes,
      drawnHexes,
      bottomOverlayDetected,
    };
  });

  if (palettePool.length < 3) {
    for (const h of extractFfmpegPalette(videoPath)) {
      if (!palettePool.includes(h)) palettePool.push(h);
    }
  }

  const sortedDurations = shotForensics
    .map((s) => s.durationSec)
    .sort((a, b) => a - b);
  const medianShotDurationSec =
    sortedDurations[Math.floor(sortedDurations.length / 2)] ?? 1;

  const totalDurationSec = Math.max(
    0.1,
    Number(raw.source?.duration ?? shotForensics[shotForensics.length - 1].endSec),
  );

  return ReferenceAnalysisSchema.parse({
    schemaVersion: '1.0',
    analyzerVersion: ANALYZER_VERSION,
    engine: 'rea-video',
    reaVideoCommit: REA_VIDEO_PINNED_COMMIT,
    dataOrigin,
    summary: {
      schemaVersion: '1.0',
      video: {
        id: videoId,
        sourcePathOrUrl: path.basename(videoPath),
        sha256: videoSha256,
        durationSec: totalDurationSec,
        fps: Number(raw.source?.fps ?? 30),
      },
      shots: shotForensics.map((sf, idx) => ({
        shotId: sf.shotId,
        startSec: sf.startSec,
        endSec: sf.endSec,
        productionType: mapProductionLabel(rawShots[idx]?.base?.label),
        cameraNote: `${sf.cameraMode} (zoom=${sf.netZoomPct}%, pan=${sf.panPxPerSec}px/s)`,
      })),
      medianShotDurationSec,
      reportPath: rawReportPaths[0] ?? breakdownPath,
    },
    videoWidth: Number(raw.source?.width ?? 1080),
    videoHeight: Number(raw.source?.height ?? 1920),
    audioMetrics: {
      hasAudio: Boolean(raw.audio?.has_audio ?? raw.source?.has_audio),
      rmsDbfs: raw.audio?.rms_dbfs ?? null,
      peakDbfs: raw.audio?.peak_dbfs ?? null,
      silenceRatio: raw.audio?.silence_ratio ?? null,
      voicePresent: Boolean(raw.audio?.voice?.present),
      musicPresent: Boolean(raw.audio?.music?.present),
      sfxCount: Number(raw.audio?.sfx?.count ?? 0),
      tempoBpm: raw.audio?.tempo_bpm ?? null,
      beatSyncedEdit: Boolean(raw.audio?.beat_synced_edit),
    },
    paletteSamples: palettePool.slice(0, 10),
    cameraDistribution,
    captionRegionAnalysis: {
      bottomBandActiveShots,
      totalShots: shotForensics.length,
      estimatedWordsPerSec: Number((totalTextItems / totalDurationSec).toFixed(2)),
    },
    shotForensics,
    rawReportPaths,
  });
}

export function runReaVideoOffline(options: {
  pythonExe: string;
  videoPath: string;
  workOutDir: string;
  videoId: string;
  videoSha256: string;
  dataOrigin: DataOrigin;
}): ReferenceAnalysis {
  const { pythonExe, videoPath, workOutDir, videoId, videoSha256, dataOrigin } = options;
  fs.mkdirSync(workOutDir, { recursive: true });

  // Scrub paid VLM / cloud API env vars to guarantee offline deterministic execution.
  const offlineEnv: NodeJS.ProcessEnv = { ...process.env };
  for (const key of [
    'REA_VLM_API_KEY',
    'REA_VLM_BASE_URL',
    'REA_VLM_MODEL',
    'OPENAI_API_KEY',
    'GEMINI_API_KEY',
    'ANTHROPIC_API_KEY',
  ]) {
    delete offlineEnv[key];
  }

  execFileSync(
    pythonExe,
    [
      '-m',
      'rea_video',
      '--lang',
      'en',
      'decompose',
      videoPath,
      '-o',
      workOutDir,
      '--no-vlm',
      '--no-whole',
      '--no-ocr',
      '--no-asr',
      '--no-speakers',
      '--no-stems',
      '--no-packaging',
      '--no-survey',
      '--no-moments',
    ],
    {
      env: offlineEnv,
      stdio: 'pipe',
    },
  );

  const breakdownPath = path.join(workOutDir, 'breakdown.json');
  const reportHtmlPath = path.join(workOutDir, 'report.html');
  const videoMdPath = path.join(workOutDir, 'VIDEO.md');
  const rawReportPaths = [reportHtmlPath, videoMdPath, breakdownPath].filter((p) =>
    fs.existsSync(p),
  );

  return parseReaVideoBreakdown({
    breakdownPath,
    videoPath,
    videoId,
    videoSha256,
    dataOrigin,
    rawReportPaths,
  });
}
