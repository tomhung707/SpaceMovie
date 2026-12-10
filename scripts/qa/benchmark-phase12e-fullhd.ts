import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

interface CodecRun {
  label: 'png-c4' | 'jpeg-q90-c4';
  imageFormat: 'png' | 'jpeg';
  jpegQuality: number | null;
  concurrency: number;
  outputPath: string;
  wallMs: number;
  msPerFrame: number;
  sizeBytes: number;
  sha256: string;
  width: number;
  height: number;
  durationSec: number;
  fps: number;
}

const ROOT = process.cwd();
const PROJECT_SLUG = 'cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat';
const OUT_DIR = path.join(ROOT, 'out', 'phase12e', 'fullhd-canary');
const SHEETS_DIR = path.join(ROOT, 'out', 'phase12e', 'contact-sheets');
const METRICS_PATH = path.join(ROOT, 'out', 'phase12e', 'metrics', 'fullhd-canary.json');
const REVIEW_MP4 = path.join(ROOT, 'out', 'review', 'phase12e-fullhd-quality-canary.mp4');
const FRAMES_RANGE = '0-299';
const FRAME_COUNT = 300;

function sha256File(filePath: string): string {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function ffprobeVideo(filePath: string) {
  const raw = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration,size,bit_rate:stream=codec_name,width,height,r_frame_rate',
      '-of',
      'json',
      filePath,
    ],
    { encoding: 'utf8' },
  );
  const parsed = JSON.parse(raw);
  const videoStream = (parsed.streams ?? []).find((s: { width?: number }) => typeof s.width === 'number') ?? {};
  const rateParts = String(videoStream.r_frame_rate ?? '30/1').split('/');
  const fps = rateParts.length === 2 ? Number(rateParts[0]) / Number(rateParts[1]) : Number(rateParts[0] || 30);
  return {
    width: Number(videoStream.width ?? 0),
    height: Number(videoStream.height ?? 0),
    durationSec: Number(parsed.format?.duration ?? 0),
    sizeBytes: Number(parsed.format?.size ?? fs.statSync(filePath).size),
    fps,
  };
}

function renderVariant(
  propsPath: string,
  publicDir: string,
  outMp4: string,
  label: 'png-c4' | 'jpeg-q90-c4',
  imageFormat: 'png' | 'jpeg',
  jpegQuality: number | null,
): CodecRun {
  const remotionBin = path.join(ROOT, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
  const args = [
    remotionBin,
    'render',
    'src/index.ts',
    'Demo',
    outMp4,
    '--props',
    propsPath,
    '--public-dir',
    publicDir,
    '--scale=1',
    '--concurrency=4',
    `--frames=${FRAMES_RANGE}`,
    `--image-format=${imageFormat}`,
    '--overwrite',
  ];
  if (imageFormat === 'jpeg' && jpegQuality !== null) {
    args.push(`--jpeg-quality=${jpegQuality}`);
  }

  const t0 = performance.now();
  const proc = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: 'pipe',
  });
  const wallMs = Math.round(performance.now() - t0);
  if (proc.status !== 0) {
    throw new Error(`Remotion render failed (${label}):\n${proc.stderr || proc.stdout}`);
  }

  const probe = ffprobeVideo(outMp4);
  return {
    label,
    imageFormat,
    jpegQuality,
    concurrency: 4,
    outputPath: outMp4,
    wallMs,
    msPerFrame: Number((wallMs / FRAME_COUNT).toFixed(2)),
    sizeBytes: probe.sizeBytes,
    sha256: sha256File(outMp4),
    width: probe.width,
    height: probe.height,
    durationSec: probe.durationSec,
    fps: probe.fps,
  };
}

function measureSsimPsnr(distortedMp4: string, refMp4: string) {
  const proc = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-i',
      distortedMp4,
      '-i',
      refMp4,
      '-lavfi',
      'ssim;[0:v][1:v]psnr',
      '-f',
      'null',
      '-',
    ],
    { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' },
  );
  const stderr = proc.stderr ?? '';
  if (proc.status !== 0) {
    throw new Error(`SSIM/PSNR check failed:\n${stderr}`);
  }
  const ssimMatch = stderr.match(/SSIM\s+Y:([0-9.]+)[\s\S]*?All:([0-9.]+)/);
  const psnrMatch = stderr.match(/PSNR\s+y:([0-9.]+)[\s\S]*?average:([0-9.]+)/);
  return {
    ssimAll: ssimMatch ? Number(ssimMatch[2]) : null,
    ssimY: ssimMatch ? Number(ssimMatch[1]) : null,
    psnrAvgDb: psnrMatch ? Number(psnrMatch[2]) : null,
    psnrYDb: psnrMatch ? Number(psnrMatch[1]) : null,
  };
}

function buildZoomedCropSheet(pngMp4: string, jpegMp4: string, outSheet: string) {
  // Frames at 1080x1920:
  // Frame 45 (~1.5s): Hook TomHung + yellow sparks + Earth curved limb
  // Frame 145 (~4.8s): Hero metric '≈ 1,3 giây' + Earth rim glow
  // Frame 270 (~9.0s): Top headline typography + dark deep-space gradient
  const crops = [
    { frame: 45, w: 360, h: 200, x: 140, y: 1200, name: 'F045 TomHung & Earth rim (2x)' },
    { frame: 145, w: 360, h: 200, x: 360, y: 1120, name: 'F145 Metric text & Earth glow (2x)' },
    { frame: 270, w: 360, h: 200, x: 360, y: 260, name: 'F270 Headline & dark gradient (2x)' },
  ];

  const rowPaths: string[] = [];
  for (let i = 0; i < crops.length; i += 1) {
    const c = crops[i];
    const rowOut = path.join(OUT_DIR, `crop-row-${i}.png`);
    const filter = [
      `[0:v]select=eq(n\\,${c.frame}),crop=${c.w}:${c.h}:${c.x}:${c.y},scale=${c.w * 2}:${c.h * 2}:flags=neighbor,pad=${c.w * 2 + 12}:${c.h * 2 + 44}:6:36:color=#0a1220,drawtext=text='PNG c=4 | ${c.name}':x=10:y=10:fontsize=18:fontcolor=#f8fafc[left]`,
      `[1:v]select=eq(n\\,${c.frame}),crop=${c.w}:${c.h}:${c.x}:${c.y},scale=${c.w * 2}:${c.h * 2}:flags=neighbor,pad=${c.w * 2 + 12}:${c.h * 2 + 44}:6:36:color=#0a1220,drawtext=text='JPEG q=90 c=4 | ${c.name}':x=10:y=10:fontsize=18:fontcolor=#ffd166[right]`,
      `[left][right]hstack=inputs=2[row]`,
    ].join(';');
    const res = spawnSync(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-y', '-i', pngMp4, '-i', jpegMp4, '-filter_complex', filter, '-map', '[row]', '-frames:v', '1', rowOut],
      { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' },
    );
    if (res.status !== 0) {
      throw new Error(`Crop extraction failed on frame ${c.frame}: ${res.stderr}`);
    }
    rowPaths.push(rowOut);
  }

  const stackRes = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      rowPaths[0],
      '-i',
      rowPaths[1],
      '-i',
      rowPaths[2],
      '-filter_complex',
      '[0:v][1:v][2:v]vstack=inputs=3[out]',
      '-map',
      '[out]',
      '-c:v',
      'libwebp',
      '-quality',
      '90',
      '-lossless',
      '0',
      outSheet,
    ],
    { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' },
  );
  if (stackRes.status !== 0) {
    throw new Error(`Crop sheet stacking failed: ${stackRes.stderr}`);
  }
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(SHEETS_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(METRICS_PATH), { recursive: true });
  fs.mkdirSync(path.dirname(REVIEW_MP4), { recursive: true });

  const projectOut = path.join(ROOT, 'out', PROJECT_SLUG);
  const propsPath = path.join(projectOut, 'render-props.json');
  const publicDir = path.join(projectOut, 'staged-public');
  if (!fs.existsSync(propsPath) || !fs.existsSync(publicDir)) {
    throw new Error(`Missing standalone render-props or staged-public in ${projectOut}`);
  }

  const pngMp4 = path.join(OUT_DIR, 'fullhd-png-c4-10s.mp4');
  const jpegMp4 = path.join(OUT_DIR, 'fullhd-jpeg-q90-c4-10s.mp4');
  const cropSheet = path.join(SHEETS_DIR, 'fullhd-png-vs-jpeg-crops.webp');
  const recomputeOnly = process.argv.includes('--recompute-only');

  let pngRun: CodecRun;
  let jpegRun: CodecRun;
  if (recomputeOnly && fs.existsSync(METRICS_PATH) && fs.existsSync(pngMp4) && fs.existsSync(jpegMp4)) {
    const prev = JSON.parse(fs.readFileSync(METRICS_PATH, 'utf8'));
    pngRun = prev.runs[0];
    jpegRun = prev.runs[1];
    console.log('Reusing existing 1080p PNG/JPEG renders for SSIM + crop sheet verification...');
  } else {
    console.log('Rendering sequential Full HD PNG c=4 canary (frames 0-299)...');
    pngRun = renderVariant(propsPath, publicDir, pngMp4, 'png-c4', 'png', null);
    console.log(`PNG done in ${(pngRun.wallMs / 1000).toFixed(2)}s (${pngRun.msPerFrame} ms/frame), ${pngRun.sizeBytes} bytes`);

    console.log('Rendering sequential Full HD JPEG q=90 c=4 canary (frames 0-299)...');
    jpegRun = renderVariant(propsPath, publicDir, jpegMp4, 'jpeg-q90-c4', 'jpeg', 90);
    console.log(`JPEG done in ${(jpegRun.wallMs / 1000).toFixed(2)}s (${jpegRun.msPerFrame} ms/frame), ${jpegRun.sizeBytes} bytes`);
  }

  const quality = measureSsimPsnr(jpegMp4, pngMp4);
  console.log(`SSIM All=${quality.ssimAll}, PSNR Avg=${quality.psnrAvgDb} dB`);

  buildZoomedCropSheet(pngMp4, jpegMp4, cropSheet);

  fs.copyFileSync(jpegMp4, REVIEW_MP4);
  const reviewBytes = fs.statSync(REVIEW_MP4).size;
  const full50sEstimatedPngSec = Number(((pngRun.wallMs / 1000) * 5).toFixed(1));
  const full50sEstimatedJpegSec = Number(((jpegRun.wallMs / 1000) * 5).toFixed(1));
  const speedupRatio = Number((pngRun.wallMs / jpegRun.wallMs).toFixed(2));

  const report = {
    schemaVersion: '1.0',
    sourceProjectId: PROJECT_SLUG,
    framesRendered: FRAME_COUNT,
    frameRange: FRAMES_RANGE,
    resolution: '1080x1920',
    fps: 30,
    runs: [pngRun, jpegRun],
    comparison: {
      speedupFactorJpegOverPng: speedupRatio,
      wallTimeSavedPct: Number((((pngRun.wallMs - jpegRun.wallMs) / pngRun.wallMs) * 100).toFixed(2)),
      estimatedFull50sSec: {
        pngC4: full50sEstimatedPngSec,
        jpegQ90C4: full50sEstimatedJpegSec,
      },
      ssim: quality.ssimAll,
      ssimY: quality.ssimY,
      psnrAvgDb: quality.psnrAvgDb,
      psnrYDb: quality.psnrYDb,
      cropSheetPath: cropSheet,
      reviewCanaryMp4Path: REVIEW_MP4,
      reviewCanaryMp4Bytes: reviewBytes,
      reviewCanaryMp4Sha256: sha256File(REVIEW_MP4),
    },
  };

  fs.writeFileSync(METRICS_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`Saved Full HD canary report to ${METRICS_PATH}`);
}

main();
