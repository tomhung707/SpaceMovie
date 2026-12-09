import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { openBrowser } from '@remotion/renderer';
import { preview } from 'vite';

const chrome = process.env.REMOTION_CHROME_EXECUTABLE
  ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const server = await preview({ configFile: resolve('vite.explorer.config.ts'), preview: { host: '127.0.0.1', port: 0 } });
const address = server.httpServer.address();
const messages = new Set();
let browser;
try {
  browser = await openBrowser('chrome', { browserExecutable: chrome, logLevel: 'warn' });
  const page = await browser.newPage({
    context: () => null, logLevel: 'warn', indent: false, pageIndex: 0, onLog: () => {},
    onBrowserLog: ({ type, text }) => { if (type === 'error' || type === 'warning') messages.add(`${type}: ${text}`); },
  });
  await page.setViewport({ width: 1366, height: 900, deviceScaleFactor: 1 });
  await page.goto({ url: `http://127.0.0.1:${address.port}/explorer.html?style=cosmic-motion-v1&shot=tomhung-cosmic&specimens=1`, timeout: 15000 });
  const report = await page.evaluate(async () => {
    const paint = () => new Promise((ready) => requestAnimationFrame(() => requestAnimationFrame(ready)));
    await document.fonts.ready;
    await paint();
    const stage = () => document.querySelector('.viewport [data-cosmic-motion]');
    const host = () => stage()?.querySelector('[data-tomhung-rig]');
    const button = (selector, text) => [...document.querySelectorAll(selector)].find((el) => el.textContent.trim() === text);
    const control = (label, selector = 'select') => [...document.querySelectorAll('#cosmic-host-heading ~ .host-fields label')]
      .find((element) => element.textContent.trim().startsWith(label))?.querySelector(selector);
    const choose = async (label, value) => {
      const el = control(label);
      if (!el) throw new Error(`Missing Explorer control ${label}`);
      el.value = value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      await paint();
    };
    const seek = async () => {
      document.querySelector('.keyframes button:nth-child(3)').click();
      await paint();
    };
    if (!host()) throw new Error(document.querySelector('.preview-error')?.textContent || 'TomHưng preview did not mount');
    const facings = [];
    for (const button of document.querySelectorAll('.host-pose-picker button')) {
      button.click();
      await paint();
      const crown = host().querySelector('[data-tomhung-crown]').getBBox();
      facings.push({ facing: host().dataset.tomhungFacing, emblem: host().dataset.tomhungTEmblem,
        crown: { x: crown.x, y: crown.y, width: crown.width, height: crown.height } });
    }
    await choose('Góc nhân vật', 'front');
    const motionOptions = [...control('Chuyển động').options].map(({ value }) => value);
    await choose('Cảm xúc', 'curious');
    await choose('Chuyển động', 'point-right');
    await choose('Mục tiêu chỉ tay', 'point');
    const pointInputs = Boolean(control('X ·', 'input') && control('Y ·', 'input'));
    await seek();
    const pointMotion = host()?.dataset.tomhungMotion;
    const pointError = Number(host()?.dataset.tomhungGestureErrorPx);
    await choose('Mục tiêu chỉ tay', 'earth');
    await choose('Máy quay', 'drift');
    await choose('Đạo cụ cầm tay', 'scene-marble');
    await choose('Tay cầm', 'both');
    await seek();
    const attachment = host()?.querySelector('[data-tomhung-attachment]')?.dataset.tomhungAttachment;
    const inspection = [];
    for (const toggle of document.querySelectorAll('#cosmic-host-heading ~ fieldset input')) {
      toggle.click();
      await paint();
    }
    inspection.push(...[...stage().querySelectorAll('[data-motion-debug]')].map(({ dataset }) => dataset.motionDebug));
    const boxes = [];
    for (const aspect of ['9:16', '16:9']) {
      button('.aspect-picker button', aspect).click();
      await paint();
      for (const family of [...control('Bố cục').options].map(({ value }) => value)) {
        await choose('Bố cục', family);
        const bounds = stage().ownerSVGElement.getBoundingClientRect();
        const text = stage().querySelector('[data-motion-text]');
        const rect = text.getBoundingClientRect();
        boxes.push({ aspect, family, rendered: stage().dataset.compositionFamily,
          left: (rect.left - bounds.left) / bounds.width, right: (rect.right - bounds.left) / bounds.width,
          top: (rect.top - bounds.top) / bounds.height, bottom: (rect.bottom - bounds.top) / bounds.height });
      }
    }
    await choose('Bố cục', 'character-led-opening');
    await choose('Tông màu', 'danger');
    const mood = stage().dataset.colorMood;
    const brandButtons = [...document.querySelectorAll('.host-specimen-gallery div > button + svg')].map((svg) => svg.previousElementSibling);
    const signatures = [];
    for (const brandButton of brandButtons) {
      brandButton.click();
      await paint();
      await seek();
      signatures.push({ variant: control('Dấu ấn').value, motion: host().dataset.tomhungMotion });
    }
    let exported;
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download.endsWith('.scene.json')) exported = fetch(this.href).then((response) => response.json());
      else originalClick.call(this);
    };
    button('.actions button', 'Xuất cấu hình JSON').click();
    const config = await exported;
    HTMLAnchorElement.prototype.click = originalClick;
    return {
      facings, motionOptions, pointInputs, pointMotion, pointError, attachment, inspection, boxes, mood, signatures,
      scrubber: Number(document.querySelector('.scrubber input').value),
      export: config && {
        styleId: config.stylePack.id, width: config.scene.width, height: config.scene.height,
        family: config.scene.shots[0].motionScene.compositionFamily,
        mood: config.scene.shots[0].motionScene.colorMood,
        rig: config.scene.shots[0].motionScene.objects.find(({ id }) => id === 'tomhung')?.kind,
      },
    };
  });
  assert.deepEqual(report.facings.map(({ facing }) => facing), ['front', 'three-quarter-left', 'three-quarter-right', 'side', 'back']);
  assert.deepEqual(report.facings.map(({ emblem }) => emblem), ['visible', 'visible', 'visible', 'hidden', 'hidden']);
  for (const { crown } of report.facings) {
    assert.ok(crown.width > 55 && crown.width < 140);
    assert.ok(crown.y >= -145 && crown.y <= -125);
    assert.ok(crown.y + crown.height <= -30);
  }
  assert.equal(report.motionOptions.length, 17);
  assert.equal(report.pointInputs, true);
  assert.equal(report.pointMotion, 'point-right');
  assert.ok(Number.isFinite(report.pointError));
  assert.equal(report.attachment, 'marble');
  assert.deepEqual(new Set(report.inspection), new Set(['rig', 'safeZones', 'focalTarget', 'collision']));
  assert.equal(report.boxes.length, 16);
  for (const box of report.boxes) {
    const portrait = box.aspect === '9:16';
    assert.equal(box.family, box.rendered);
    assert.ok(box.left >= (portrait ? .06 : .045) && box.right <= (portrait ? .86 : .955)
      && box.top >= .055 && box.bottom <= (portrait ? .73 : .84)
      && box.right > box.left && box.bottom > box.top, JSON.stringify(box));
  }
  assert.equal(report.mood, 'danger');
  assert.deepEqual(report.signatures.map(({ variant }) => variant), ['fly-wave', 'crown-bounce', 'portal-reveal']);
  assert.ok(report.signatures.every(({ motion }) => motion === 'brand-signature'));
  assert.ok(report.scrubber > 0);
  assert.deepEqual(report.export, { styleId: 'cosmic-motion-v1', width: 1920, height: 1080,
    family: 'character-led-opening', mood: 'danger', rig: 'tomhung-cosmic-v1' });
  const unexpected = [...messages].filter((entry) => !entry.startsWith('warning: Note: Some companies are required to obtain a license to use Remotion.'));
  assert.deepEqual(unexpected, []);
  const output = resolve('out/phase10c-visual-preview', 'bundle-files');
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, 'explorer-report.json'), `${JSON.stringify({ ...report, browserMessages: [...messages] }, null, 2)}\n`);
  console.log('Explorer Chromium verification passed in both aspect ratios.');
} finally {
  try {
    if (browser) await browser.close({ silent: false });
  } finally {
    await new Promise((ready, reject) => server.httpServer.close((error) => error ? reject(error) : ready()));
  }
}
