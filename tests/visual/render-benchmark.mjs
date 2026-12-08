import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import audioJson from '../../assets/audio.registry.json' with { type: 'json' };
import visualJson from '../../assets/visual.registry.json' with { type: 'json' };
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import briefJson from '../../src/visual/benchmark.brief.json' with { type: 'json' };
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { listStylePacks } from '../../src/visual/styles/index.ts';

const output = resolve(process.argv[2] ?? 'out/visual-benchmark');
const chrome = process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const brief = BriefSchema.parse(briefJson);
const audioRegistry = AudioRegistrySchema.parse(audioJson);
const visualRegistry = VisualRegistrySchema.parse(visualJson);
const scale = 0.5;
const started = performance.now();

await mkdir(output, { recursive: true });
const serveUrl = await bundle({
  entryPoint: resolve('src/index.ts'),
  outDir: resolve(output, 'bundle'),
  publicDir: resolve('public'),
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
const bundleSeconds = (performance.now() - started) / 1000;
const browser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'error' });
const results = [];

try {
  for (const style of listStylePacks()) {
    const directory = resolve(output, style.id);
    await mkdir(directory, { recursive: true });
    const storyboard = buildStoryboard({ ...brief, style: style.id, caption: style.captionDefaults });
    const timeline = compileTimeline(storyboard, { contactExtractor: extractMotionContacts, audioRegistry, visualRegistry });
    const inputProps = { timeline };
    const render = { serveUrl, inputProps, puppeteerInstance: browser, logLevel: 'error' };
    const composition = await selectComposition({ ...render, id: 'Demo' });
    const startMedia = performance.now();
    await renderMedia({
      ...render, composition, codec: 'h264', scale, concurrency: 2,
      outputLocation: resolve(directory, 'preview.mp4'),
    });
    const mediaSeconds = (performance.now() - startMedia) / 1000;
    const startStills = performance.now();
    const shots = [];
    for (const shot of timeline.shots) {
      const frames = [];
      for (const percent of [0, 25, 50, 75, 100]) {
        const localFrame = Math.round((shot.localDurationFrames - 1) * percent / 100);
        const frame = shot.globalStartFrame + localFrame;
        const file = `${shot.id}-${String(percent).padStart(3, '0')}-f${localFrame}.png`;
        await renderStill({ ...render, composition, frame, scale, output: resolve(directory, file) });
        frames.push({ percent, localFrame, globalFrame: frame, file });
      }
      shots.push({ id: shot.id, frames, contacts: shot.contactEvents });
    }
    const keyframeSeconds = (performance.now() - startStills) / 1000;
    results.push({ style: style.id, mediaSeconds, keyframeSeconds, shots });
    console.log(`${style.id} — MP4 ${mediaSeconds.toFixed(2)}s, 15 PNGs ${keyframeSeconds.toFixed(2)}s`);
  }
} finally {
  await browser.close({ silent: true });
}
await writeFile(resolve(output, 'results.json'), JSON.stringify({
  bundleSeconds, width: brief.width * scale, height: brief.height * scale, fps: brief.fps, results,
}, null, 2) + '\n');
