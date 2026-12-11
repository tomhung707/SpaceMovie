import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { build } from 'vite';
import { assets } from './registry.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const studio=path.resolve(here,'../../../..');
const cache=path.join(studio,'.cache','phase14b-run');
const out=process.env.PHASE14B_REVIEW_DIRECTORY??path.join(studio,'out','phase14b-review');
await fs.mkdir(out,{recursive:true});
const dist=path.join(cache,'web');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const driver=path.join(studio,'.cache','phase14a-lemo-native','lemo-opuscar','node_modules','playwright-core','index.mjs');
const { chromium }=await import(pathToFileURL(driver));
const [select='stills',...args]=process.argv.slice(2);
const clock=()=>performance.now();
const elapsed=(at)=>Math.round(clock()-at);
const names={rings:'01-vong-dai-trai-dat',hole:'02-roi-vao-ho-den',universe:'03-vu-tru-lon-den-muc-nao',reel:'camera-demonstration-reel'};
const inputs=JSON.parse(await fs.readFile(path.join(cache,'inputs.json'),'utf8'));
const flag=async p=>fs.access(p).then(()=>true,()=>false);
const json=(p,value)=>fs.writeFile(p,JSON.stringify(value,null,2)+'\n','utf8');

async function run(cmd, argv) {
  await new Promise((resolve,reject)=>{
    const child=spawn(cmd,argv,{stdio:'inherit',windowsHide:true,cwd:studio});
    child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(new Error(`${cmd}: ${code}`)));
  });
}

const buildStart=clock();
await build({root:here,configFile:false,base:'/',build:{outDir:dist,emptyOutDir:true,target:'chrome114',minify:true},logLevel:'warn'});
const bundleMs=elapsed(buildStart);
const cacheData=path.join(cache,'data');
const mime={'.js':'text/javascript','.css':'text/css','.json':'application/json','.html':'text/html'};
const server=createServer((req,res)=>{
  const parsed=new URL(req.url,'http://127.0.0.1').pathname;
  const root=parsed.startsWith('/data/')?cacheData:dist;
  const relative=parsed.startsWith('/data/')?parsed.slice(6):parsed==='/'?'index.html':parsed.slice(1);
  const file=path.resolve(root,relative);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  const stream=createReadStream(file);
  stream.once('open',()=>{res.setHeader('Content-Type',mime[path.extname(file)]??'application/octet-stream');stream.pipe(res);});
  stream.once('error',()=>{res.writeHead(404).end();});
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}/`;
console.log('Bundled local engine',bundleMs,'ms');

let browser;
async function pageFor(params){
  const page=await browser.newPage({viewport:{width:540,height:960},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const start=clock();
  await page.goto(url+params,{waitUntil:'load'});
  await page.waitForFunction(()=>window.ready===true,{timeout:20_000});
  if(errors.length) throw new Error(errors.join('\n'));
  return {page,loadMs:elapsed(start),errors};
}

async function getStill(page,frame,destination,quality=93){
  const meta=await page.evaluate(f=>window.render(f),frame);
  await page.screenshot({path:destination,type:'jpeg',quality});
  return meta;
}

async function fingerprint(route){
  const hash=createHash('sha256');
  for(const x of (await fs.readdir(path.join(dist,'assets'))).sort()) hash.update(await fs.readFile(path.join(dist,'assets',x)));
  const needed=route==='reel'?Object.keys(inputs):[route];
  for(const id of needed) hash.update(await fs.readFile(path.join(cacheData,id+'.json')));
  return hash.digest('hex');
}

async function render(route,calibrate=false){
  if(!names[route]) throw new Error(`Unknown route ${route}`);
  const overall=clock(), digest=await fingerprint(route);
  const dir=calibrate?path.join(cache,'calibration','c-frames'):path.join(cache,'frames',route,digest.slice(0,20));
  await fs.mkdir(dir,{recursive:true});
  const workers=4;
  const pages=await Promise.all(Array.from({length:workers},()=>pageFor(`?view=${route}`)));
  try{
    const pageFrames=await pages[0].page.evaluate(()=>window.totalFrames);
    const total=calibrate ? 180 : pageFrames;
    if(!Number.isInteger(pageFrames)||pageFrames<1||(route!=='reel'&&pageFrames!==inputs[route].frameCount))throw new Error('Invalid total frames');
    const at=clock(), camera=new Array(total), progress={captured:0,cached:0};
    await Promise.all(pages.map(async ({page,errors},i)=>{
      for(let f=i;f<total;f+=workers){
        const token=String(f).padStart(5,'0'), jpg=path.join(dir,`${token}.jpg`), meta=path.join(dir,`${token}.json`);
        if(!calibrate&&await flag(jpg)&&await flag(meta)){
          camera[f]=JSON.parse(await fs.readFile(meta,'utf8'));progress.cached++;continue;
        }
        const image=path.join(dir,`${token}.pending.jpg`);
        camera[f]=await getStill(page,calibrate?445+f:f,image,calibrate?95:93);
        if(errors.length) throw new Error(`Frame ${f}: ${errors.join('\n')}`);
        await fs.rename(image,jpg);await json(meta,camera[f]);progress.captured++;
        if(progress.captured%300===0)console.log(route,progress.captured,'/',total,'captured');
      }
    }));
    const frameCaptureMs=elapsed(at);
    const destination=calibrate?path.join(cache,'calibration','C.mp4'):path.join(out,names[route]+'.mp4');
    const audio=calibrate ? undefined : inputs[route]?.audioPath;
    const encode=clock();
    await run('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-framerate','30','-start_number','0',
      '-i',path.join(dir,'%05d.jpg'),...(audio?['-i',audio]:[]),'-map','0:v:0',...(audio?['-map','1:a:0','-c:a','copy']:[]),
      '-c:v','libx264','-preset',calibrate?'medium':'fast','-crf',calibrate?'14':route==='rings'?'22':'21','-pix_fmt','yuv420p','-movflags','+faststart',destination]);
    const encodingMs=elapsed(encode);
    if(!calibrate)await json(path.join(out,`${route}-camera-trajectories.json`),{route,total,fps:30,frames:camera});
    const report={route,backend:'Chromium native frame capture, FFmpeg file encoder',width:540,height:960,fps:30,total,
      bundleMs,assetLoadingMedianMs:pages.map(p=>p.loadMs).sort((a,b)=>a-b)[1],assetLoadingMaxMs:Math.max(...pages.map(p=>p.loadMs)),
      frameCaptureMs,encodingMs,workers,overallWallMs:elapsed(overall),renderSignature:digest,...progress,bytes:(await fs.stat(destination)).size};
    await json(calibrate?path.join(cache,'calibration','C-timing.json'):path.join(out,`${route}-render-metrics.json`),report);console.log(report);
  }finally{
    await Promise.all(pages.map(p=>p.page.close()));
  }
}

try {
  browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-background-timer-throttling','--disable-dev-shm-usage']});
  if(select==='stills'){
    const route=args[0]??'rings', dir=path.join(cache,'stills',route);await fs.mkdir(dir,{recursive:true});
    const {page,errors}=await pageFor(`?view=${route}`);
    const frames=args.slice(1).map(Number);
    for(const f of frames) await getStill(page,f,path.join(dir,`${f}.jpg`));
    await page.evaluate(f=>window.render(f),frames[0]);
    const before=await page.locator('#frame').innerHTML();
    await page.evaluate(f=>window.render(f),frames.at(-1));
    await page.evaluate(f=>window.render(f),frames[0]);
    if(before!==await page.locator('#frame').innerHTML())throw new Error('Out-of-order frame changes deterministic HTML');
    if(errors.length)throw new Error(errors.join('\n'));
    console.log(route,'stills checked',frames.join(','));
  } else if(select==='gallery') {
    const dir=path.join(out,'gallery');await fs.mkdir(dir,{recursive:true});
    await Promise.all(Object.values(assets).flat().map(e=>e.id).reduce((lanes,id,i)=>{
      lanes[i%4].push(id);return lanes;
    },[[],[],[],[]]).map(async (ids)=>{
      for(const id of ids){
        const {page}=await pageFor(`?view=gallery&asset=${id}`);
        await getStill(page,55,path.join(dir,id+'.jpg'));await page.close();
      }
    }));
  }else if(select==='calibration'){
    await render('rings',true);
  }else if(select==='full'){
    for(const route of args) await render(route);
  }else throw new Error('Use stills, gallery, or full');
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
