import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';

const DEFAULT_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function resolveChrome(): string | undefined {
  if (process.env.REMOTION_CHROME_EXECUTABLE && fs.existsSync(process.env.REMOTION_CHROME_EXECUTABLE)) {
    return process.env.REMOTION_CHROME_EXECUTABLE;
  }
  return fs.existsSync(DEFAULT_CHROME) ? DEFAULT_CHROME : undefined;
}

async function main() {
  const timelineArg = process.argv[2];
  const outSheetArg = process.argv[3];
  if (!timelineArg || !outSheetArg) {
    console.error('Usage: node scripts/render/contact-sheet.ts <timeline.json> <out-contact-sheet.png>');
    process.exit(1);
  }

  const root = process.cwd();
  const timeline = CompiledTimelineSchema.parse(
    JSON.parse(fs.readFileSync(path.resolve(root, timelineArg), 'utf8')),
  );
  const outSheet = path.resolve(root, outSheetArg);
  const framesDir = path.join(path.dirname(outSheet), 'shot-keyframes');
  fs.mkdirSync(framesDir, { recursive: true });

  const inputProps = { timeline, qualityProfile: 'preview' as const };
  const serveUrl = await bundle({
    entryPoint: path.join(root, 'src/index.ts'),
    outDir: path.join(root, '.cache/render-segments', timeline.briefId, 'sheet-bundle'),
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

  const browser = await openBrowser('chrome', {
    browserExecutable: resolveChrome(),
    chromiumOptions: { gl: 'angle' },
    logLevel: 'warn',
  });

  try {
    const composition = await selectComposition({
      serveUrl,
      id: 'Cinematic16x9',
      inputProps,
      puppeteerInstance: browser,
      logLevel: 'warn',
    });

    for (let i = 0; i < timeline.shots.length; i++) {
      const sh = timeline.shots[i];
      const targetFrame = Math.min(
        sh.globalEndFrame - 1,
        sh.globalStartFrame + Math.round(sh.localDurationFrames * 0.55),
      );
      const outPng = path.join(
        framesDir,
        `frame-${String(i + 1).padStart(3, '0')}.png`,
      );
      await renderStill({
        serveUrl,
        composition,
        inputProps,
        puppeteerInstance: browser,
        frame: targetFrame,
        scale: 0.5,
        output: outPng,
        logLevel: 'warn',
      });
      console.log(`Shot ${sh.id} -> frame ${targetFrame}`);
    }
  } finally {
    await browser.close({ silent: true });
  }

  const cols = 4;
  const rows = Math.ceil(timeline.shots.length / cols);
  const seqPattern = path.join(framesDir, 'frame-%03d.png');
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-framerate',
      '1',
      '-i',
      seqPattern,
      '-vf',
      `scale=480:270,tile=${cols}x${rows}:padding=6:margin=6:color=0x0E1420`,
      '-frames:v',
      '1',
      outSheet,
    ],
    { stdio: 'inherit' },
  );
  console.log(`Contact sheet saved: ${path.relative(root, outSheet)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
