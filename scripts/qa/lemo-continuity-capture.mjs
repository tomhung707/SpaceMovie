import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';

// Forensic equivalent of Lemo's per-shot renderer. Keep actual pre-encode JPEG
// hashes and browser state on both sides of each screenshot.
const [lemo, scene, output, workerArg] = process.argv.slice(2).map((value, i) =>
  i < 3 ? path.resolve(value) : value);
const workers = Number(workerArg);
if (![1, 2, 4].includes(workers)) throw Error('Expected 1, 2 or 4 workers');
process.env.PLAYWRIGHT_CHROME ||= 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const { openDemo, closeServer, server } = await import(pathToFileURL(path.join(lemo, 'core/render/page.mjs')));
const timing = JSON.parse(await fs.readFile(path.join(scene, 'timing.json'), 'utf8'));
const fps = timing.fps;
const sha = buffer => createHash('sha256').update(buffer).digest('hex');
await fs.mkdir(output, { recursive: true });
// The pinned renderer warms the shared HTTP server with its duration probe
// before spawning browsers. Initialize it ahead of our worker pool as well.
await server();

const rows = [];
const concat = [];
for (const shot of timing.shots) {
  const size = shot.globalEndFrame - shot.globalStartFrame;
  const per = Math.ceil(size / workers);
  await Promise.all(Array.from({ length: workers }, async (_, worker) => {
    const first = worker * per;
    const end = Math.min(size, first + per);
    if (first >= end) return;
    const name = `${shot.id}-${worker}`;
    const jpegPath = path.join(output, name + '.mjpeg');
    const file = createWriteStream(jpegPath);
    const { browser, page } = await openDemo(scene, { w: 540, h: 960, q: 'shot=' + shot.id });
    const started = await page.evaluate(() => ({
      ready: window.READY,
      typography: Boolean(window.renderTypographyBaseline),
      duration: window.DUR,
    }));
    try {
      for (let local = first; local < end; local++) {
        const t = local / fps;
        const before = await page.evaluate(t => {
          window.render(t);
          return { markup: document.querySelector('#picture').innerHTML,
            typography: Boolean(window.renderTypographyBaseline) };
        }, t);
        const jpeg = await page.screenshot({ type: 'jpeg', quality: 95 });
        const after = await page.evaluate(() => ({
          markup: document.querySelector('#picture').innerHTML,
          typography: Boolean(window.renderTypographyBaseline),
        }));
        if (!file.write(jpeg)) await new Promise(resolve => file.once('drain', resolve));
        const global = shot.globalStartFrame + local;
        const row = { globalFrame: global, localFrame: local, seconds: t,
          progress: local / Math.max(1, size - 1), shot: shot.id, worker,
          firstWorkerFrame: first === local, initialWorkerState: first === local ? started : undefined,
          beforeSha256: sha(before.markup), afterSha256: sha(after.markup),
          beforeTypography: before.typography, afterTypography: after.typography,
          jpegSha256: sha(jpeg) };
        rows[global] = row;
        if (first === local || row.beforeSha256 !== row.afterSha256 ||
            [34, 35, 36, 104, 105, 106, 230, 231, 232, 447, 448, 449, 750, 751, 752].includes(global)) {
          await Promise.all([fs.writeFile(path.join(output, `frame-${global}.jpg`), jpeg),
            fs.writeFile(path.join(output, `state-${global}.json`), JSON.stringify({ row, before, after }))]);
        }
      }
    } finally {
      file.end();
      await Promise.all([new Promise((resolve, reject) => {
        file.on('close', resolve);
        file.on('error', reject);
      }), browser.close()]);
    }
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps),
      '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '14',
      '-pix_fmt', 'yuv420p', name + '.mp4'], { cwd: output, stdio: ['pipe', 'inherit', 'inherit'] });
    await Promise.all([pipeline(createReadStream(jpegPath), ff.stdin), new Promise((resolve, reject) => {
      ff.on('close', code => code === 0 ? resolve() : reject(Error('FFmpeg failed with code ' + code)));
      ff.on('error', reject);
    })]);
    await fs.unlink(jpegPath);
  }));
  for (let worker = 0; worker < workers && worker * per < size; worker++) {
    concat.push(`file '${shot.id}-${worker}.mp4'`, `duration ${(Math.min(per, size - worker * per) / fps).toFixed(9)}`);
  }
  process.stdout.write(`${shot.id} ${size} frames at ${workers} workers\n`);
}
await fs.writeFile(path.join(output, 'segs.txt'), 'ffconcat version 1.0\n' + concat.join('\n') + '\n');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'segs.txt',
  '-c', 'copy', 'video.mp4'], { cwd: output, stdio: 'inherit' });
await fs.writeFile(path.join(output, 'captured.json'), JSON.stringify({ fps, workers, frames: rows }, null, 2));
closeServer();
