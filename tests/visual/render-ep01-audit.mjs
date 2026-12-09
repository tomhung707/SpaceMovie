import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import audioRegistry from '../../assets/audio.registry.json' with { type: 'json' };
import visualRegistry from '../../assets/visual.registry.json' with { type: 'json' };
import storyboard from '../../projects/tomhung-ep01-last-guest/storyboard.json' with { type: 'json' };
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { actionTiming } from '../../src/visual/hd2d/motion.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';

const output = resolve('out/tomhung-ep01-last-guest/visual-check');
const requested = process.argv.find((arg) => arg.startsWith('--shots='))?.slice(8).split(',');
const sheetIds = ['s02', 's03', 's09', 's14', 's15', 's18', 's21', 's28', 's32', 's35', 's38', 's42'];
const repeatIds = new Set(['s02', 's03', 's14', 's15', 's32', 's34', 's35', 's42']);
const contactIds = new Set(['s02', 's03', 's13', 's15', 's18', 's21', 's30', 's32', 's33', 's38']);
const compiled = compileTimeline(storyboard, { visualRegistry, audioRegistry, contactExtractor: extractMotionContacts });
const timeline = { ...compiled, voSpans: [], sfxCues: [], ambienceSpans: [], scoreSpans: [] };
const inputProps = { timeline, qualityProfile: 'preview' };
const shots = timeline.shots.filter(({ id }) => !requested || requested.includes(id));
if (requested?.some((id) => !shots.some((shot) => shot.id === id))) throw new Error('Unknown Episode 01 shot');

const stillPath = ({ chapterId, id }) => resolve(output, `${chapterId}-${id}.png`);
const ffmpeg = process.env.HD2D_FFMPEG ?? 'ffmpeg';
const ff = (args, input) => execFileSync(ffmpeg, ['-loglevel', 'error', ...args], {
  input, windowsHide: true, maxBuffer: 12 * 1024 * 1024,
});
const pixels = (file) => ff(['-i', file, '-frames:v', '1', '-pix_fmt', 'rgba', '-f', 'rawvideo', '-threads', '1', 'pipe:1']);
const hash = (rgba) => createHash('sha256').update(rgba).digest('hex');
async function tileStills(shots, layout, name) {
  const images = await Promise.all(shots.map((shot) => readFile(stillPath(shot))));
  ff(['-y', '-f', 'image2pipe', '-framerate', '1', '-vcodec', 'png', '-i', 'pipe:0',
    '-vf', `scale=320:180,tile=${layout}:padding=4:margin=4:color=0x222335`, '-frames:v', '1',
    resolve(output,name)], Buffer.concat(images));
}
function luma(rgba) {
  let total = 0;
  let dark = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const y = .2126 * rgba[i] + .7152 * rgba[i + 1] + .0722 * rgba[i + 2];
    total += y;
    if (y < 32) dark++;
  }
  const count = rgba.length / 4;
  return { meanLuma: +(total / count).toFixed(1), under32Pct: +(100 * dark / count).toFixed(1) };
}

await mkdir(output, { recursive: true });
const serveUrl = await bundle({
  entryPoint: resolve('src/index.ts'), outDir: resolve(output, 'bundle'), publicDir: resolve('public'),
  webpackOverride: (config) => ({ ...config, resolve: { ...config.resolve,
    extensionAlias: { '.ts': ['.ts', '.tsx', '.js'], '.tsx': ['.tsx', '.ts', '.js'], '.js': ['.ts', '.tsx', '.js'] },
  } }),
});
const chromiumOptions = { gl: process.env.HD2D_GL ?? 'angle' };
const browserExecutable = process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const browser = await openBrowser('chrome', { browserExecutable, chromiumOptions, logLevel: 'warn' });
const warnings = new Map();
const shared = { serveUrl, puppeteerInstance: browser, chromiumOptions, inputProps, logLevel: 'warn',
  onBrowserLog: ({ type, text }) => {
    if (type === 'error' || type === 'warning' || type === 'warn') {
      warnings.set(`${type} ${text}`, (warnings.get(`${type} ${text}`) ?? 0) + 1);
    }
  },
};
const metrics = { totalFrames: timeline.totalFrames, sourceVoSpans: compiled.voSpans.length,
  gl: chromiumOptions.gl, stills: {}, repeated: [], browserMessages: {} };
const repeatFile = resolve(output, 'repeat.png');

try {
  const composition = await selectComposition({ ...shared, id: 'Cinematic16x9' });
  const render = (frame, file) => renderStill({ ...shared, composition, frame, scale: .5, output: file });
  for (const shot of shots) {
    const { grip, release } = actionTiming(shot.localDurationFrames);
    const contact = shot.id === 's03' ? shot.contactEvents.find(({ type }) => type === 'object-place').localFrame
      : shot.id === 's15' || shot.id === 's18' ? release + Math.floor((shot.localDurationFrames - release) * .60)
      : shot.interaction?.action === 'reach' || shot.interaction?.targetPropId === 'chest' ? grip : release;
    const localFrame = contactIds.has(shot.id) ? contact : Math.floor(shot.localDurationFrames * .53);
    const frame = shot.globalStartFrame + localFrame;
    const file = stillPath(shot);
    await render(frame, file);
    const rgba = pixels(file);
    if (rgba.length !== 960 * 540 * 4) throw new Error(`Unexpected still size for ${shot.id}`);
    metrics.stills[shot.id] = { localFrame, frame, hash: hash(rgba), ...luma(rgba) };
    console.log(shot.chapterId, shot.id, localFrame, metrics.stills[shot.id].meanLuma);
  }
  for (const shot of [...shots].reverse().filter(({ id }) => repeatIds.has(id))) {
    await render(metrics.stills[shot.id].frame, repeatFile);
    if (hash(pixels(repeatFile)) !== metrics.stills[shot.id].hash) {
      throw new Error(`Decoded pixels changed after an out-of-order render of ${shot.id}`);
    }
    metrics.repeated.push(shot.id);
  }
  if (!requested) {
    await tileStills(sheetIds.map((id) => shots.find((shot) => shot.id === id)), '3x4', 'ep01-audit-sheet.png');
    for (const chapterId of new Set(shots.map((shot) => shot.chapterId))) {
      await tileStills(shots.filter((shot) => shot.chapterId === chapterId), '4x3', `chapter-${chapterId.slice(2)}.png`);
    }
    for (const [id, name, at] of [
      ['s15','placing-compass',(shot) => actionTiming(shot.localDurationFrames).release],
      ['s18','wick-contact',(shot) => actionTiming(shot.localDurationFrames).release],
      ['s34','hood-before-reveal',(shot) => Math.floor(shot.localDurationFrames*.12)],
    ]) {
      const shot = shots.find((item) => item.id === id);
      await render(shot.globalStartFrame + at(shot), resolve(output, `${shot.chapterId}-${id}-${name}.png`));
    }
  }
  const unexpected = [...warnings.keys()].filter((line) =>
    !/^warn(?:ing)?\s+THREE\.Clock: This module has been deprecated\./.test(line));
  if (unexpected.length) throw new Error(`Unexpected browser warnings or errors:\n${unexpected.join('\n')}`);
} finally {
  metrics.browserMessages = Object.fromEntries(warnings);
  await writeFile(resolve(output, requested ? 'metrics-selection.json' : 'metrics.json'), JSON.stringify(metrics, null, 2) + '\n');
  await rm(repeatFile, { force: true });
  await browser.close({ silent: true });
}
