import crypto from 'node:crypto';
import fs from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import react from '@vitejs/plugin-react';
import { build, preview } from 'vite';

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith('--'));
const flag = (prefix, fallback) =>
  args.find((a) => a.startsWith(prefix))?.slice(prefix.length) ?? fallback;

const timelinePath = path.resolve(positional[0] ?? '');
const outReportPath = path.resolve(positional[1] ?? 'out/motion-readability-qa.json');
const stepFrames = Math.max(1, Number(flag('--step-frames=', '3')));
const skipSeek = args.includes('--skip-seek');
const seekRaw = flag('--seek-frames=', '');

if (!positional[0] || !fs.existsSync(timelinePath)) {
  console.error('Usage: node scripts/qa/measure-motion-readability.mjs <timeline.json> [outReport.json] [--step-frames=3] [--seek-frames=0,30,60]');
  process.exit(2);
}

const timeline = JSON.parse(await readFile(timelinePath, 'utf8'));
const fps = timeline.fps ?? 30;
const totalFrames = timeline.totalFrames;
const width = timeline.width;
const height = timeline.height;
const isPortrait = height > width;

const chrome =
  process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);

function vietnameseWordCount(text) {
  return String(text)
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length > 0 && !/^[·•\-–—|:]+$/.test(w)).length;
}

function requiredVietnameseDwellSec(text) {
  return Number(Math.max(1.2, vietnameseWordCount(text) / 3.5 + 0.55).toFixed(2));
}

const harnessOutDir = path.resolve('.cache/qa-harness-dist');
await build({
  root: process.cwd(),
  plugins: [react()],
  publicDir: 'public',
  logLevel: 'silent',
  build: {
    outDir: harnessOutDir,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        harness: path.resolve(process.cwd(), 'scripts/qa/motion-qa-harness.html'),
      },
    },
  },
});

const server = await preview({
  root: process.cwd(),
  plugins: [react()],
  build: { outDir: harnessOutDir },
  preview: { host: '127.0.0.1', port: 0 },
});
const addr = server.httpServer.address();
const url = `http://127.0.0.1:${addr.port}/scripts/qa/motion-qa-harness.html`;

const browser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
const browserMessages = new Set();

let domResult;
try {
  const page = await browser.newPage({
    context: () => null,
    logLevel: 'warn',
    indent: false,
    pageIndex: 0,
    onLog: () => {},
    onBrowserLog: ({ type, text }) => {
      if (type === 'error' || type === 'warning') browserMessages.add(`${type}: ${text}`);
    },
  });
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto({ url, timeout: 25000 });
  await page.evaluate(async () => {
    const start = Date.now();
    while (!window.__qaReady) {
      if (Date.now() - start > 10000) throw new Error('QA harness timed out waiting for __qaReady');
      await new Promise((r) => setTimeout(r, 25));
    }
    await document.fonts.ready;
  });

  const seen = new Map();
  const boundsErrors = [];
  let sampledFrames = 0;

  for (let frame = 0; frame < totalFrames; frame += stepFrames) {
    sampledFrames++;
    const boxes = await page.evaluate(
      async ({ tl, f }) => {
        window.__setQaState({ timeline: tl, frame: f });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const svg = document.getElementById('qa-stage-svg');
        if (!svg) return [];
        const vp = svg.getBoundingClientRect();
        return Array.from(svg.querySelectorAll('[data-motion-text]')).map((el) => {
          const b = el.getBoundingClientRect();
          const mainText = el.getAttribute('data-motion-main-text') ?? '';
          const subText = el.getAttribute('data-motion-subtext') ?? '';
          const combinedText = mainText
            ? (subText ? `${mainText} ${subText}` : mainText)
            : (el.getAttribute('data-motion-full-text') ?? '');
          const effOpacity = Number(el.getAttribute('data-motion-effective-opacity') ?? '1');
          return {
            id: el.getAttribute('data-motion-text') ?? '',
            text: combinedText,
            mainText,
            subText,
            effectiveOpacity: Number.isFinite(effOpacity) ? effOpacity : 1,
            role: el.getAttribute('data-motion-role') ?? '',
            noRead: el.getAttribute('data-noread') === '1',
            left: Number(((b.left - vp.left) * (tl.width / vp.width)).toFixed(1)),
            top: Number(((b.top - vp.top) * (tl.height / vp.height)).toFixed(1)),
            right: Number(((b.right - vp.left) * (tl.width / vp.width)).toFixed(1)),
            bottom: Number(((b.bottom - vp.top) * (tl.height / vp.height)).toFixed(1)),
          };
        });
      },
      { tl: timeline, f: frame },
    );

    const visibleKeys = new Set();
    for (const box of boxes) {
      const key = `${box.id}\u0000${box.text}`;
      const fullyInViewport =
        box.right > box.left &&
        box.bottom > box.top &&
        box.left >= -2 &&
        box.top >= -2 &&
        box.right <= width + 2 &&
        box.bottom <= height + 2;

      const safeBottomLimit = isPortrait ? height * 0.75 : height * 0.88;
      const safeRightLimit = isPortrait ? width * 0.90 : width * 0.96;
      const insideSafeZone = box.right <= safeRightLimit && box.bottom <= safeBottomLimit;

      if (!fullyInViewport) {
        boundsErrors.push(`Frame ${frame}: cue "${box.id}" clipped outside SVG bounds (${box.left},${box.top}..${box.right},${box.bottom}).`);
      } else if (!insideSafeZone && !box.noRead && box.role !== 'scale-note') {
        boundsErrors.push(`Frame ${frame}: cue "${box.id}" (${box.right},${box.bottom}) encroaches mobile/caption safe zone (${safeRightLimit}x${safeBottomLimit}).`);
      }

      if (!box.noRead && fullyInViewport && box.effectiveOpacity >= 0.75) {
        visibleKeys.add(key);
        const rec = seen.get(key) ?? {
          id: box.id,
          text: box.text,
          role: box.role,
          firstFrame: frame,
          lastFrame: frame,
          runSec: stepFrames / fps,
          done: false,
          maxBox: box,
        };
        if (!rec.done) {
          rec.lastFrame = frame;
          rec.runSec = Number(((Math.min(totalFrames, frame + stepFrames) - rec.firstFrame) / fps).toFixed(2));
        }
        seen.set(key, rec);
      }
    }

    for (const [key, rec] of seen.entries()) {
      if (!visibleKeys.has(key)) rec.done = true;
    }
  }

  const dwellResults = [];
  const dwellErrors = [];
  for (const rec of seen.values()) {
    const needSec = requiredVietnameseDwellSec(rec.text);
    const skipStrict = rec.role === 'scale-note';
    const passed = skipStrict || rec.runSec >= needSec - 0.08;
    if (!passed) {
      dwellErrors.push(
        `Cue "${rec.id}" ("${rec.text}") visible ${rec.runSec.toFixed(2)}s < ${needSec.toFixed(2)}s required Vietnamese reading duration.`,
      );
    }
    dwellResults.push({
      id: rec.id,
      text: rec.text,
      role: rec.role,
      firstSec: Number((rec.firstFrame / fps).toFixed(2)),
      measuredDwellSec: rec.runSec,
      requiredDwellSec: needSec,
      passed,
      box: rec.maxBox,
    });
  }

  domResult = { sampledFrames, stepFrames, boundsErrors, dwellErrors, dwellResults };
} finally {
  await browser.close({ silent: false });
  await new Promise((resolve, reject) => server.httpServer.close((err) => (err ? reject(err) : resolve())));
}

let seekCheck = { executed: false, passed: true, frames: [], mismatches: [] };
if (!skipSeek) {
  const defaultSeeks = [
    0,
    Math.min(totalFrames - 1, Math.floor(totalFrames * 0.25)),
    Math.min(totalFrames - 1, Math.floor(totalFrames * 0.55)),
    Math.max(0, totalFrames - 2),
  ];
  const seekFrames = seekRaw
    ? [...new Set(seekRaw.split(',').map((n) => Math.max(0, Math.min(totalFrames - 1, Number(n.trim())))))]
    : [...new Set(defaultSeeks)];

  const bundleDir = path.resolve('.cache/qa-remotion-bundle');
  const tmpSeekDir = path.resolve('.cache/qa-seek-check');
  await mkdir(bundleDir, { recursive: true });
  await rm(tmpSeekDir, { recursive: true, force: true });
  await mkdir(tmpSeekDir, { recursive: true });

  const serveUrl = await bundle({
    entryPoint: path.resolve('src/index.ts'),
    outDir: bundleDir,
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

  const remotionBrowser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
  const inputProps = { timeline };
  try {
    const comp = await selectComposition({
      serveUrl,
      id: 'Demo',
      inputProps,
      puppeteerInstance: remotionBrowser,
      logLevel: 'warn',
    });
    const forwardHashes = new Map();
    const reverseHashes = new Map();

    for (const f of seekFrames) {
      const p = path.join(tmpSeekDir, `fwd-${f}.png`);
      await renderStill({ serveUrl, composition: comp, frame: f, output: p, inputProps, puppeteerInstance: remotionBrowser, logLevel: 'warn' });
      forwardHashes.set(f, crypto.createHash('sha256').update(await readFile(p)).digest('hex'));
    }

    for (const f of [...seekFrames].reverse()) {
      const p = path.join(tmpSeekDir, `rev-${f}.png`);
      await renderStill({ serveUrl, composition: comp, frame: f, output: p, inputProps, puppeteerInstance: remotionBrowser, logLevel: 'warn' });
      reverseHashes.set(f, crypto.createHash('sha256').update(await readFile(p)).digest('hex'));
    }

    const mismatches = [];
    for (const f of seekFrames) {
      if (forwardHashes.get(f) !== reverseHashes.get(f)) {
        mismatches.push({ frame: f, forwardHash: forwardHashes.get(f), reverseHash: reverseHashes.get(f) });
      }
    }
    seekCheck = {
      executed: true,
      passed: mismatches.length === 0,
      frames: seekFrames.map((f) => ({ frame: f, sha256: forwardHashes.get(f) })),
      mismatches,
    };
  } finally {
    await remotionBrowser.close({ silent: false });
    await rm(tmpSeekDir, { recursive: true, force: true });
  }
}

const unexpectedBrowserLogs = [...browserMessages].filter(
  (m) =>
    !m.includes('Note: Some companies are required to obtain a license to use Remotion') &&
    !m.includes('favicon.ico'),
);

const report = {
  schemaVersion: '1.0',
  briefId: timeline.briefId,
  width,
  height,
  fps,
  totalFrames,
  readability: domResult,
  determinismAndRandomSeek: seekCheck,
  browserMessages: unexpectedBrowserLogs,
  passed:
    domResult.boundsErrors.length === 0 &&
    domResult.dwellErrors.length === 0 &&
    unexpectedBrowserLogs.length === 0 &&
    seekCheck.passed,
};

await mkdir(path.dirname(outReportPath), { recursive: true });
await writeFile(outReportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({
  briefId: report.briefId,
  sampledFrames: domResult.sampledFrames,
  cuesChecked: domResult.dwellResults.length,
  boundsErrors: domResult.boundsErrors.length,
  dwellErrors: domResult.dwellErrors.length,
  seekPassed: seekCheck.passed,
  passed: report.passed,
}, null, 2));

if (!report.passed) {
  process.exit(1);
}
