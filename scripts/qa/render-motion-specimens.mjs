import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';

const outDir = path.resolve(process.argv[2] ?? 'out/phase10b-review-assets');
fs.mkdirSync(outDir, { recursive: true });
const chrome =
  process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);

const serveUrl = await bundle({
  entryPoint: path.resolve('tests/visual/motion-review-entry.tsx'),
  outDir: path.resolve('.cache/specimen-bundle'),
  publicDir: path.resolve('public'),
  enableCaching: true,
  webpackOverride: (config) => ({
    ...config,
    resolve: {
      ...config.resolve,
      extensionAlias: { '.ts': ['.ts', '.tsx', '.js'], '.tsx': ['.tsx', '.ts', '.js'], '.js': ['.ts', '.tsx', '.js'] },
    },
  }),
});

const browser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
try {
  const composition = await selectComposition({
    serveUrl,
    id: 'MotionSpecimens',
    puppeteerInstance: browser,
    logLevel: 'warn',
  });
  const pngPath = path.join(outDir, 'original-asset-character-sheet.png');
  const webpPath = path.join(outDir, 'original-asset-character-sheet.webp');
  await renderStill({
    serveUrl,
    composition,
    frame: 0,
    output: pngPath,
    puppeteerInstance: browser,
    logLevel: 'warn',
  });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', pngPath, '-c:v', 'libwebp', '-quality', '94', webpPath], {
    windowsHide: true,
  });
  fs.rmSync(pngPath, { force: true });
  console.log(JSON.stringify({ webpPath, bytes: fs.statSync(webpPath).size }));
} finally {
  await browser.close({ silent: false });
}
