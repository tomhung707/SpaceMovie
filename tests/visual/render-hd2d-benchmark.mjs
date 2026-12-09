import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { cpus, totalmem } from 'node:os';
import { resolve } from 'node:path';
import { format } from 'node:util';
import { promisify } from 'node:util';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import audioJson from '../../assets/audio.registry.json' with { type: 'json' };
import visualJson from '../../assets/visual.registry.json' with { type: 'json' };
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { compileVisualPreview, hd2dSampleBrief, hd2dSampleShots } from '../../src/visual/hd2d/preview.ts';
import { cinematicPixelV1 } from '../../src/visual/styles/cinematic-pixel-v1/style.ts';

const run = promisify(execFile);
const output = resolve(process.argv[2] ?? 'out/hd2d-benchmark');
const smoke = process.argv.includes('--stills-only');
const angle = process.env.HD2D_GL ?? 'angle';
const chrome = process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const scale = .5;
const concurrency = 2;
const visualRegistry = VisualRegistrySchema.parse(visualJson);
const audioRegistry = AudioRegistrySchema.parse(audioJson);
const secondsSince = (start) => (performance.now()-start)/1000;
const round = (n) => Math.round(n*100)/100;
const jobs = [
  ['canary',hd2dSampleShots],
  ...hd2dSampleShots.map((shot) => [shot.id,[shot]]),
];

const requestProcesses = `
$rows = Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,CreationDate,KernelModeTime,UserModeTime,WorkingSetSize
$rows | ConvertTo-Json -Compress
`;

async function processSample() {
  if (process.platform !== 'win32') return null;
  const { stdout } = await run('powershell.exe',['-NoProfile','-NonInteractive','-Command',requestProcesses],
    { timeout:16000,windowsHide:true,maxBuffer:4*1024*1024 });
  const rows = JSON.parse(stdout);
  const children = new Map();
  for (const row of rows) {
    const siblings = children.get(row.ParentProcessId) ?? [];
    siblings.push(row);
    children.set(row.ParentProcessId,siblings);
  }
  const root = rows.find(({ProcessId}) => ProcessId === process.pid);
  const selected = root ? [root] : [];
  const seen = new Set([process.pid]);
  for (const item of selected) {
    for (const child of children.get(item.ProcessId) ?? []) {
      if (!seen.has(child.ProcessId)) {
        seen.add(child.ProcessId);
        selected.push(child);
      }
    }
  }
  return selected;
}

async function gpuSample() {
  const {stdout} = await run('nvidia-smi',['--query-gpu=utilization.gpu,memory.used','--format=csv,noheader,nounits'],
    {timeout:10000,windowsHide:true});
  const values = stdout.trim().split(/\r?\n/)[0].split(',').map((value) => Number(value.trim()));
  return values.every(Number.isFinite) ? values : null;
}

async function monitor(task) {
  const peaks = { treeCpuOneCorePct:null, treeRamMiB:null, gpuDevicePct:null, gpuDeviceVramMiB:null, samples:0 };
  const samplingErrors = new Set();
  let previous = new Map();
  let previousTime = 0;
  let pending;
  const maximum = (key,value) => { peaks[key] = Math.max(peaks[key] ?? 0,value); };
  function sample() {
    if (pending) return;
    const now = performance.now();
    pending = Promise.allSettled([processSample(),gpuSample()]).then(([processes,gpu]) => {
      if (processes.status === 'fulfilled' && processes.value) {
        const rows = processes.value;
        const current = new Map(rows.map((row) => [
          `${row.ProcessId}:${row.CreationDate}`,Number(row.KernelModeTime)+Number(row.UserModeTime),
        ]));
        if (previousTime) {
          let delta = 0;
          for (const [key,cpu] of current) {
            if (previous.has(key)) delta += Math.max(0,cpu-previous.get(key));
          }
          maximum('treeCpuOneCorePct',delta/10000/(now-previousTime)*100);
        }
        previous = current;
        previousTime = now;
        maximum('treeRamMiB',rows.reduce((sum,row) => sum+Number(row.WorkingSetSize),0)/1048576);
      } else if (processes.status === 'rejected') samplingErrors.add(String(processes.reason).split('\n')[0]);
      if (gpu.status === 'fulfilled' && gpu.value) {
        maximum('gpuDevicePct',gpu.value[0]);
        maximum('gpuDeviceVramMiB',gpu.value[1]);
      } else if (gpu.status === 'rejected') samplingErrors.add(String(gpu.reason).split('\n')[0]);
      peaks.samples++;
    }).finally(() => { pending = undefined; });
  }
  const timer = setInterval(sample,1500);
  sample();
  try {
    const started = performance.now();
    await task();
    return { wallSeconds:round(secondsSince(started)), collect:async () => {
      await pending;
      return { ...Object.fromEntries(Object.entries(peaks).map(([key,value]) => [key,value === null ? null : round(value)])),
        samplingErrors:[...samplingErrors] };
    } };
  } finally {
    clearInterval(timer);
    await pending;
  }
}

function pixelHash(file) {
  const pixels = execFileSync(process.env.HD2D_FFMPEG ?? 'ffmpeg',[
    '-loglevel','error','-threads','1','-i',file,'-frames:v','1','-f','rawvideo','-pix_fmt','rgba','-threads','1','pipe:1',
  ],{maxBuffer:16*1024*1024,windowsHide:true});
  return createHash('sha256').update(pixels).digest('hex');
}

await mkdir(output,{recursive:true});
const started = performance.now();
const serveUrl = await bundle({
  entryPoint:resolve('src/index.ts'),outDir:resolve(output,'bundle'),publicDir:resolve('public'),
  webpackOverride:(config) => ({...config,resolve:{...config.resolve,
    extensionAlias:{'.ts':['.ts','.tsx','.js'],'.tsx':['.tsx','.ts','.js'],'.js':['.ts','.tsx','.js']},
  }}),
});
const results = { width:1920*scale,height:1080*scale,fps:30,concurrency,bundleSeconds:round(secondsSince(started)),
  machine:{platform:process.platform,node:process.version,cpu:cpus()[0]?.model,logicalCpus:cpus().length,ramMiB:round(totalmem()/1048576)},
  angle,chrome,renderers:[] };
const save = () => writeFile(resolve(output,'results.json'),JSON.stringify(results,null,2)+'\n');
let failed = false;

for (const renderer of ['hd2d-three','hd2d-25d']) {
  const resultsForRenderer = {renderer,jobs:[],hashes:[],browserLogs:{}};
  results.renderers.push(resultsForRenderer);
  const directory = resolve(output,renderer);
  await mkdir(directory,{recursive:true});
  let browser;
  try {
    browser = await openBrowser('chrome',{
      browserExecutable:chrome,chromiumOptions:{gl:angle},logLevel:'warn',
    });
    const gpu = await browser.connection.send('SystemInfo.getInfo').catch(() => null);
    const gpuInfo = gpu?.value?.gpu;
    resultsForRenderer.chromeGpu = gpuInfo ? {
      devices:gpuInfo.devices, glRenderer:gpuInfo.auxAttributes?.glRenderer,
      status:gpuInfo.featureStatus?.webgl2,
    } : null;
    const onBrowserLog = ({type,text}) => {
      if (/webgl|gpu|context lost/i.test(text) || ['error','warning'].includes(type)) {
        const key = `${type} ${text}`;
        resultsForRenderer.browserLogs[key] = (resultsForRenderer.browserLogs[key] ?? 0)+1;
      }
    };
    const timelines = jobs.map(([id,shots]) => [id,compileVisualPreview(hd2dSampleBrief(shots),visualRegistry,audioRegistry)]);
    for (const [id,timeline] of timelines) {
      const inputProps = {timeline,styleOverride:{...cinematicPixelV1,renderer}};
      const render = {serveUrl,inputProps,puppeteerInstance:browser,logLevel:'warn',onBrowserLog};
      const composition = await selectComposition({...render,id:'Cinematic16x9'});
      if (id === 'canary') {
        for (const label of ['a','b']) {
          const file = resolve(directory,`frame-045-${label}.png`);
          await renderStill({...render,composition,frame:45,scale,output:file});
          resultsForRenderer.hashes.push(pixelHash(file));
        }
        const distinct = resolve(directory,'frame-074.png');
        await renderStill({...render,composition,frame:74,scale,output:distinct});
        resultsForRenderer.distinctFrameHash = pixelHash(distinct);
        if (resultsForRenderer.hashes[0] !== resultsForRenderer.hashes[1]) throw new Error('Pixel hashes differ at frame 45.');
        if (resultsForRenderer.hashes[0] === resultsForRenderer.distinctFrameHash) throw new Error('Frames 45 and 74 have identical pixels.');
        console.log(renderer,'frame 45',resultsForRenderer.hashes[0]);
      } else {
        for (const fraction of [.33,.58,.84]) {
          const frame = Math.round((timeline.totalFrames-1)*fraction);
          await renderStill({...render,composition,frame,scale,output:resolve(directory,`${id}-f${frame}.png`)});
        }
      }
      if (!smoke) {
        const measured = await monitor(() => renderMedia({...render,composition,codec:'h264',scale,concurrency,
          outputLocation:resolve(directory,`${id}.mp4`)}));
        resultsForRenderer.jobs.push({id,frames:timeline.totalFrames,wallSeconds:measured.wallSeconds,
          renderFps:round(timeline.totalFrames/measured.wallSeconds),...await measured.collect()});
        console.log(format('%s %s %s',renderer,id,JSON.stringify(resultsForRenderer.jobs.at(-1))));
      }
      await save();
    }
  } catch (error) {
    failed = true;
    resultsForRenderer.failure = error.stack ?? String(error);
    console.error(renderer,resultsForRenderer.failure);
  } finally {
    await browser?.close({silent:true});
    await save();
  }
}
if (failed) process.exitCode = 1;
