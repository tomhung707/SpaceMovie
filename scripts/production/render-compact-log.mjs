import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [, , logFilePath, targetScript, ...targetArgs] = process.argv;

if (!logFilePath || !targetScript) {
  console.error('Usage: node render-compact-log.mjs <logFilePath> <targetScript> [...args]');
  process.exit(2);
}

fs.mkdirSync(path.dirname(logFilePath), { recursive: true });
const logStream = fs.createWriteStream(logFilePath, { flags: 'w', encoding: 'utf8' });

const t0 = Date.now();
console.log(`[render] Started ${path.basename(targetScript)} -> full log: ${logFilePath}`);

const child = spawn(process.execPath, [targetScript, ...targetArgs], {
  cwd: process.cwd(),
  stdio: ['ignore', 'pipe', 'pipe'],
});

let bundleReported100 = false;
let lastMilestonePct = -1;
let latestFrame = 0;
let latestTotal = 0;
let lastHeartbeatAt = Date.now();
let stdoutCarry = '';
let stderrCarry = '';

function inspectLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;

  if (/Bundling 100%/i.test(trimmed) && !bundleReported100) {
    bundleReported100 = true;
    console.log('[render] Bundling 100%');
    return;
  }

  const m = trimmed.match(/Rendered\s+(\d+)\s*\/\s*(\d+)/i);
  if (m) {
    const done = Number(m[1]);
    const total = Number(m[2]);
    if (total > 0) {
      latestFrame = done;
      latestTotal = total;
      const pct = Math.floor((done / total) * 100);
      for (const gate of [25, 50, 75, 100]) {
        if (pct >= gate && lastMilestonePct < gate) {
          lastMilestonePct = gate;
          console.log(`[render] Rendered ${gate}% (${done}/${total})`);
        }
      }
    }
    return;
  }

  if (/^(Error:|TypeError:|RemotionError:|FFmpeg error|Uncaught)/i.test(trimmed)) {
    console.error(`[render-warn] ${trimmed.slice(0, 220)}`);
  }
}

function feedChunk(chunk, isErr) {
  const text = chunk.toString('utf8');
  logStream.write(text);
  if (isErr) {
    stderrCarry += text;
    const parts = stderrCarry.split(/\r?\n/);
    stderrCarry = parts.pop() ?? '';
    for (const l of parts) inspectLine(l);
  } else {
    stdoutCarry += text;
    const parts = stdoutCarry.split(/\r?\n/);
    stdoutCarry = parts.pop() ?? '';
    for (const l of parts) inspectLine(l);
  }
}

child.stdout.on('data', (chunk) => feedChunk(chunk, false));
child.stderr.on('data', (chunk) => feedChunk(chunk, true));

const heartbeatTimer = setInterval(() => {
  const now = Date.now();
  if (now - lastHeartbeatAt >= 15000 && latestTotal > 0 && latestFrame < latestTotal) {
    lastHeartbeatAt = now;
    const sec = ((now - t0) / 1000).toFixed(1);
    console.log(`[render] Heartbeat: ${latestFrame}/${latestTotal} frames (${sec}s elapsed)`);
  }
}, 5000);
heartbeatTimer.unref?.();

child.on('error', (err) => {
  clearInterval(heartbeatTimer);
  logStream.end();
  console.error(`[render] Spawn error: ${err.message}`);
  process.exit(1);
});

child.on('close', (code) => {
  clearInterval(heartbeatTimer);
  if (stdoutCarry) inspectLine(stdoutCarry);
  if (stderrCarry) inspectLine(stderrCarry);
  logStream.end(() => {
    const elapsedSec = ((Date.now() - t0) / 1000).toFixed(2);
    if (code === 0) {
      console.log(`[render] Completed in ${elapsedSec}s (log: ${logFilePath})`);
      process.exit(0);
    } else {
      console.error(`[render] Failed (exit=${code}) after ${elapsedSec}s. Tail of ${logFilePath}:`);
      try {
        const raw = fs.readFileSync(logFilePath, 'utf8');
        const tail = raw.split(/\r?\n/).slice(-25).join('\n');
        console.error(tail);
      } catch {
        // ignore read error
      }
      process.exit(code ?? 1);
    }
  });
});
