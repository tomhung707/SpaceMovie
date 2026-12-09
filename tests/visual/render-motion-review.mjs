import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const output = resolve('out/phase10b-visual-preview');
const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', windowsHide: true });
const ff = (args) => run('ffmpeg', ['-v', 'error', '-y', ...args]);
const samples = [
  { id: 'MotionPortrait', name: 'portrait', frames: [20, 42, 63, 88, 117, 153] },
  { id: 'MotionLandscape', name: 'landscape', frames: [22, 75, 95, 112, 174, 293] },
];

await mkdir(output, { recursive: true });
const webpackOverride = (config) => ({
  ...config, resolve: { ...config.resolve,
    extensionAlias: { '.ts': ['.ts', '.tsx', '.js'], '.tsx': ['.tsx', '.ts', '.js'], '.js': ['.ts', '.tsx', '.js'] },
  },
});
const serveUrl = await bundle({
  entryPoint: resolve('tests/visual/motion-review-entry.tsx'),
  outDir: resolve(output, 'renderer-bundle'),
  publicDir: resolve('public'),
  enableCaching: false,
  webpackOverride,
});
const chrome = process.env.REMOTION_CHROME_EXECUTABLE
  ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const browser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
const logs = new Set();
const shared = {
  serveUrl, puppeteerInstance: browser, logLevel: 'warn',
  onBrowserLog: ({ type, text }) => { if (type === 'warning' || type === 'error') logs.add(`${type}: ${text}`); },
};
const report = { fps: 30, timingSource: 'synthetic', audio: 'silent visual sample', previews: [], browserMessages: [] };

try {
  const specimen = await selectComposition({ ...shared, id: 'MotionSpecimens' });
  const specimenPng = resolve(output, 'specimens.png');
  await renderStill({ ...shared, composition: specimen, frame: 0, output: specimenPng });
  ff(['-i', specimenPng, '-c:v', 'libwebp', '-quality', '94', resolve(output, 'specimen-contact-sheet.webp')]);
  for (const { id, name, frames } of samples) {
    const composition = await selectComposition({ ...shared, id });
    const mp4 = resolve(output, `preview-${name}.mp4`);
    let nextUpdate = 0;
    await renderMedia({
      ...shared, composition, inputProps: composition.props, outputLocation: mp4, codec: 'h264',
      muted: true, scale: .5, concurrency: 4, onProgress: ({ renderedFrames }) => {
        if (renderedFrames >= nextUpdate) {
          console.log(`${id} ${renderedFrames}/${composition.durationInFrames} frames`);
          nextUpdate += 60;
        }
      },
    });
    await writeFile(resolve(output, `${name}-timeline.json`), `${JSON.stringify(composition.props.timeline, null, 2)}\n`);
    const select = frames.map((frame) => `eq(n\\,${frame})`).join('+');
    ff(['-i', mp4, '-vf', `select=${select},scale=${name === 'portrait' ? '270:480' : '480:270'},tile=3x2:padding=5:margin=5:color=0x0b1922`,
      '-frames:v', '1', '-an', '-c:v', 'libwebp', '-quality', '92', resolve(output, `${name}-contact-sheet.webp`)]);
    const stream = JSON.parse(run('ffprobe', [
      '-v', 'error', '-select_streams', 'v:0', '-show_entries',
      'stream=width,height,codec_name,r_frame_rate,nb_frames,duration', '-of', 'json', mp4,
    ])).streams[0];
    if (Number(stream.nb_frames) !== composition.durationInFrames) throw new Error(`Unexpected frame count in ${mp4}`);
    report.previews.push({ name, file: `preview-${name}.mp4`, keyframes: frames, ...stream });
  }
} finally {
  await browser.close({ silent: false });
}
report.browserMessages = [...logs];
await writeFile(resolve(output, 'render-report.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
