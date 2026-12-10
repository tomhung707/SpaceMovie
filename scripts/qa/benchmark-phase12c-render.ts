import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

interface BenchmarkCase {
  id: string;
  label: string;
  scale: number;
  width: number;
  height: number;
  framesRange: string;
  frameCount: number;
  concurrency: number;
  imageFormat: 'png' | 'jpeg';
  jpegQuality?: number;
  baselineCompareId?: string;
}

interface BenchmarkResult {
  id: string;
  label: string;
  scale: number;
  resolution: string;
  frameCount: number;
  concurrency: number;
  imageFormat: 'png' | 'jpeg';
  jpegQuality: number | null;
  wallMs: number;
  msPerFrame: number;
  outputBytes: number;
  ssimVsPng: number | null;
  psnrDbVsPng: number | null;
  outFile: string;
}

const DEFAULT_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function parseFfmpegQualityMetrics(stderrText: string): { ssim: number | null; psnrDb: number | null } {
  const ssimMatch = stderrText.match(/All:([0-9]+(?:\.[0-9]+)?)/);
  const psnrMatch = stderrText.match(/average:([0-9]+(?:\.[0-9]+)?|inf)/);
  return {
    ssim: ssimMatch ? Number(Number(ssimMatch[1]).toFixed(6)) : null,
    psnrDb: psnrMatch
      ? psnrMatch[1] === 'inf'
        ? 99.99
        : Number(Number(psnrMatch[1]).toFixed(3))
      : null,
  };
}

function measureQualityVsReference(testMp4: string, refMp4: string): { ssim: number | null; psnrDb: number | null } {
  const res = spawnSync(
    'ffmpeg',
    [
      '-i',
      testMp4,
      '-i',
      refMp4,
      '-lavfi',
      '[0:v][1:v]ssim;[0:v][1:v]psnr',
      '-f',
      'null',
      '-',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  if (res.status !== 0) {
    throw new Error(`ffmpeg ssim/psnr failed (exit=${res.status}): ${res.stderr ?? ''}`);
  }
  return parseFfmpegQualityMetrics(`${res.stderr ?? ''}\n${res.stdout ?? ''}`);
}

function measureQualitySafe(testMp4: string, refMp4: string): { ssim: number | null; psnrDb: number | null } {
  try {
    return measureQualityVsReference(testMp4, refMp4);
  } catch (err: unknown) {
    const stderr =
      err && typeof err === 'object' && 'stderr' in err
        ? String((err as { stderr?: unknown }).stderr ?? '')
        : '';
    return parseFfmpegQualityMetrics(stderr);
  }
}

function main() {
  const root = process.cwd();
  const projectSlug = 'cosmic-phase12c-universe-regression';
  const outProjectDir = path.join(root, 'out', projectSlug);
  const propsPath = path.join(outProjectDir, 'render-props.json');
  const stagedPublicDir = path.join(outProjectDir, 'staged-public');
  const remotionBin = path.join(root, 'node_modules/@remotion/cli/remotion-cli.js');
  const benchDir = path.join(root, 'out/phase12cd/benchmark-clips');
  const metricsPath = path.join(root, 'out/phase12cd/metrics/render-benchmark.json');

  if (!fs.existsSync(propsPath) || !fs.existsSync(stagedPublicDir)) {
    throw new Error(
      `Missing ${propsPath} or ${stagedPublicDir}. Run studio-cli on projects/${projectSlug} first.`,
    );
  }

  fs.mkdirSync(benchDir, { recursive: true });
  fs.mkdirSync(path.dirname(metricsPath), { recursive: true });

  const cases: BenchmarkCase[] = [
    {
      id: '540p_png_c3_cold',
      label: '540x960 PNG c=3 (cold baseline)',
      scale: 0.5,
      width: 540,
      height: 960,
      framesRange: '0-149',
      frameCount: 150,
      concurrency: 3,
      imageFormat: 'png',
    },
    {
      id: '540p_png_c2_warm',
      label: '540x960 PNG c=2 (warm)',
      scale: 0.5,
      width: 540,
      height: 960,
      framesRange: '0-149',
      frameCount: 150,
      concurrency: 2,
      imageFormat: 'png',
    },
    {
      id: '540p_png_c4_warm',
      label: '540x960 PNG c=4 (warm)',
      scale: 0.5,
      width: 540,
      height: 960,
      framesRange: '0-149',
      frameCount: 150,
      concurrency: 4,
      imageFormat: 'png',
    },
    {
      id: '540p_png_c6_warm',
      label: '540x960 PNG c=6 (warm)',
      scale: 0.5,
      width: 540,
      height: 960,
      framesRange: '0-149',
      frameCount: 150,
      concurrency: 6,
      imageFormat: 'png',
    },
    {
      id: '540p_jpeg_q80_c4',
      label: '540x960 JPEG q=80 c=4',
      scale: 0.5,
      width: 540,
      height: 960,
      framesRange: '0-149',
      frameCount: 150,
      concurrency: 4,
      imageFormat: 'jpeg',
      jpegQuality: 80,
      baselineCompareId: '540p_png_c4_warm',
    },
    {
      id: '540p_jpeg_q90_c4',
      label: '540x960 JPEG q=90 c=4',
      scale: 0.5,
      width: 540,
      height: 960,
      framesRange: '0-149',
      frameCount: 150,
      concurrency: 4,
      imageFormat: 'jpeg',
      jpegQuality: 90,
      baselineCompareId: '540p_png_c4_warm',
    },
    {
      id: '1080p_png_c4',
      label: '1080x1920 PNG c=4 (90f canary)',
      scale: 1,
      width: 1080,
      height: 1920,
      framesRange: '0-89',
      frameCount: 90,
      concurrency: 4,
      imageFormat: 'png',
    },
    {
      id: '1080p_jpeg_q90_c4',
      label: '1080x1920 JPEG q=90 c=4 (90f canary)',
      scale: 1,
      width: 1080,
      height: 1920,
      framesRange: '0-89',
      frameCount: 90,
      concurrency: 4,
      imageFormat: 'jpeg',
      jpegQuality: 90,
      baselineCompareId: '1080p_png_c4',
    },
  ];

  const results: BenchmarkResult[] = [];
  const outFiles = new Map<string, string>();

  for (const c of cases) {
    const outFile = path.join(benchDir, `${c.id}.mp4`);
    const args = [
      remotionBin,
      'render',
      'src/index.ts',
      'Demo',
      outFile,
      '--props',
      propsPath,
      '--public-dir',
      stagedPublicDir,
      `--scale=${c.scale}`,
      `--concurrency=${c.concurrency}`,
      `--image-format=${c.imageFormat}`,
      `--frames=${c.framesRange}`,
      '--log=error',
    ];
    if (c.imageFormat === 'jpeg' && c.jpegQuality !== undefined) {
      args.push(`--jpeg-quality=${c.jpegQuality}`);
    }
    if (fs.existsSync(DEFAULT_CHROME)) {
      args.push('--browser-executable', DEFAULT_CHROME);
    }

    console.log(`[benchmark] running ${c.id}...`);
    const t0 = performance.now();
    execFileSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
    const wallMs = Math.round(performance.now() - t0);
    const bytes = fs.statSync(outFile).size;
    outFiles.set(c.id, outFile);

    let ssimVsPng: number | null = null;
    let psnrDbVsPng: number | null = null;
    if (c.baselineCompareId) {
      const refFile = outFiles.get(c.baselineCompareId);
      if (refFile && fs.existsSync(refFile)) {
        const q = measureQualitySafe(outFile, refFile);
        ssimVsPng = q.ssim;
        psnrDbVsPng = q.psnrDb;
      }
    }

    const row: BenchmarkResult = {
      id: c.id,
      label: c.label,
      scale: c.scale,
      resolution: `${c.width}x${c.height}`,
      frameCount: c.frameCount,
      concurrency: c.concurrency,
      imageFormat: c.imageFormat,
      jpegQuality: c.jpegQuality ?? null,
      wallMs,
      msPerFrame: Number((wallMs / c.frameCount).toFixed(2)),
      outputBytes: bytes,
      ssimVsPng,
      psnrDbVsPng,
      outFile: path.relative(root, outFile).replace(/\\/g, '/'),
    };
    results.push(row);
    console.log(
      `[benchmark] ${c.id}: ${wallMs}ms (${row.msPerFrame} ms/f), ${bytes} bytes` +
        (ssimVsPng !== null ? `, SSIM=${ssimVsPng}, PSNR=${psnrDbVsPng} dB` : ''),
    );
  }

  const payload = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    projectId: projectSlug,
    stagedPublicDir: path.relative(root, stagedPublicDir).replace(/\\/g, '/'),
    methodologyNotes: [
      'Uses staged public directory (episode-only audio assets) instead of full 505 MB public/ to match standalone pipeline behavior.',
      'Each run uses Remotion CLI render; 540p_png_c3_cold is first run (OS/webpack warm cache may speed up later warm runs).',
      '1080p cases measure 90 frames (3.0s) canary slice across hook and transition rather than full master render.',
    ],
    results,
  };
  fs.writeFileSync(metricsPath, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`[benchmark] saved ${path.relative(root, metricsPath).replace(/\\/g, '/')}`);
}

main();
