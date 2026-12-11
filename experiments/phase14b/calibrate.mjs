import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { bundle } from '@remotion/bundler';
import { renderFrames, selectComposition, openBrowser } from '@remotion/renderer';

const here=path.dirname(fileURLToPath(import.meta.url));
const studio=path.resolve(here,'../../../..');
const tmp=path.join(studio,'.cache','phase14b-run');
const cal=path.join(tmp,'calibration');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const reference=path.join(studio,'.cache','phase14a-lemo-native','lemo-opuscar');
const backend=process.argv[2];
const start=performance.now();
const elapsed=(t)=>Math.round(performance.now()-t);
const write=(p,o)=>fs.writeFile(p,JSON.stringify(o,null,2)+'\n');
const ffmpeg=['-hide_banner','-loglevel','error','-nostdin','-y'];
await fs.mkdir(cal,{recursive:true});

function run(binary, args, extra={}){
  const result=spawnSync(binary,args,{stdio:'pipe',encoding:'utf8',windowsHide:true,...extra});
  if(result.error||result.status!==0)throw new Error(String(result.error??result.stderr??result.status));
  return result.stdout;
}

if(backend==='A'){
  const bundleStart=performance.now();
  const empty=path.join(cal,'empty');await fs.mkdir(empty,{recursive:true});
  const entry=path.join(here,'remotion-control.tsx');
  const served=await bundle({entryPoint:entry,outDir:path.join(cal,'remotion-bundle'),publicDir:empty,enableCaching:false});
  const bundleMs=elapsed(bundleStart), load=performance.now();
  const browser=await openBrowser('chrome',{browserExecutable:chrome,logLevel:'error'});
  try{
    const content=JSON.parse(await fs.readFile(path.join(tmp,'data','rings.json'),'utf8'));
    const inputProps={content};
    const comp=await selectComposition({serveUrl:served,id:'CinematicWorldControl',inputProps,puppeteerInstance:browser,logLevel:'error'});
    const assetLoadingMs=elapsed(load), frames=path.join(cal,'a-frames');await fs.mkdir(frames,{recursive:true});
    const cap=performance.now();
    await renderFrames({composition:comp,serveUrl:served,inputProps,outputDir:null,imageFormat:'jpeg',jpegQuality:95,
      concurrency:4,puppeteerInstance:browser,logLevel:'error',onStart:()=>{},onFrameUpdate:()=>{},
      onFrameBuffer:(buf,frame)=>fs.writeFile(path.join(frames,`${String(frame).padStart(5,'0')}.jpg`),buf)});
    const frameCaptureMs=elapsed(cap),enc=performance.now();
    run('ffmpeg',[...ffmpeg,'-framerate','30','-i',path.join(frames,'%05d.jpg'),'-c:v','libx264','-preset','medium','-crf','14','-pix_fmt','yuv420p',path.join(cal,'A.mp4')]);
    await write(path.join(cal,'A-timing.json'),{backend:'Installed Remotion captured the same pure frame component',width:540,height:960,fps:30,total:180,
      workers:4,bundleMs,assetLoadingMs,frameCaptureMs,encodingMs:elapsed(enc),overallWallMs:elapsed(start)});
  }finally{await browser.close({silent:true});}
}else if(backend==='B'){
  const local=path.join(cal,'native-lemo');
  await fs.mkdir(path.join(local,'core'),{recursive:true});
  await fs.cp(path.join(reference,'core','render'),path.join(local,'core','render'),{recursive:true,force:true});
  const modules=path.join(local,'node_modules');
  try{await fs.symlink(path.join(reference,'node_modules'),modules,'junction');}catch(error){if(error.code!=='EEXIST')throw error;}
  await fs.cp(path.join(tmp,'web','assets'),path.join(local,'assets'),{recursive:true,force:true});
  await fs.mkdir(path.join(local,'data'),{recursive:true});
  await fs.copyFile(path.join(tmp,'data','rings.json'),path.join(local,'data','rings.json'));
  const html=await fs.readFile(path.join(tmp,'web','index.html'),'utf8');
  const boot=`<script>(function adapt(){if(!window.ready){setTimeout(adapt,10);return;} const frame=window.render;window.render=t=>frame(445+Math.round(t*30));window.DUR=6;window.READY=true;})()</script>`;
  await fs.writeFile(path.join(local,'index.html'),html+boot);
  process.env.PLAYWRIGHT_CHROME=chrome;
  const pageMod=await import(pathToFileURL(path.join(local,'core','render','page.mjs')));
  const load=performance.now();
  const probe=await pageMod.openDemo(local,{w:540,h:960});
  const assetLoadingSingleProbeMs=elapsed(load);
  await probe.browser.close();pageMod.closeServer();
  const cap=performance.now();
  const native=path.join(local,'core','render','video.mjs');
  const log=run(process.execPath,[native,local,'--size','540x960','--fps','30','--workers','4','--out',path.join(cal,'B.mp4')],{cwd:local});
  await fs.writeFile(path.join(cal,'B-native.log'),log);
  const digest=(buffer)=>createHash('sha256').update(buffer).digest('hex');
  const rendererSha256=digest(await fs.readFile(native));
  if(rendererSha256!==digest(await fs.readFile(path.join(reference,'core','render','video.mjs'))))throw new Error('Native renderer changed');
  await write(path.join(cal,'B-timing.json'),{backend:'Unmodified Lemo Native Chrome renderer, same Vite picture page',rendererSha256,
      width:540,height:960,fps:30,total:180,workers:4,bundleMs:'Same Vite bundle from C',assetLoadingSingleProbeMs,
      nativeCaptureAndEncodingWallMs:elapsed(cap),encodingMs:'COUPLED_IN_NATIVE_PIPELINE',nativeReportedSec:Number(log.match(/180 frames (\d+)s/)?.[1]),overallWallMs:elapsed(start)});
}else throw new Error('Use A or B');
