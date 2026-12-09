import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism, cpus } from 'node:os';
import { resolve } from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import audioJson from '../../assets/audio.registry.json' with { type:'json' };
import visualJson from '../../assets/visual.registry.json' with { type:'json' };
import briefJson from './tomhung-preview.brief.json' with { type:'json' };
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { prepareScene, sampleStageFrame } from '../../src/visual/hd2d/frame.ts';
import { actionTiming } from '../../src/visual/hd2d/motion.ts';
import { compileVisualPreview } from '../../src/visual/hd2d/preview.ts';
import { cinematicPixelV1 as style } from '../../src/visual/styles/cinematic-pixel-v1/style.ts';

const output = resolve('out/tomhung-v1');
const stillsOnly = process.argv.includes('--stills-only');
const gl = process.env.HD2D_GL ?? 'angle';
const concurrency = Number(process.env.TOMHUNG_CONCURRENCY ?? Math.min(4,availableParallelism()));
const chrome = process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const ffmpeg = process.env.HD2D_FFMPEG ?? 'ffmpeg';
const ffprobe = process.env.HD2D_FFPROBE ?? 'ffprobe';
const visualRegistry = VisualRegistrySchema.parse(visualJson);
const audio = AudioRegistrySchema.parse(audioJson);
const timeline = compileVisualPreview(BriefSchema.parse(briefJson),visualRegistry,audio);
const seconds = (start) => (performance.now()-start)/1000;
const props = {timeline,qualityProfile:'preview'};
const metrics = {node:process.version,cpu:cpus()[0]?.model,gl,concurrency};
const shotById = (id) => timeline.shots.find((shot) => shot.id === id);

const keyframes = [
  ['walk',15],['walk',42],['turn',35],['hood-up',18],['lantern',32],
  ['compass',16],['compass',45],['book',35],['door',42],['door',59],['key',41],['reaction',20],
].map(([id,localFrame]) => ({id,localFrame,frame:shotById(id).globalStartFrame+localFrame}));
metrics.keyframes = keyframes;

function checkFeet() {
  let plantedPairs = 0, maxWorldDrift = 0;
  for (const shot of timeline.shots) {
    if (!['walk','carry','pick-up','reach','open-door'].includes(shot.motion)) continue;
    const input = {shot,stylePack:style,visualRegistry,fps:30,width:1920,height:1080,qualityProfile:'preview'};
    const scene = prepareScene(input);
    let previous;
    for (let localFrame=0;localFrame<shot.localDurationFrames;localFrame++) {
      const {feet} = sampleStageFrame({...input,localFrame},scene).actors[0];
      if (previous) for (const [i,foot] of feet.entries()) {
        if (foot.raised || previous[i].raised) continue;
        plantedPairs++;
        maxWorldDrift = Math.max(maxWorldDrift,Math.hypot(...foot.at.map((n,a) => n-previous[i].at[a])));
      }
      previous = feet;
    }
  }
  if (maxWorldDrift > 1e-9) throw new Error('Planted foot drift: '+maxWorldDrift);
  return {plantedPairs,maxWorldDrift};
}

const ff = (tool,args) => execFileSync(tool,args,{windowsHide:true,maxBuffer:12*1024*1024});
const rgbaHash = (file) => createHash('sha256').update(ff(ffmpeg,[
  '-loglevel','error','-i',file,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-threads','1','pipe:1',
])).digest('hex');

await mkdir(output,{recursive:true});
metrics.footContacts = checkFeet();
const startBundle = performance.now();
const serveUrl = await bundle({
  entryPoint:resolve('tests/visual/tomhung-render-entry.tsx'),outDir:resolve(output,'bundle'),publicDir:resolve('public'),
  webpackOverride:(config) => ({...config,resolve:{...config.resolve,
    extensionAlias:{'.ts':['.ts','.tsx','.js'],'.tsx':['.tsx','.ts','.js'],'.js':['.ts','.tsx','.js']},
  }}),
});
metrics.bundleSeconds = seconds(startBundle);
const chromiumOptions = {gl};
const browser = await openBrowser('chrome',{browserExecutable:chrome,chromiumOptions,logLevel:'warn'});
const browserMessages = new Map();
const shared = {serveUrl,puppeteerInstance:browser,chromiumOptions,logLevel:'warn',onBrowserLog:({type,text}) => {
  if (type === 'error' || type === 'warning') {
    browserMessages.set(type+' '+text,(browserMessages.get(type+' '+text) ?? 0)+1);
  }
}};

try {
  const gpu = await browser.connection.send('SystemInfo.getInfo').catch(() => null);
  metrics.chromeRenderer = gpu?.value?.gpu?.auxAttributes?.glRenderer ?? null;
  const sheet = await selectComposition({...shared,id:'TomhungPreviewSheet',inputProps:{}});
  const sheetStart = performance.now();
  await renderStill({...shared,composition:sheet,inputProps:{},frame:0,output:resolve(output,'tomhung-preview-sheet.png')});
  metrics.sheetSeconds = seconds(sheetStart);
  const composition = await selectComposition({...shared,id:'Cinematic16x9',inputProps:props});
  const compass = shotById('compass');
  const frame = compass.globalStartFrame+actionTiming(compass.localDurationFrames).release;
  const compassStill = resolve(output,'tomhung-compass-insert.png');
  const repeatedStill = resolve(output,'tomhung-compass-insert-repeat.png');
  const stillStart = performance.now();
  for (const [at,file] of [[frame,compassStill],[keyframes[0].frame,resolve(output,'tomhung-walk-review.png')],[frame,repeatedStill]]) {
    await renderStill({...shared,composition,inputProps:props,frame:at,scale:.5,output:file});
  }
  metrics.stillSeconds = seconds(stillStart);
  const hash = rgbaHash(compassStill);
  if (rgbaHash(repeatedStill) !== hash) throw new Error('Compass insert decoded pixels changed on repeat render');
  metrics.determinism = {frame,decodedRgbaSha256:hash};

  if (!stillsOnly) {
    const motionFile = resolve(output,'tomhung-motion-test-18s.mp4');
    const motionStart = performance.now();
    let next = 60;
    await renderMedia({...shared,composition,inputProps:props,codec:'h264',muted:true,scale:.5,concurrency,
      outputLocation:motionFile,onProgress:({renderedFrames}) => {
        if (renderedFrames >= next) {
          console.log('Motion',renderedFrames+'/'+composition.durationInFrames,'at',seconds(motionStart).toFixed(1)+'s');
          next += 60;
        }
      },
    });
    const wallSeconds = seconds(motionStart);
    const {streams:[stream]} = JSON.parse(ff(ffprobe,[
      '-v','error','-select_streams','v:0','-show_entries','stream=width,height,codec_name,r_frame_rate,nb_frames,duration',
      '-of','json',motionFile,
    ]));
    if (stream.width !== 960 || stream.height !== 540 || stream.r_frame_rate !== '30/1' ||
        Number(stream.nb_frames) !== 540 || Number(stream.duration) !== 18) {
      throw new Error('Unexpected motion proof format: '+JSON.stringify(stream));
    }
    metrics.motion = {...stream,wallSeconds,renderFps:540/wallSeconds,
      sha256:createHash('sha256').update(await readFile(motionFile)).digest('hex')};
    const select = keyframes.map(({frame}) => 'eq(n,'+frame+')').join('+');
    ff(ffmpeg,['-y','-loglevel','error','-i',motionFile,
      '-vf',"select='"+select+"',scale=320:180,tile=3x4",'-frames:v','1',
      resolve(output,'tomhung-motion-keyframes.png')]);
  }
} finally {
  metrics.browserMessages = Object.fromEntries(browserMessages);
  await writeFile(resolve(output,stillsOnly ? 'metrics-stills.json' : 'metrics.json'),JSON.stringify(metrics,null,2)+'\n');
  await browser.close({silent:true});
}
console.log(JSON.stringify(metrics,null,2));
