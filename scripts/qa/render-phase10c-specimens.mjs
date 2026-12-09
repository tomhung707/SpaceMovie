import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { preview } from 'vite';
import audioJson from '../../assets/audio.registry.json' with { type: 'json' };
import visualJson from '../../assets/visual.registry.json' with { type: 'json' };
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import {
  TOMHUNG_MOTION_LIBRARY_MANIFEST,
  TOMHUNG_PROP_KINDS,
  TOMHUNG_RIG_SPEC,
  TOMHUNG_VIEWS,
} from '../../src/visual/motion-engine/tomhung-rig.ts';

const root = process.cwd();
const outDir = path.join(root, 'out/phase10c-specimens');
await mkdir(outDir, { recursive: true });

const chrome =
  process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);

// 1. Export Rig Spec & Motion Library Manifest JSON
await writeFile(
  path.join(outDir, 'rig-spec.json'),
  `${JSON.stringify(
    {
      schemaVersion: '1.0',
      rig: TOMHUNG_RIG_SPEC,
      views: TOMHUNG_VIEWS,
      props: TOMHUNG_PROP_KINDS,
    },
    null,
    2,
  )}\n`,
  'utf8',
);
await writeFile(
  path.join(outDir, 'motion-library-manifest.json'),
  `${JSON.stringify(TOMHUNG_MOTION_LIBRARY_MANIFEST, null, 2)}\n`,
  'utf8',
);

// 2. Render model/poses/expressions/signatures sheets via existing entry
const visualRegistry = VisualRegistrySchema.parse(visualJson);
const audioRegistry = AudioRegistrySchema.parse(audioJson);
const reviewBundleDir = path.join(root, '.cache/phase10c-specimen-bundle');
const serveReviewUrl = await bundle({
  entryPoint: path.resolve('tests/visual/tomhung-cosmic-review-entry.tsx'),
  outDir: reviewBundleDir,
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
  for (const [name, compId] of [
    ['tomhung-model-sheet', 'TomHungModel'],
    ['tomhung-pose-sheet', 'TomHungViews'],
    ['tomhung-expression-sheet', 'TomHungExpressions'],
    ['tomhung-signatures-sheet', 'TomHungSignatures'],
  ]) {
    const comp = await selectComposition({ serveUrl: serveReviewUrl, id: compId, puppeteerInstance: browser, logLevel: 'warn' });
    const pngPath = path.join(outDir, `${name}.png`);
    const webpPath = path.join(outDir, `${name}.webp`);
    await renderStill({ serveUrl: serveReviewUrl, composition: comp, frame: 0, output: pngPath, puppeteerInstance: browser, logLevel: 'warn' });
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', pngPath, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '94', webpPath], {
      windowsHide: true,
    });
  }
} finally {
  await browser.close({ silent: false });
}

// 3. Extract pure SVG Model Sheet + capture Explorer Desktop (normal & debug) and Mobile screenshots
const server = await preview({
  configFile: path.resolve('vite.explorer.config.ts'),
  preview: { host: '127.0.0.1', port: 0 },
});
const addr = server.httpServer.address();
const expBrowser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
try {
  const page = await expBrowser.newPage({
    context: () => null,
    logLevel: 'warn',
    indent: false,
    pageIndex: 0,
    onLog: () => {},
  });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto({
    url: `http://127.0.0.1:${addr.port}/explorer.html?style=cosmic-motion-v1&shot=tomhung-cosmic&specimens=1`,
    timeout: 20000,
  });
  await page.evaluate(async () => {
    const paint = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await document.fonts.ready;
    await paint();
  });

  // Save Model Sheet SVG cleanly from DOM specimen gallery
  const svgMarkup = await page.evaluate(() => {
    const hostSvg = document.querySelector('.host-specimen-gallery svg');
    if (!hostSvg) return '';
    return new XMLSerializer().serializeToString(hostSvg);
  });
  if (svgMarkup) {
    await writeFile(path.join(outDir, 'tomhung-model-sheet.svg'), `${svgMarkup}\n`, 'utf8');
  }

  const snapDesktop = await page._client().send('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(outDir, 'explorer-desktop.png'), Buffer.from(snapDesktop.value.data, 'base64'));

  // Enable debug inspection overlays
  await page.evaluate(async () => {
    for (const input of document.querySelectorAll('#cosmic-host-heading ~ fieldset input[type="checkbox"]')) {
      if (!input.checked) input.click();
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  const snapDebug = await page._client().send('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(outDir, 'explorer-desktop-debug.png'), Buffer.from(snapDebug.value.data, 'base64'));

  // Switch off debug overlays & capture mobile viewport
  await page.evaluate(async () => {
    for (const input of document.querySelectorAll('#cosmic-host-heading ~ fieldset input[type="checkbox"]')) {
      if (input.checked) input.click();
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const snapMobile = await page._client().send('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(outDir, 'explorer-mobile.png'), Buffer.from(snapMobile.value.data, 'base64'));
  await page.close();
} finally {
  await expBrowser.close({ silent: false });
  await new Promise((resolve, reject) => server.httpServer.close((err) => (err ? reject(err) : resolve())));
}

// 4. Render 3 short Brand Signature Previews (0.80s - 1.27s) with original brand-signature audio
const demoBundleDir = path.join(root, '.cache/qa-remotion-bundle');
const serveDemoUrl = await bundle({
  entryPoint: path.resolve('src/index.ts'),
  outDir: demoBundleDir,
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

const brandVariants = [
  { variant: 'fly-wave', frames: 30, title: 'Brand Signature · Bay & Vẫy tay' },
  { variant: 'crown-bounce', frames: 26, title: 'Brand Signature · Vương miện nảy nhẹ' },
  { variant: 'portal-reveal', frames: 39, title: 'Brand Signature · Mở cổng khám phá' },
];

const brandBrowser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
try {
  for (const bv of brandVariants) {
    const brief = BriefSchema.parse({
      schemaVersion: '2.0',
      id: `brand-${bv.variant}`,
      title: bv.title,
      width: 1080,
      height: 1920,
      fps: 30,
      seed: 108,
      style: 'cosmic-motion-v1',
      timingSource: 'synthetic',
      captionMode: 'off',
      showProgressBar: false,
      showTitleBanner: false,
      caption: {
        fontFamily: 'Segoe UI, Arial, sans-serif',
        fontSize: 52,
        color: '#FFF6E8',
        highlight: '#FFD42A',
        outline: '#061821',
        outlineWidth: 7,
      },
      shots: [
        {
          id: 'sig',
          durationFrames: bv.frames,
          background: 'deep-space',
          character: 'tomhung-cosmic-v1',
          motion: 'orbit',
          expression: 'happy',
          camera: 'static',
          transitionIn: { type: 'cut', overlapFrames: 0 },
          motionScene: {
            compositionFamily: 'character-led-opening',
            colorMood: 'discovery',
            objects: [
              {
                id: 'tomhung-host',
                kind: 'tomhung-cosmic-v1',
                isHero: true,
                position: { x: 540, y: 900 },
                baseRadius: 185,
                tomhungStates: [
                  {
                    frame: 0,
                    facing: 'front',
                    emotion: 'excited',
                    motion: 'brand-signature',
                    brandSignatureVariant: bv.variant,
                  },
                ],
              },
            ],
            cameraTrack: [{ frame: 0, x: 540, y: 960, zoom: 1 }],
            textCues: [
              {
                id: 'sig-title',
                text: 'TOMHƯNG',
                role: 'title',
                space: 'screen',
                x: 540,
                y: 420,
                fontSize: 64,
                startFrame: 0,
                endFrame: bv.frames,
                animation: 'emphasis-pop',
                noReadCheck: true,
              },
            ],
            beats: [{ id: 'b1', startFrame: 0, endFrame: bv.frames, label: bv.variant }],
            motionEvents: [
              {
                id: 'sig-sfx',
                type: 'character-reaction',
                characterEvent: bv.variant === 'crown-bounce' ? 'crown-bounce' : 'brand-signature',
                frame: 2,
                intensity: 0.7,
              },
            ],
          },
        },
      ],
    });
    const timeline = compileTimeline(buildStoryboard(brief), {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
    const comp = await selectComposition({
      serveUrl: serveDemoUrl,
      id: 'Demo',
      inputProps: { timeline },
      puppeteerInstance: brandBrowser,
      logLevel: 'warn',
    });
    const outMp4 = path.join(outDir, `brand-signature-${bv.variant}.mp4`);
    await renderMedia({
      serveUrl: serveDemoUrl,
      composition: comp,
      inputProps: { timeline },
      outputLocation: outMp4,
      codec: 'h264',
      scale: 0.5,
      concurrency: 4,
      puppeteerInstance: brandBrowser,
      logLevel: 'warn',
    });
  }
} finally {
  await brandBrowser.close({ silent: false });
}

// 5. Build SFX Audition Reel (concatenated 11 TomHung SFX cues) + copy brand sonic motif
const tomhungSfxFiles = [
  'public/sfx/tomhung-brand-signature.wav',
  'public/sfx/tomhung-appear.wav',
  'public/sfx/tomhung-float.wav',
  'public/sfx/tomhung-jump.wav',
  'public/sfx/tomhung-land.wav',
  'public/sfx/tomhung-flyby.wav',
  'public/sfx/tomhung-surprise.wav',
  'public/sfx/tomhung-interact.wav',
  'public/sfx/tomhung-contact.wav',
  'public/sfx/tomhung-crown-bounce.wav',
  'public/sfx/tomhung-science-reveal.wav',
];
const ffArgs = ['-v', 'error', '-y'];
for (const f of tomhungSfxFiles) ffArgs.push('-i', path.resolve(f));
ffArgs.push('-f', 'lavfi', '-t', '0.35', '-i', 'anullsrc=r=48000:cl=stereo');
const silenceIdx = tomhungSfxFiles.length;
const chain = tomhungSfxFiles.map((_, idx) => `[${idx}:a][${silenceIdx}:a]`).join('');
ffArgs.push('-filter_complex', `${chain}concat=n=${tomhungSfxFiles.length * 2}:v=0:a=1[outa]`, '-map', '[outa]', '-ar', '48000', '-ac', '2', path.join(outDir, 'tomhung-sfx-audition.wav'));
execFileSync('ffmpeg', ffArgs, { windowsHide: true });
fs.copyFileSync(path.resolve('public/sfx/tomhung-brand-signature.wav'), path.join(outDir, 'tomhung-brand-signature.wav'));

console.log(JSON.stringify({ ok: true, outDir, files: fs.readdirSync(outDir) }, null, 2));
