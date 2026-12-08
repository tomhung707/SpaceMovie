import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FileCacheStore, computeDependencyHash } from '../cache/cache-store.ts';
import { analyzeWithFfmpegFallback } from './ffmpeg-analyzer.ts';
import { resolveReaVideoPython, runReaVideoOffline } from './rea-video-adapter.ts';
import {
  ANALYZER_VERSION,
  REA_VIDEO_PINNED_COMMIT,
  ReferenceAnalysisSchema,
  type DataOrigin,
  type ReferenceAnalysis,
} from './types.ts';

export type AnalyzeReferenceOptions = {
  videoPath: string;
  videoId?: string;
  dataOrigin: DataOrigin;
  cacheDir?: string;
  engine?: 'auto' | 'rea-video' | 'ffmpeg';
  forceRefresh?: boolean;
};

export type AnalyzeReferenceResult = {
  analysis: ReferenceAnalysis;
  cacheHit: boolean;
  dependencyHash: string;
  cacheKey: string;
};

function computeFileSha256(filePath: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

export function analyzeReferenceVideo(
  options: AnalyzeReferenceOptions,
): AnalyzeReferenceResult {
  const {
    videoPath,
    dataOrigin,
    cacheDir = path.resolve(process.cwd(), '.cache'),
    engine = 'auto',
    forceRefresh = false,
  } = options;

  if (/^https?:\/\//i.test(videoPath)) {
    throw new Error('Reference Analyzer accepts local video files only (no remote URLs).');
  }

  const resolvedVideo = path.resolve(process.cwd(), videoPath);
  if (!fs.existsSync(resolvedVideo)) {
    throw new Error(`Reference video not found: ${resolvedVideo}`);
  }

  const videoId =
    options.videoId ??
    path.basename(resolvedVideo, path.extname(resolvedVideo)).replace(/[^a-zA-Z0-9_-]/g, '-');
  const videoSha256 = computeFileSha256(resolvedVideo);

  const reaPython = resolveReaVideoPython();
  const effectiveEngine =
    engine === 'ffmpeg'
      ? 'ffmpeg-local-fallback'
      : engine === 'rea-video'
        ? 'rea-video'
        : reaPython
          ? 'rea-video'
          : 'ffmpeg-local-fallback';

  if (effectiveEngine === 'rea-video' && !reaPython) {
    throw new Error(
      'rea-video engine requested, but .venv-reference was not found. Use --engine=ffmpeg or install .venv-reference.',
    );
  }

  const dependencyHash = computeDependencyHash({
    videoSha256,
    analyzerVersion: ANALYZER_VERSION,
    engine: effectiveEngine,
    reaVideoCommit: effectiveEngine === 'rea-video' ? REA_VIDEO_PINNED_COMMIT : 'none',
    dataOrigin,
  });
  const cacheKey = `${videoId}-${videoSha256.slice(0, 12)}`;
  const store = new FileCacheStore(cacheDir);
  const analysisArtifactPath = path.join(cacheDir, 'reference', `${cacheKey}.analysis.json`);

  if (!forceRefresh) {
    const cached = store.readValid('reference', cacheKey, dependencyHash);
    if (cached && cached.payload) {
      const parsed = ReferenceAnalysisSchema.safeParse(cached.payload);
      if (parsed.success) {
        return {
          analysis: parsed.data,
          cacheHit: true,
          dependencyHash,
          cacheKey,
        };
      }
    }
  }

  const workOutDir = path.join(cacheDir, 'reference', `${cacheKey}-rea-out`);
  const analysis =
    effectiveEngine === 'rea-video' && reaPython
      ? runReaVideoOffline({
          pythonExe: reaPython,
          videoPath: resolvedVideo,
          workOutDir,
          videoId,
          videoSha256,
          dataOrigin,
        })
      : analyzeWithFfmpegFallback({
          videoPath: resolvedVideo,
          videoId,
          videoSha256,
          dataOrigin,
        });

  fs.mkdirSync(path.dirname(analysisArtifactPath), { recursive: true });
  fs.writeFileSync(analysisArtifactPath, `${JSON.stringify(analysis, null, 2)}\n`, 'utf8');

  store.write({
    key: cacheKey,
    namespace: 'reference',
    dependencyHash,
    inputsMeta: {
      videoPath: path.basename(resolvedVideo),
      videoSha256,
      analyzerVersion: ANALYZER_VERSION,
      engine: effectiveEngine,
      dataOrigin,
    },
    artifactPaths: [analysisArtifactPath],
    payload: analysis,
  });

  return {
    analysis,
    cacheHit: false,
    dependencyHash,
    cacheKey,
  };
}
