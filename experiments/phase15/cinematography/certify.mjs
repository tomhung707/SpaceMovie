import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {advancedCamera,cameraRecords} from './camera.mjs';
import {compositionRecords,stageComposition,mixTransition,transitionRecords} from './staging.mjs';
import {reels} from './reels.mjs';
import {space,asset} from '../../phase14d/premium.mjs';
import {compose} from '../../phase14c/composer.mjs';
import {backdropDefs} from '../../phase14b/geometry.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../../..');
const ff=await import(pathToFileURL(path.join(root,'.cache/phase14a-lemo-native/lemo-opuscar/node_modules/playwright-core/index.mjs')));
const dest=path.resolve(process.argv[2]??path.join(root,'out/phase15-review/camera-stress'));
await fs.mkdir(dest,{recursive:true});
const browser=await ff.chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:20000});
const sha=x=>createHash('sha256').update(x).digest('hex');
const baseText='<style>*{box-sizing:border-box}body{margin:0;background:#060b18;font:13px Segoe UI,Arial;color:#fff7e7}main{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:10px}article{border:1px solid #334657;overflow:hidden}h3{margin:0;padding:6px 7px;color:#ffe09a;font:600 13px Segoe UI,Arial}section{display:flex}svg{display:block;width:33.333%;height:94px;}</style>';
function stage(s,f,d){
  const render=(rig,p,anc)=>({...advancedCamera(rig,p,anc),cx:270,cy:418});
  return compose({version:'14c.1',scenes:[s]},s,f,d,f,{environment:space,asset,camera:render,annotations:()=>({labels:[],art:''}),transition:true});
}
let plate=0;
function svg(art){
  const prefix='plate-'+(++plate)+'-';
  const body=(backdropDefs+art).replace(/id="([^"]+)"/g,(_,id)=>'id="'+prefix+id+'"').replace(/url\(#([^)]*)\)/g,(_,id)=>'url(#'+prefix+id+')');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="35 182 470 470">'+body+'</svg>';
}
const tiles=async(page,title,frames)=>{
  const html=baseText+'<main>'+frames.map(([id,trio])=>'<article><h3>'+id+'</h3><section>'+trio.map(svg).join('')+'</section></article>').join('')+'</main>';
  await page.setContent(html); const fn=title+'.jpg';
  const bytes=await page.locator('main').screenshot({path:path.join(dest,fn),type:'jpeg',quality:87,timeout:30000});
  return {file:fn,bytes:bytes.length,sha256:sha(bytes)};
};
const results={status:'HUMAN_REVIEW_PENDING',scope:'Original deterministic geometry and trajectory tests and their Chrome rasterized review plates. Final video evaluation is separate.',groups:{},files:[]};
try{
  const page=await browser.newPage({viewport:{width:1200,height:840}});
  const groups=reels();
  for(const group of ['focus','spatial','semantic','transition']){
    const data=groups['zoom-'+group],rows=[],episodes=[];
    for(const scene of data.spec.scenes){
      const trio=[],world=[];
      const positions=[0,Math.floor((scene.duration-1)*.52),scene.duration-1];
      for(const frame of positions){
        const picture=stage(scene,frame,scene.duration);
        assert.ok(!/NaN|Infinity|undefined/.test(picture.art),scene.id);
        trio.push(picture.art);world.push({frame,sha256:sha(picture.art),fov:picture.camera.fov,eye:picture.camera.position});
      }
      rows.push([scene.camera.recipe,trio]);episodes.push({recipe:scene.camera.recipe,samples:world});
    }
    results.groups[group]=episodes;results.files.push(await tiles(page,'camera-'+group,rows));
  }
  const sample=groups['zoom-focus'].spec.scenes[0];
  const a=stage(sample,12,sample.duration).art,b=stage(groups['zoom-semantic'].spec.scenes[5],40,64).art;
  const shapes=[];
  for(const {id} of transitionRecords){
    const trio=[.15,.5,.86].map(u=>mixTransition(id,u,{oldArt:a,newArt:b,id,anchor:[270,418]}));
    shapes.push([id,trio]);
  }
  results.files.push(await tiles(page,'transitions',shapes));
  const placements=[];
  for(const {id} of compositionRecords){
    const s=stageComposition({...sample,staging:{recipe:id,members:['hero','secondary','distance']}});
    placements.push([id,[0,32,62].map(f=>stage(s,f,63).art)]);
  }
  results.files.push(await tiles(page,'compositions',placements));
  await fs.writeFile(path.join(dest,'camera-stress.json'),JSON.stringify(results,null,2)+'\n');
  console.log(results.files.map(({file,bytes})=>[file,bytes]));
}finally{await browser.close();}
