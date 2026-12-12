import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import {isDeepStrictEqual} from 'node:util';
import { assetIndex, hasAsset, missingAssets } from './assets.mjs';
import { cameras } from './camera.mjs';
import { compositionIndex, validate } from './composer.mjs';
import { tracks, transitions, typeStyles } from './motion.mjs';
import { addDemo } from './specimens.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const studio=path.resolve(here,'../../../..');
const cache=process.env.PHASE_SCENE_CACHE??path.join(studio,'.cache','phase14c-run');
const browserRoot=process.env.PHASE_SCENE_BROWSER_ROOT??here;
const out=process.env.PHASE14C_OUT??path.join(studio,'out','phase14c-review');
const dist=path.resolve(process.env.PHASE14C_WEB??path.join(cache,'web'));
const workers=4;
const args=process.argv.slice(2);
const clock=()=>performance.now();
const elapsed=t=>Math.round(clock()-t);
const hash=x=>createHash('sha256').update(x).digest('hex');
const json=async p=>JSON.parse((await fs.readFile(p,'utf8')).replace(/^\uFEFF/,''));
const save=async(p,x)=>fs.writeFile(p,JSON.stringify(x,null,2)+'\n','utf8');
const exists=p=>fs.access(p).then(()=>true,()=>false);
const frameId=f=>String(f).padStart(5,'0');
const scale=process.env.TOMHUNG_RENDER_SCALE==='2'?2:1;

async function call(cmd,argv,timeout=90_000){
  return new Promise((resolve,reject)=>{
    const proc=spawn(cmd,argv,{stdio:'inherit',windowsHide:true});
    const timer=setTimeout(()=>{proc.kill();reject(new Error(`${cmd} timed out after ${timeout}ms`));},timeout);
    proc.once('error',e=>{clearTimeout(timer);reject(e);});
    proc.once('close',code=>{clearTimeout(timer);code?reject(new Error(`${cmd} exit ${code}`)):resolve();});
  });
}

async function loadShow(specFile,timelineFile){
  const spec=await json(specFile),timeline=await json(timelineFile);
  if(browserRoot===here)validate(spec,timeline);
  return {mode:'show',spec,timeline};
}

const actions={
  async indices(){
    const dest=args[1]??out;
    await fs.mkdir(dest,{recursive:true});
    await save(path.join(dest,'ASSET_INDEX_COMPACT.json'),Object.values(assetIndex).filter(a=>hasAsset(a.id)).map(a=>[a.id,a.category,a.tags]));
    await save(path.join(dest,'MOTION_INDEX_COMPACT.json'),{object:Object.keys(tracks),type:Object.keys(typeStyles),transition:Object.keys(transitions)});
    await save(path.join(dest,'CAMERA_INDEX_COMPACT.json'),cameras);
    await save(path.join(dest,'COMPOSITION_INDEX_COMPACT.json'),compositionIndex);
  },
  async gaps(){console.log(JSON.stringify(missingAssets(await json(args[1])),null,2));},
};
if(actions[args[0]]){await actions[args[0]]();process.exit(0);}

await fs.mkdir(cache,{recursive:true});await fs.mkdir(out,{recursive:true});
const atBundle=clock();
await build({root:browserRoot,configFile:false,base:'/',build:{outDir:dist,emptyOutDir:true,target:'chrome114'},logLevel:'error'});
const bundleMs=elapsed(atBundle);
const digest=createHash('sha256');
digest.update(await fs.readFile(path.join(dist,'index.html')));
for(const file of (await fs.readdir(path.join(dist,'assets'))).sort())digest.update(await fs.readFile(path.join(dist,'assets',file)));
const fingerprint=digest.digest('hex');
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const server=createServer((req,res)=>{
  const name=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html';
  const file=path.resolve(dist,name);
  if(!file.startsWith(dist+path.sep)){res.writeHead(403).end();return;}
  const read=createReadStream(file);
  read.once('open',()=>{res.setHeader('Content-Type',types[path.extname(file)]??'application/octet-stream');read.pipe(res);});
  read.once('error',()=>res.writeHead(404).end());
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const driver=process.env.PHASE14C_PLAYWRIGHT;
const {chromium}=await import(driver?pathToFileURL(driver):'playwright-core');
let browser;

async function openPage(data){
  const at=clock(),page=await browser.newPage({viewport:{width:540,height:960},deviceScaleFactor:scale});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`,{timeout:15_000});
  await page.waitForFunction(()=>window.ready,{timeout:15_000});
  await page.evaluate(d=>window.setup(d),data);
  return {page,errors,loadMs:elapsed(at)};
}

async function capture(page,errors,f,file){
  const receipt=await page.evaluate(v=>window.render(v),f);
  if(errors.length)throw new Error(errors.join('\n'));
  await page.screenshot({path:file,type:'jpeg',quality:92,timeout:15_000});
  return receipt;
}

async function render(data,name,audio){
  const overall=clock(),layout=data.timeline;
  const pages=await Promise.all(Array.from({length:workers},()=>openPage(data)));
  const scenes=[];
  const donorPath=process.env.TOMHUNG_REVIEW_FRAME_DONOR;
  const donor=scale===1&&donorPath?await json(donorPath):null;
  const started=clock();
  const proofAt=(show,i)=>{
    const shot=show.timeline.shots[i],scene=show.spec.scenes?.[i];
    const previous=scene?.bridge&&i>0?{scene:show.spec.scenes[i-1],shot:show.timeline.shots[i-1]}:null;
    return {mode:show.mode,scene:scene??show.spec,shot,style:show.timeline.captionStyle,captionMode:show.timeline.captionMode,
      ...(previous?{previous}:{})};
  };
  try{
    for(const [i,shot] of layout.shots.entries()){
      const proof=proofAt(data,i);
      const signature=hash(fingerprint+JSON.stringify(proof)+(scale===1?'':`@${scale}`));
      const dir=path.join(cache,'frames',signature);
      await fs.mkdir(dir,{recursive:true});
      const old=donor?.receipt.scenes[i];
      const sameInput=old?.id===shot.id&&isDeepStrictEqual(proof,proofAt(donor.data,i));
      const oldSignature=sameInput?hash(donor.receipt.bundleSha256+JSON.stringify(proofAt(donor.data,i))):null;
      const fallback=oldSignature===old?.signature?path.join(donor.cache,oldSignature):null;
      let captured=0,cached=0,inherited=0;
      const list=[];
      await Promise.all(pages.map(async({page,errors},w)=>{
        for(let f=shot.globalStartFrame+w;f<shot.globalEndFrame;f+=workers){
          const base=path.join(dir,frameId(f)),jpg=base+'.jpg',metadata=base+'.json';
          list[f-shot.globalStartFrame]=jpg;
          if(await exists(jpg)&&await exists(metadata)){cached++;continue;}
          const previousFrames=fallback??(scale===1&&process.env.PHASE_SCENE_EXISTING_FRAMES?path.join(process.env.PHASE_SCENE_EXISTING_FRAMES,signature):null);
          if(previousFrames){
            const lookup=path.join(previousFrames,frameId(f));
            if(await exists(lookup+'.jpg')&&await exists(lookup+'.json')){
              await fs.copyFile(lookup+'.jpg',jpg);
              await fs.copyFile(lookup+'.json',metadata);
              cached++;if(fallback)inherited++;continue;
            }
          }
          const temp=base+'.pending.jpg';
          const trace=await capture(page,errors,f,temp);
          await fs.rename(temp,jpg);await save(metadata,trace);captured++;
        }
      }));
      scenes.push({id:shot.id,signature,captured,cached,inherited,files:list});
      console.log(`${name} ${i+1}/${layout.shots.length} ${shot.id} captured=${captured} cached=${cached}`);
    }
  }finally{await Promise.all(pages.map(({page})=>page.close()));}
  const frameCaptureMs=elapsed(started);
  const runKey=process.env.PHASE_SCENE_RUN_KEY??name;
  const concat=path.join(cache,`${runKey}-frames.txt`);
  const files=scenes.flatMap(s=>s.files);
  const frameLines=files.map(f=>`file '${f.replaceAll('\\','/').replaceAll("'","'\\''")}'\noption framerate 30\nduration 0.033333333\n`);
  await fs.writeFile(concat,frameLines.join(''),'utf8');
  const encoding=clock(),output=path.join(out,`${name}.mp4`),pending=path.join(out,`${name}.pending.mp4`);
  const picture=audio?path.join(cache,`${runKey}-${hash(files.join('\n')).slice(0,16)}-picture.mp4`):pending;
  let pictureCached=Boolean(audio)&&await exists(picture);
  if(pictureCached){
    try{await call('ffmpeg',['-v','error','-nostdin','-xerror','-i',picture,'-map','0:v:0','-f','null','-'],45000);}
    catch{pictureCached=false;}
  }
  if(!pictureCached){
    const picPending=audio?picture.replace(/\.mp4$/,'.pending.mp4'):picture;
    await call('ffmpeg',['-hide_banner','-v','error','-nostdin','-y','-f','concat','-safe','0','-i',concat,'-map','0:v:0','-vf','fps=30',
      '-frames:v',String(layout.totalFrames),'-c:v','libx264','-crf','22','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',picPending]);
    if(audio)await fs.rename(picPending,picture);
  }
  const pictureEncodeMs=elapsed(encoding);
  if(audio)await call('ffmpeg',['-hide_banner','-v','error','-nostdin','-y','-i',picture,'-i',audio,
    '-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart',pending]);
  await fs.rename(pending,output);
  const receipt={name,bundleMs,assetLoadMs:pages.map(x=>x.loadMs),frameCaptureMs,pictureEncodeMs,encodeMs:elapsed(encoding),wallMs:elapsed(overall),
    bytes:(await fs.stat(output)).size,sha256:hash(await fs.readFile(output)),totalFrames:layout.totalFrames,
    captured:scenes.reduce((a,s)=>a+s.captured,0),cached:scenes.reduce((a,s)=>a+s.cached,0),scenes:scenes.map(({files,...s})=>s),
    renderer:'Vite + Chrome + FFmpeg',workers,bundleSha256:fingerprint};
  await save(path.join(out,`${name}-render.json`),receipt);
  return receipt;
}

try{
  browser=await chromium.launch({executablePath:process.env.PHASE14C_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,
    timeout:20_000,args:['--disable-background-timer-throttling','--disable-dev-shm-usage']});
  if(args[0]==='render')console.log(await render(await loadShow(args[1],args[2]),args[3],args[4]));
  else if(args[0]==='demos')for(const id of args.slice(1))console.log(await render(addDemo(id),id==='camera'?'camera-demonstration-reel':'motion-demonstration-reel'));
  else if(args[0]==='gallery'){
    const dir=path.join(out,'gallery');await fs.mkdir(dir,{recursive:true});
    const ids=Object.keys(assetIndex);
    for(let i=0;i<ids.length;i+=workers)await Promise.all(ids.slice(i,i+workers).map(async id=>{
      const {page,errors}=await openPage({mode:'asset',asset:id});
      try {await capture(page,errors,45,path.join(dir,id+'.jpg'));}finally{await page.close();}
    }));
    console.log(`${ids.length} rendered gallery cards`);
  }else if(args[0]==='stills'){
    const data=await loadShow(args[1],args[2]),{page,errors}=await openPage(data),dir=path.join(cache,'stills',args[3]);
    await fs.mkdir(dir,{recursive:true});
    for(const f of args.slice(4).map(Number))await save(path.join(dir,`${f}.json`),await capture(page,errors,f,path.join(dir,`${f}.jpg`)));
    await page.close();
  }else if(args[0]==='compat'){
    const dir=path.join(studio,'.cache','phase14b-run','data');
    for(const id of ['rings','hole','universe']){
      const data=await json(path.join(dir,id+'.json'));const {page,errors}=await openPage({mode:'legacy',...data});
      try{
        const image=path.join(cache,`legacy-${id}.jpg`);
        for(const f of [0,Math.floor(data.timeline.totalFrames/2),data.timeline.totalFrames-1])await capture(page,errors,f,image);
        console.log(`Legacy ${id}: 3 sampled frames rendered`);
      }finally{await page.close();}
    }
  }else throw new Error('indices | gaps | render | stills | demos | gallery | compat');
}finally{
  await browser?.close();await new Promise(resolve=>server.close(resolve));
}
