import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const work = resolve('out/phase10c-visual-preview');
const output = resolve(work, 'bundle-files');
await mkdir(output, { recursive: true });
const ffmpeg = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { windowsHide: true, stdio: 'inherit' });
const chrome = process.env.REMOTION_CHROME_EXECUTABLE
  ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const serveUrl = await bundle({
  entryPoint: resolve('tests/visual/tomhung-cosmic-review-entry.tsx'), outDir: resolve(work, 'remotion-bundle'),
  publicDir: resolve('public'), enableCaching: false,
  webpackOverride: (config) => ({
    ...config, resolve: { ...config.resolve,
      extensionAlias: { '.ts': ['.ts', '.tsx', '.js'], '.tsx': ['.tsx', '.ts', '.js'], '.js': ['.ts', '.tsx', '.js'] },
    },
  }),
});
const browser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
const messages = new Set();
const shared = {
  serveUrl, puppeteerInstance: browser, logLevel: 'warn',
  onBrowserLog: ({ type, text }) => { if (type === 'warning' || type === 'error') messages.add(`${type}: ${text}`); },
};
const report = { candidate: 'tomhung-cosmic-v1', timingSource: 'synthetic', audio: 'silent', previews: [], specimens: [] };

try {
  for (const [name, id] of [['model', 'TomHungModel'], ['poses', 'TomHungViews'], ['expressions', 'TomHungExpressions'], ['signatures', 'TomHungSignatures']]) {
    const composition = await selectComposition({ ...shared, id });
    const png = resolve(work, `${name}.png`);
    const file = `tomhung-${name}.webp`;
    await renderStill({ ...shared, composition, frame: 0, output: png });
    ffmpeg(['-i', png, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '94', resolve(output, file)]);
    report.specimens.push(file);
  }
  for (const [name, id, thumb] of [['portrait', 'TomHungPortrait', '270:480'], ['landscape', 'TomHungLandscape', '480:270']]) {
    const composition = await selectComposition({ ...shared, id });
    const file = `preview-${name}.mp4`;
    const mp4 = resolve(output, file);
    const { timeline } = composition.props;
    let next = 0;
    await renderMedia({
      ...shared, composition, inputProps: composition.props, outputLocation: mp4, codec: 'h264',
      muted: true, scale: .5, concurrency: 4, onProgress: ({ renderedFrames }) => {
        if (renderedFrames >= next) {
          console.log(`${id} ${renderedFrames}/${composition.durationInFrames} frames`);
          next += 120;
        }
      },
    });
    const frames = timeline.shots.map((shot, i) => shot.globalStartFrame + (i === 0 ? 17 : i === 7 ? 30 : 35));
    const select = frames.map((frame) => `eq(n\\,${frame})`).join('+');
    const contactSheet = `${name}-contact-sheet.webp`;
    ffmpeg(['-i', mp4, '-vf', `select=${select},scale=${thumb},tile=${name === 'portrait' ? '4x2' : '2x4'}:padding=6:margin=6:color=0x101219`,
      '-frames:v', '1', '-an', '-c:v', 'libwebp', '-quality', '93', resolve(output, contactSheet)]);
    const streams = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', mp4], {
      windowsHide: true, encoding: 'utf8',
    })).streams;
    assert.equal(streams.length, 1);
    const { codec_name, width, height, r_frame_rate, nb_frames, duration } = streams[0];
    assert.equal(Number(nb_frames), composition.durationInFrames);
    assert.equal(width, composition.width / 2);
    assert.equal(height, composition.height / 2);
    await writeFile(resolve(output, `${name}-timeline.json`), `${JSON.stringify(timeline, null, 2)}\n`);
    report.previews.push({ file, contactSheet, frames, families: timeline.shots.map((shot) => shot.id),
      codec_name, width, height, r_frame_rate, nb_frames, duration });
  }
} finally {
  await browser.close({ silent: false });
}

await writeFile(resolve(output, 'render-report.json'), `${JSON.stringify({ ...report, browserMessages: [...messages] }, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
