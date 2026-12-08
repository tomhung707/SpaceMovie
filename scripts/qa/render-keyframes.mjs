import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DEFAULT_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function resolveChrome() {
  if (process.env.REMOTION_CHROME_EXECUTABLE && fs.existsSync(process.env.REMOTION_CHROME_EXECUTABLE)) {
    return process.env.REMOTION_CHROME_EXECUTABLE;
  }
  if (fs.existsSync(DEFAULT_CHROME)) return DEFAULT_CHROME;
  return undefined;
}

const timelinePath = path.resolve(process.cwd(), process.argv[2] ?? 'projects/demo/timeline.json');
const outDir = path.resolve(process.cwd(), process.argv[3] ?? 'out/qa-keyframes');
const timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));

const totalFrames = timeline.totalFrames;
const percentages = [0, 25, 50, 75, 100];
const chromePath = resolveChrome();

fs.mkdirSync(outDir, { recursive: true });

const remotionCli = path.resolve(process.cwd(), 'node_modules/@remotion/cli/remotion-cli.js');

for (const pct of percentages) {
  const frame =
    pct === 100
      ? Math.max(0, totalFrames - 1)
      : Math.min(totalFrames - 1, Math.round((totalFrames - 1) * (pct / 100)));
  const outFile = path.join(outDir, `kf-${String(pct).padStart(3, '0')}-f${frame}.png`);
  const args = [
    remotionCli,
    'still',
    'src/index.ts',
    'Demo',
    outFile,
    `--frame=${frame}`,
    '--scale=0.5',
    `--props=${timelinePath}`,
  ];
  if (chromePath) {
    args.push(`--browser-executable=${chromePath}`);
  }
  console.log(`Rendering ${pct}% (frame ${frame}/${totalFrames - 1}) -> ${path.relative(process.cwd(), outFile)}`);
  execFileSync(process.execPath, args, { stdio: 'inherit' });
}
