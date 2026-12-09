import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, selectComposition } from '@remotion/renderer';
import type { QualityProfile } from '../../contracts/brief.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import {
  RenderManifestSchema,
  type RenderSegmentRecord,
} from '../../contracts/render-cache.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import {
  isSegmentCacheValid,
  loadRenderManifest,
  planRenderSegments,
  RENDER_ENGINE_VERSION,
  saveRenderManifestAtomic,
} from '../../src/render/segment-renderer.ts';

const DEFAULT_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function resolveChrome(): string | undefined {
  if (process.env.REMOTION_CHROME_EXECUTABLE && fs.existsSync(process.env.REMOTION_CHROME_EXECUTABLE)) {
    return process.env.REMOTION_CHROME_EXECUTABLE;
  }
  return fs.existsSync(DEFAULT_CHROME) ? DEFAULT_CHROME : undefined;
}

function getFlag(args: string[], prefix: string): string | undefined {
  const hit = args.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

function atomicRename(tmpPath: string, finalPath: string) {
  fs.mkdirSync(path.dirname(finalPath), { recursive: true });
  if (fs.existsSync(finalPath)) fs.rmSync(finalPath, { force: true });
  fs.renameSync(tmpPath, finalPath);
}

function runFfmpeg(args: string[]) {
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
}

function probeMedia(filePath: string) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { encoding: 'utf8' },
  );
  return JSON.parse(out) as {
    format?: { duration?: string; size?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      r_frame_rate?: string;
      nb_frames?: string;
      pix_fmt?: string;
      color_space?: string;
    }>;
  };
}

async function main() {
  const argv = process.argv.slice(2);
  const timelineArg = argv[0];
  const outArg = argv[1];
  if (!timelineArg || !outArg) {
    console.error(
      'Usage: node scripts/render/render-longform.ts <timeline.json> <out.mp4> [--quality=preview|final] [--audio=master.wav] [--composition=Cinematic16x9] [--gl=angle|swiftshader] [--crf=18] [--concurrency=2]',
    );
    process.exit(1);
  }

  const root = process.cwd();
  const timelinePath = path.resolve(root, timelineArg);
  const outPath = path.resolve(root, outArg);
  const quality = (getFlag(argv, '--quality=') ?? 'final') as QualityProfile;
  const compositionId = getFlag(argv, '--composition=') ?? 'Cinematic16x9';
  const audioArg = getFlag(argv, '--audio=');
  const glMode = (getFlag(argv, '--gl=') ?? 'angle') as 'angle' | 'swiftshader';
  const crf = Number(getFlag(argv, '--crf=') ?? (quality === 'preview' ? '23' : '18'));
  const concurrency = Number(getFlag(argv, '--concurrency=') ?? '2');
  const chapterFilter = getFlag(argv, '--chapter=');
  const endShotFilter = getFlag(argv, '--end-shot=');

  const visualRegistry = VisualRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
  );
  const timeline = CompiledTimelineSchema.parse(
    JSON.parse(fs.readFileSync(timelinePath, 'utf8')),
  );

  const scale = quality === 'preview' && timeline.width === 1920 ? 0.5 : 1;
  const effectiveWidth = Math.round(timeline.width * scale);
  const effectiveHeight = Math.round(timeline.height * scale);

  const cacheDir = path.join(root, '.cache', 'render-segments', timeline.briefId, quality);
  fs.mkdirSync(cacheDir, { recursive: true });
  const manifestPath = path.join(cacheDir, 'render-manifest.json');
  const previousManifest = loadRenderManifest(manifestPath);

  const planned = planRenderSegments(timeline, {
    visualRegistry,
    qualityProfile: quality,
    engineVersion: RENDER_ENGINE_VERSION,
  });

  const endShotSpec = endShotFilter
    ? timeline.shots.find((s) => s.id === endShotFilter)
    : undefined;
  if (endShotFilter && !endShotSpec) {
    throw new Error(`No shot matched --end-shot=${endShotFilter}`);
  }
  const sliceEndFrame = endShotSpec ? endShotSpec.globalEndFrame : undefined;

  const targetSegments = chapterFilter
    ? planned.filter((seg) => seg.chapterId === chapterFilter)
    : sliceEndFrame !== undefined
      ? planned.filter((seg) => seg.startFrame < sliceEndFrame)
      : planned;
  if (chapterFilter && targetSegments.length === 0) {
    throw new Error(`No segments matched --chapter=${chapterFilter}`);
  }

  const chromePath = resolveChrome();
  const inputProps = { timeline, qualityProfile: quality };

  const recordsById = new Map<string, RenderSegmentRecord>();
  for (const prevSeg of previousManifest?.segments ?? []) {
    if (fs.existsSync(path.resolve(root, prevSeg.outputPath))) {
      recordsById.set(prevSeg.segmentId, { ...prevSeg, status: 'cached' });
    }
  }

  let cacheHits = 0;
  let cacheMisses = 0;
  let needsRenderCount = 0;

  for (const seg of targetSegments) {
    const segPath = path.join(cacheDir, `${seg.segmentId}.mp4`);
    if (isSegmentCacheValid(seg, previousManifest, segPath)) {
      cacheHits += 1;
    } else {
      needsRenderCount += 1;
    }
  }

  let serveUrl: string | undefined;
  let browser: Awaited<ReturnType<typeof openBrowser>> | undefined;
  const webglIssues: string[] = [];

  try {
    if (needsRenderCount > 0) {
      const bundleStarted = performance.now();
      serveUrl = await bundle({
        entryPoint: path.join(root, 'src/index.ts'),
        outDir: path.join(cacheDir, 'bundle'),
        publicDir: path.join(root, 'public'),
        webpackOverride: (config) => ({
          ...config,
          resolve: {
            ...config.resolve,
            extensionAlias: {
              '.ts': ['.ts', '.tsx', '.js'],
              '.tsx': ['.tsx', '.ts', '.js'],
              '.js': ['.ts', '.tsx', '.js'],
            },
          },
        }),
      });
      console.log(`Bundled in ${((performance.now() - bundleStarted) / 1000).toFixed(2)}s`);

      browser = await openBrowser('chrome', {
        browserExecutable: chromePath,
        chromiumOptions: { gl: glMode },
        logLevel: 'warn',
      });
    }

    const onBrowserLog = ({ type, text }: { type: string; text: string }) => {
      if (/webgl|context lost/i.test(text) || type === 'error') {
        webglIssues.push(`${type}: ${text}`);
      }
    };

    const composition =
      serveUrl && browser
        ? await selectComposition({
            serveUrl,
            id: compositionId,
            inputProps,
            puppeteerInstance: browser,
            logLevel: 'warn',
            onBrowserLog,
          })
        : undefined;

    for (const seg of targetSegments) {
      const segPath = path.join(cacheDir, `${seg.segmentId}.mp4`);
      const cached = isSegmentCacheValid(seg, previousManifest, segPath);

      if (cached) {
        recordsById.set(seg.segmentId, {
          ...cached,
          status: 'cached',
        });
        console.log(`[cache HIT ] ${seg.segmentId} (frames ${seg.startFrame}-${seg.endFrame - 1})`);
        continue;
      }

      cacheMisses += 1;
      const tmpSeg = `${segPath}.${crypto.randomBytes(4).toString('hex')}.tmp.mp4`;
      const started = performance.now();
      console.log(`[cache MISS] rendering ${seg.segmentId} (frames ${seg.startFrame}-${seg.endFrame - 1})...`);

      await renderMedia({
        serveUrl: serveUrl!,
        composition: composition!,
        inputProps,
        puppeteerInstance: browser!,
        codec: 'h264',
        scale,
        crf,
        concurrency,
        pixelFormat: 'yuv420p',
        colorSpace: 'bt709',
        muted: true,
        frameRange: [seg.startFrame, seg.endFrame - 1],
        outputLocation: tmpSeg,
        logLevel: 'warn',
        onBrowserLog,
      });

      atomicRename(tmpSeg, segPath);
      const wallMs = Math.round(performance.now() - started);

      recordsById.set(seg.segmentId, {
        segmentId: seg.segmentId,
        ...(seg.chapterId ? { chapterId: seg.chapterId } : {}),
        shotIds: seg.shotIds,
        startFrame: seg.startFrame,
        endFrame: seg.endFrame,
        frameCount: seg.frameCount,
        dependencyHash: seg.dependencyHash,
        outputPath: path.relative(root, segPath),
        status: 'rendered',
        renderWallMs: wallMs,
        renderedAt: new Date().toISOString(),
      });

      const mergedRecords = planned
        .map((p) => recordsById.get(p.segmentId))
        .filter((r): r is RenderSegmentRecord => Boolean(r));

      saveRenderManifestAtomic(
        manifestPath,
        RenderManifestSchema.parse({
          schemaVersion: '1.0',
          briefId: timeline.briefId,
          engineVersion: RENDER_ENGINE_VERSION,
          qualityProfile: quality,
          width: effectiveWidth,
          height: effectiveHeight,
          fps: timeline.fps,
          segments: mergedRecords,
          cacheHits,
          cacheMisses,
          updatedAt: new Date().toISOString(),
        }),
      );
    }
  } finally {
    await browser?.close({ silent: true });
  }

  const records = targetSegments
    .map((p) => recordsById.get(p.segmentId))
    .filter((r): r is RenderSegmentRecord => Boolean(r));

  if (chapterFilter) {
    const mergedRecords = planned
      .map((p) => recordsById.get(p.segmentId))
      .filter((r): r is RenderSegmentRecord => Boolean(r));
    saveRenderManifestAtomic(
      manifestPath,
      RenderManifestSchema.parse({
        schemaVersion: '1.0',
        briefId: timeline.briefId,
        engineVersion: RENDER_ENGINE_VERSION,
        qualityProfile: quality,
        width: effectiveWidth,
        height: effectiveHeight,
        fps: timeline.fps,
        segments: mergedRecords,
        cacheHits,
        cacheMisses,
        updatedAt: new Date().toISOString(),
      }),
    );
    console.log(
      JSON.stringify(
        {
          chapter: chapterFilter,
          quality,
          segments: records.length,
          cacheHits,
          cacheMisses,
          webglIssues,
        },
        null,
        2,
      ),
    );
    return;
  }

  const concatListPath = path.join(cacheDir, 'concat.txt');
  fs.writeFileSync(
    concatListPath,
    records.map((r) => `file '${path.resolve(root, r.outputPath).replace(/\\/g, '/')}'`).join('\n') + '\n',
    'utf8',
  );

  const tmpVideoOnly = path.join(cacheDir, `video-concat.${crypto.randomBytes(4).toString('hex')}.tmp.mp4`);
  runFfmpeg([
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatListPath,
    '-c:v',
    'copy',
    tmpVideoOnly,
  ]);

  const tmpFinal = `${outPath}.${crypto.randomBytes(4).toString('hex')}.tmp.mp4`;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  if (audioArg) {
    const audioPath = path.resolve(root, audioArg);
    const sliceSeconds = sliceEndFrame !== undefined ? sliceEndFrame / timeline.fps : undefined;
    const videoSliceArgs =
      sliceSeconds !== undefined && records.at(-1) && records.at(-1)!.endFrame > sliceEndFrame!
        ? ['-t', String(sliceSeconds)]
        : [];
    const audioSliceArgs = sliceSeconds !== undefined ? ['-t', String(sliceSeconds)] : [];
    runFfmpeg([
      '-y',
      ...videoSliceArgs,
      '-i',
      tmpVideoOnly,
      ...audioSliceArgs,
      '-i',
      audioPath,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      ...(videoSliceArgs.length ? ['-c:v', 'libx264', '-crf', String(crf), '-pix_fmt', 'yuv420p'] : ['-c:v', 'copy']),
      '-c:a',
      'aac',
      '-b:a',
      '256k',
      '-shortest',
      '-movflags',
      '+faststart',
      tmpFinal,
    ]);
    fs.rmSync(tmpVideoOnly, { force: true });
  } else {
    atomicRename(tmpVideoOnly, tmpFinal);
  }

  atomicRename(tmpFinal, outPath);

  const probe = probeMedia(outPath);
  const vStream = probe.streams?.find((s) => s.codec_type === 'video');
  const aStream = probe.streams?.find((s) => s.codec_type === 'audio');

  saveRenderManifestAtomic(
    manifestPath,
    RenderManifestSchema.parse({
      schemaVersion: '1.0',
      briefId: timeline.briefId,
      engineVersion: RENDER_ENGINE_VERSION,
      qualityProfile: quality,
      width: effectiveWidth,
      height: effectiveHeight,
      fps: timeline.fps,
      segments: records,
      cacheHits,
      cacheMisses,
      finalOutputPath: path.relative(root, outPath),
      updatedAt: new Date().toISOString(),
    }),
  );

  console.log(
    JSON.stringify(
      {
        outPath: path.relative(root, outPath),
        quality,
        cacheHits,
        cacheMisses,
        hitRate: Number((cacheHits / Math.max(1, cacheHits + cacheMisses)).toFixed(3)),
        webglIssues,
        videoStream: vStream,
        audioStream: aStream ? { codec: aStream.codec_name } : null,
        durationSec: probe.format?.duration,
        sizeBytes: probe.format?.size,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
