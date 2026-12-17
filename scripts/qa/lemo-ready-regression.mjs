import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Exercise the real nested Native stage modules of the original Phase 22 film.
// The injected wait models a delayed timing fetch during stage initialization.
const [lemo, source, output, mode = 'fixed'] = process.argv.slice(2);
assert.ok(['fixed', 'legacy'].includes(mode));
process.env.PLAYWRIGHT_CHROME ||= 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const { openDemo, closeServer } = await import(pathToFileURL(path.resolve(lemo, 'core/render/page.mjs')));
await fs.mkdir(output, { recursive: true });
const fixtureCache = path.resolve('.cache/phase22b-continuity');
await fs.mkdir(fixtureCache, { recursive: true });
const stage = await fs.mkdtemp(path.join(fixtureCache, `ready-${mode}-`));
for (const item of ['index.html', 'stage.mjs', 'v31-stage.mjs', 'base-stage.mjs',
  'timing.json', 'film.mjs', 'lib', 'phase19-fonts', 'phase19-registry.json',
  'phase19-type.mjs', 'phase19-semantic.mjs', 'typography-style.mjs']) {
  await fs.cp(path.join(source, item), path.join(stage, item), { recursive: true });
}
const v31 = path.join(stage, 'v31-stage.mjs');
const original = await fs.readFile(v31, 'utf8');
const locate = 'const base=window.render;';
assert.ok(original.includes(locate));
await fs.writeFile(v31, original.replace(locate, locate +
  '\nawait new Promise(resolve => setTimeout(resolve, 1800));'));
await fs.appendFile(path.join(stage, 'stage.mjs'), '\nwindow.phase22bFixtureInitialized=true;\n');
if (mode === 'fixed') {
  await fs.rename(path.join(stage, 'stage.mjs'), path.join(stage, 'phase22b-typography-stage.mjs'));
  await fs.copyFile('scripts/production/native-ready-phase22b.mjs', path.join(stage, 'stage.mjs'));
}
const { browser, page } = await openDemo(stage, { w: 540, h: 960, q: 'shot=s03_time', gl: false });
const sha = buffer => createHash('sha256').update(buffer).digest('hex');
const requestedLocal = 126;
try {
  const initializedOnOpen = await page.evaluate(() => Boolean(window.phase22bFixtureInitialized));
  const intended = await page.evaluate(t => {
    window.render(t);
    return document.querySelector('#picture').innerHTML;
  }, requestedLocal / 30);
  if (mode === 'legacy') {
    // Force final startup continuation between the evaluate and screenshot
    // operations that Lemo issues separately.
    await page.waitForFunction(() => window.phase22bFixtureInitialized === true);
  }
  const firstCapture = await page.screenshot({ type: 'jpeg', quality: 95 });
  const captured = await page.evaluate(() => document.querySelector('#picture').innerHTML);
  await page.evaluate(() => window.render(0));
  const zero = await page.screenshot({ type: 'jpeg', quality: 95 });
  await page.evaluate(t => window.render(t), requestedLocal / 30);
  const correct = await page.screenshot({ type: 'jpeg', quality: 95 });
  const result = { mode, initializedOnOpen, scene: 's03_time', requestedLocal, requestedGlobal: 448,
    requestedTime: requestedLocal / 30, firstCaptureSha256: sha(firstCapture), zeroSha256: sha(zero),
    correctSha256: sha(correct), capturedMarkupEqualsRequested: captured === intended };
  await fs.writeFile(path.join(output, `ready-${mode}.json`), JSON.stringify(result, null, 2));
  await fs.writeFile(path.join(output, `ready-${mode}.jpg`), firstCapture);
  if (mode === 'legacy') {
    assert.equal(initializedOnOpen, false);
    assert.equal(result.firstCaptureSha256, result.zeroSha256);
    assert.notEqual(result.firstCaptureSha256, result.correctSha256);
  } else {
    assert.equal(initializedOnOpen, true);
    assert.equal(captured, intended);
    assert.equal(result.firstCaptureSha256, result.correctSha256);
    assert.notEqual(result.firstCaptureSha256, result.zeroSha256);
  }
  process.stdout.write(JSON.stringify(result) + '\n');
} finally {
  await browser.close();
  closeServer();
}
