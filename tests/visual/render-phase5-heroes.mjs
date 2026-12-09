import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { availableParallelism, cpus } from 'node:os';
import { resolve } from 'node:path';
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import audioJson from '../../assets/audio.registry.json' with { type:'json' };
import visualJson from '../../assets/visual.registry.json' with { type:'json' };
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { prepareScene, sampleStageFrame } from '../../src/visual/hd2d/frame.ts';
import { compileVisualPreview, hd2dSampleBrief } from '../../src/visual/hd2d/preview.ts';
import { cinematicPixelV1 as style } from '../../src/visual/styles/cinematic-pixel-v1/style.ts';

const output = resolve('out/phase5-hero');
const args = new Set(process.argv.slice(2));
const renderMotion = !args.has('--stills-only');
const renderStills = !args.has('--motion-only');
const gl = process.env.HD2D_GL ?? 'angle';
const concurrency = Number(process.env.PHASE5_CONCURRENCY ?? Math.min(4,availableParallelism()));
const chrome = process.env.REMOTION_CHROME_EXECUTABLE ??
  (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const ffmpeg = process.env.HD2D_FFMPEG ?? 'ffmpeg';
const ffprobe = process.env.HD2D_FFPROBE ?? 'ffprobe';
const visualRegistry = VisualRegistrySchema.parse(visualJson);
const audio = AudioRegistrySchema.parse(audioJson);

const p = (x,y,z) => ({x,y,z});
const actor = (id,motion,expression,position,carried,facing) => ({
  id,motion,expression,position,facing,variant:carried && {prop:carried},
});
const prop = (id,position,state,instanceId) => ({id,position,state,instanceId});
const interact = (actorId,targetPropId,action,anchor = 'grip') => ({actorId,targetPropId,action,anchor});
function scene(id,background,camera,lighting,vfx,characters,props = [],interaction,entryState) {
  const [{id:character,motion,expression}] = characters;
  return {id,background,camera,lighting,vfx,characters,props,character,motion,expression,interaction,entryState,
    silent:true,durationFrames:60};
}

const traveler = 'traveler', keeper = 'gatekeeper', watcher = 'mysterious';
const scenes = BriefSchema.shape.shots.parse([
  scene('hero-night-village','ancient-village','wide','night',['fog','dust'],
    [actor(traveler,'carry','worried',p(-2.24,0,.78),'lantern'),actor(keeper,'idle','focused',p(1.92,0,-.8))],
    [prop('signpost',p(-2.78,0,-.38),'curfew-warning')]),
  scene('hero-mystery-forest','forest','tracking','moonlight',['fog','fireflies'],
    [actor(traveler,'walk','focused',p(-1.85,0,.74),'lantern'),actor(watcher,'idle','neutral',p(2.05,0,-2.25))],
    [prop('foliage-rock',p(-2.85,0,-.6))]),
  scene('insert-curfew','ancient-village','insert','moonlight',['dust'],
    [actor(traveler,'reach','worried',p(-.86,0,.63))],
    [prop('signpost',p(.36,0,.09),'curfew-warning','warning')],interact(traveler,'warning','reach')),
  scene('lift-travel-lantern','ancient-village','close-up','night',['fog'],
    [actor(traveler,'pick-up','focused',p(-.62,0,.56))],
    [prop('lantern',p(.54,0,.36),'lit','floor-lantern')],interact(traveler,'floor-lantern','pick-up')),
  scene('door-to-inn','inn','medium','candlelight',['dust'],
    [actor(keeper,'open-door','focused',p(-1.65,0,.73))],
    [prop('wooden-door',p(.72,0,.08),undefined,'latch'),prop('lantern',p(1.62,0,.39))],
    interact(keeper,'latch','open-door')),
  scene('hero-inn-interior','inn','wide','candlelight',['fire','dust'],
    [actor(traveler,'idle','neutral',p(-1.73,0,.62),undefined,'back'),actor('villager','sit','happy',p(1.61,0,-.3))],
    [prop('table-chair',p(2.2,0,.39),undefined,'supper'),prop('book',p(2.82,1.14,.36),'open'),
      prop('lantern',p(2.25,1.14,.18))],interact('villager','supper','sit','seat')),
  scene('insert-open-book','inn','insert','candlelight',[],
    [actor(traveler,'reach','focused',p(-.84,0,.67))],
    [prop('table-chair',p(-.46,0,.03)),prop('book',p(.20,1.14,.07),'open','chronicle'),prop('lantern',p(.77,1.14,-.15))],
    interact(traveler,'chronicle','reach','surface')),
  scene('insert-open-chest','ancient-ruins','insert','lantern',['dust'],
    [actor(watcher,'pick-up','surprised',p(-.69,0,.51))],
    [prop('chest',p(.25,0,.12),'open'),prop('key',p(.32,.181,-.065),undefined,'relic'),
      prop('lantern',p(1.24,0,.19))],interact(watcher,'relic','pick-up')),
  scene('village-reawakening','ancient-village','reveal','moonlight',['fog','fireflies'],
    [actor(traveler,'look-around','happy',p(-.55,0,.61),'lantern')],[],undefined,'village_reawakening'),
]);
const timeline = compileVisualPreview(hd2dSampleBrief(scenes),visualRegistry,audio);
const since = (start) => +((performance.now()-start)/1000).toFixed(3);
const oldResults = await readFile(resolve(output,'metrics.json'),'utf8').then(JSON.parse).catch(() => ({}));
const metrics = { ...oldResults, node:process.version,cpu:cpus()[0]?.model,gl,concurrency };
const save = () => writeFile(resolve(output,'metrics.json'),JSON.stringify(metrics,null,2)+'\n');
await mkdir(output,{recursive:true});
const started = performance.now();
const serveUrl = await bundle({
  entryPoint:resolve('tests/visual/phase5-render-entry.tsx'),outDir:resolve(output,'bundle'),publicDir:resolve('public'),
  webpackOverride:(config) => ({...config,resolve:{...config.resolve,
    extensionAlias:{'.ts':['.ts','.tsx','.js'],'.tsx':['.tsx','.ts','.js'],'.js':['.ts','.tsx','.js']},
  }}),
});
metrics.bundleSeconds = since(started);
const chromiumOptions = {gl};
const browser = await openBrowser('chrome',{browserExecutable:chrome,chromiumOptions,logLevel:'warn'});
const logs = new Map();
const onBrowserLog = ({type,text}) => {
  if (type === 'error' || type === 'warning') logs.set(type+' '+text,(logs.get(type+' '+text) ?? 0)+1);
};
const shared = {serveUrl,puppeteerInstance:browser,chromiumOptions,logLevel:'warn',onBrowserLog};
const inputProps = {timeline,qualityProfile:'final'};
const frameFor = (id,localFrame) => {
  const take = timeline.shots.find((shot) => shot.id === id);
  if (!take) throw new Error('Missing shot '+id);
  return take.globalStartFrame+localFrame;
};

function probe(file) {
  const data = JSON.parse(execFileSync(ffprobe,['-v','error','-select_streams','v:0','-show_entries',
    'stream=width,height,codec_name,r_frame_rate,nb_frames,duration','-of','json',file],{windowsHide:true}));
  return data.streams[0];
}

function readPixels(file) {
  return execFileSync(ffmpeg,['-loglevel','error','-i',file,'-frames:v','1','-pix_fmt','rgba',
    '-f','rawvideo','-threads','1','pipe:1'],{windowsHide:true,maxBuffer:12*1024*1024});
}

async function inspect(file,seconds) {
  return {...probe(file),seconds,bytes:(await stat(file)).size,
    sha256:createHash('sha256').update(await readFile(file)).digest('hex')};
}

function sheetCounts(file,w,h) {
  const {width} = probe(file);
  const rgba = readPixels(file);
  const background = 0x293754;
  return Array.from({length:4},(_,i) => {
    const colors = new Set();
    let covered = 0;
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const value = rgba.readUIntBE(((392+y)*width+25+200*i+x)*4,3);
      if (value === background) continue;
      covered++;
      colors.add(value);
    }
    return {covered,colors:colors.size};
  });
}

function sampleMotion() {
  let tested = 0, maxDrift = 0;
  for (const shot of timeline.shots) {
    if (!['walk','carry','run'].includes(shot.motion)) continue;
    const options = {shot,stylePack:style,visualRegistry,fps:30,width:1920,height:1080,qualityProfile:'preview'};
    const prepared = prepareScene(options);
    let previous;
    for (let frame=0;frame<shot.localDurationFrames;frame++) {
      const {feet} = sampleStageFrame({...options,localFrame:frame},prepared).actors[0];
      if (previous) for (const [i,foot] of feet.entries()) {
        if (foot.raised || previous[i].raised) continue;
        tested++;
        maxDrift = Math.max(maxDrift,Math.hypot(...foot.at.map((n,a) => n-previous[i].at[a])));
      }
      previous = feet;
    }
  }
  return {plantedPairs:tested,maxWorldDrift:maxDrift};
}
try {
  const gpu = await browser.connection.send('SystemInfo.getInfo').catch(() => null);
  metrics.chromeRenderer = gpu?.value?.gpu?.auxAttributes?.glRenderer ?? null;
  metrics.footContacts = sampleMotion();
  if (renderStills) {
    const composition = await selectComposition({...shared,id:'Cinematic16x9',inputProps});
    metrics.stills = {};
    for (const [id,frame] of [
      ['hero-night-village',31],['hero-mystery-forest',34],['hero-inn-interior',32],
      ['insert-curfew',32],['insert-open-book',27],['insert-open-chest',20],['village-reawakening',39],
    ]) {
      const file = resolve(output,id+'.png');
      const start = performance.now();
      await renderStill({...shared,composition,inputProps,frame:frameFor(id,frame),output:file});
      metrics.stills[id] = await inspect(file,since(start));
      console.log(id,metrics.stills[id].seconds+'s');
    }
    const layeredProps = {...inputProps,qualityProfile:'preview',styleOverride:{...style,renderer:'hd2d-25d'}};
    const layered = await selectComposition({...shared,id:'Cinematic16x9',inputProps:layeredProps});
    for (const [id,frame] of [['hero-night-village',31],['hero-mystery-forest',34],['hero-inn-interior',32]]) {
      const name = id.replace('hero-','fallback-');
      const file = resolve(output,name+'.png');
      const start = performance.now();
      await renderStill({...shared,composition:layered,inputProps:layeredProps,frame:frameFor(id,frame),scale:.5,output:file});
      metrics.stills[name] = await inspect(file,since(start));
    }
    const repeat = resolve(output,'hero-night-village-repeat.png');
    await renderStill({...shared,composition,inputProps,frame:frameFor('hero-night-village',31),output:repeat});
    const hashPixels = (file) => createHash('sha256').update(readPixels(file)).digest('hex');
    const pixelHash = hashPixels(resolve(output,'hero-night-village.png'));
    if (hashPixels(repeat) !== pixelHash) throw new Error('Repeated village render produced different decoded pixels.');
    metrics.repeatedFrame = {id:'hero-night-village',localFrame:31,decodedPixelSha256:pixelHash};
    metrics.spriteSheets = {};
    for (const [frameWidth,frameHeight] of [[48,64],[64,96]]) {
      const sheetProps = {frameWidth,frameHeight};
      const composition = await selectComposition({...shared,id:'Phase5SpriteSheet',inputProps:sheetProps});
      const size = frameWidth+'x'+frameHeight;
      const file = resolve(output,'sprite-comparison-'+size+'.png');
      const start = performance.now();
      await renderStill({...shared,composition,inputProps:sheetProps,frame:0,output:file});
      metrics.spriteSheets[size] = {...await inspect(file,since(start)),nativePixels:frameWidth*frameHeight,
        characters:sheetCounts(file,frameWidth,frameHeight)};
      console.log('sprite sheet',size,metrics.spriteSheets[size].seconds+'s');
    }
    await save();
  }
  if (renderMotion) {
    const previewProps = {...inputProps,qualityProfile:'preview'};
    const composition = await selectComposition({...shared,id:'Cinematic16x9',inputProps:previewProps});
    const file = resolve(output,'hero-motion-18s.mp4');
    const start = performance.now();
    let next = 60;
    await renderMedia({...shared,composition,inputProps:previewProps,codec:'h264',muted:true,scale:.5,concurrency,
      outputLocation:file,onProgress:({renderedFrames}) => {
        if (renderedFrames >= next) {
          console.log('Motion',renderedFrames+'/'+composition.durationInFrames,'at',since(start)+'s');
          next += 60;
        }
      },
    });
    const seconds = since(start);
    metrics.motion = {...await inspect(file,seconds),renderFps:+(composition.durationInFrames/seconds).toFixed(2)};
    execFileSync(ffmpeg,['-y','-loglevel','error','-i',file,'-vf','fps=1/2:start_time=0,scale=320:180,tile=3x3',
      '-frames:v','1',resolve(output,'motion-keyframes.png')],{windowsHide:true});
    const contacts = [15,27,39,190,211,235,249,271,297,429,451,469]
      .map((frame) => "eq(n,"+frame+")").join('+');
    execFileSync(ffmpeg,['-y','-loglevel','error','-i',file,'-vf',
      "select='"+contacts+"',scale=320:180,tile=3x4",'-frames:v','1',resolve(output,'motion-contact-keyframes.png')],
      {windowsHide:true});
  }
  metrics.browserWarnings = Object.fromEntries(logs);
  console.log(JSON.stringify(metrics,null,2));
} finally {
  metrics.browserWarnings = Object.fromEntries(logs);
  await save();
  await browser.close({silent:true});
}
