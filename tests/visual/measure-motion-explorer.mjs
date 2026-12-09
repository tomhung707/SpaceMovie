import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { openBrowser } from '@remotion/renderer';
import { preview } from 'vite';

const chrome = process.env.REMOTION_CHROME_EXECUTABLE
  ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const server = await preview({ configFile: resolve('vite.explorer.config.ts'), preview: { host: '127.0.0.1', port: 0 } });
const address = server.httpServer.address();
const url = `http://127.0.0.1:${address.port}/explorer.html?style=cosmic-motion-v1&specimens=1`;
const messages = new Set();
let browser;
try {
  browser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
  const page = await browser.newPage({
    context: () => null, logLevel: 'warn', indent: false, pageIndex: 0, onLog: () => {},
    onBrowserLog: ({ type, text }) => { if (type === 'error' || type === 'warning') messages.add(`${type}: ${text}`); },
  });
  await page.setViewport({ width: 1366, height: 900, deviceScaleFactor: 1 });
  await page.goto({ url, timeout: 15000 });
  const report = await page.evaluate(async () => {
    const awaitFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await document.fonts.ready;
    await awaitFrame();
    const button = (selector, label) => Array.from(document.querySelectorAll(selector)).find((element) => element.textContent.trim() === label);
    const stage = () => document.querySelector('.viewport [data-cosmic-motion]');
    const boxes = (format, sample) => {
      const active = stage();
      if (!active) throw new Error('Motion stage did not mount');
      const viewport = active.ownerSVGElement.getBoundingClientRect();
      return Array.from(active.querySelectorAll('[data-motion-text]:not([data-noread])')).map((cue) => {
        const box = cue.getBoundingClientRect();
        const round = (value) => Number(value.toFixed(4));
        return {
          format, sample, id: cue.dataset.motionText, text: cue.dataset.motionFullText,
          left: round((box.left - viewport.left) / viewport.width), top: round((box.top - viewport.top) / viewport.height),
          right: round((box.right - viewport.left) / viewport.width), bottom: round((box.bottom - viewport.top) / viewport.height),
        };
      });
    };
    button('.filters button', '2.5D').click();
    await awaitFrame();
    const styles = Array.from(document.querySelectorAll('.style-list button > span:first-child')).map((el) => el.textContent.trim());
    const specimens = document.querySelector('.motion-specimens');
    const cells = Array.from(specimens.querySelectorAll('[role="button"]'));
    cells[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await awaitFrame();
    const specimenSelected = cells[0].getAttribute('aria-pressed');
    const poseResults = [];
    const measurements = [];
    for (const pose of ['idle', 'fly', 'turn', 'look', 'react', 'inspect']) {
      button('.contact-bar button', pose).click();
      await awaitFrame();
      poseResults.push({ pose, renderedPose: stage()?.querySelector('[data-probe-pose]')?.dataset.probePose });
      measurements.push(...boxes('9:16', pose));
    }
    button('.aspect-picker button', '16:9').click();
    await awaitFrame();
    const select = document.querySelector('.shot-picker select');
    select.value = 'motion-handoff';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await awaitFrame();
    document.querySelector('.keyframes button:nth-child(3)').click();
    await awaitFrame();
    measurements.push(...boxes('16:9', 'morph-handoff'));
    return { styles, specimenCells: cells.length, specimenSelected, poseResults, measurements };
  });
  assert.equal(report.styles.length, 2);
  assert.ok(report.styles.includes('Cosmic Motion'));
  assert.equal(report.specimenCells, 13);
  assert.equal(report.specimenSelected, 'true');
  assert.deepEqual(report.poseResults.map(({ renderedPose }) => renderedPose), report.poseResults.map(({ pose }) => pose));
  assert.ok(report.measurements.some(({ format }) => format === '9:16'));
  assert.ok(report.measurements.some(({ format }) => format === '16:9'));
  for (const box of report.measurements) {
    const portrait = box.format === '9:16';
    assert.ok(box.left >= (portrait ? .06 : .045) && box.top >= .055
      && box.right <= (portrait ? .86 : .955) && box.bottom <= (portrait ? .73 : .84), JSON.stringify(box));
    assert.ok(box.right > box.left && box.bottom > box.top, JSON.stringify(box));
  }
  const unexpected = [...messages].filter((message) => !message.startsWith('warning: Note: Some companies are required to obtain a license to use Remotion.'));
  assert.deepEqual(unexpected, []);
  const path = resolve('out/phase10b-visual-preview');
  await mkdir(path, { recursive: true });
  await writeFile(resolve(path, 'explorer-report.json'), `${JSON.stringify({ ...report, browserMessages: [...messages] }, null, 2)}\n`);
  console.log(`Explorer Chrome check passed: ${report.measurements.length} text boxes, both aspect ratios, 6 probe poses, 13 specimens.`);
} finally {
  try {
    if (browser) await browser.close({ silent: false });
  } finally {
    await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
  }
}
