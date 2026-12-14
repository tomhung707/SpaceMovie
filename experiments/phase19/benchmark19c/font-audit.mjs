import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const [lemo,scene,file]=process.argv.slice(2);
const timing=JSON.parse(await fs.readFile(path.join(scene,'timing.json'),'utf8'));
const {openDemo,closeServer}=await import(pathToFileURL(path.join(lemo,'core/render/page.mjs')).href);
const {browser,page}=await openDemo(scene,{w:540,h:960,gl:false});
try{
  const result=await page.evaluate(({shots,fps})=>{
    const seen={hook:new Set(),captions:new Set(),scientificLabels:new Set()};
    let outlines=0;
    let emphasis=false;
    for(const shot of shots){
      const step=Math.max(1,Math.floor((shot.globalEndFrame-shot.globalStartFrame)/22));
      for(let f=shot.globalStartFrame;f<shot.globalEndFrame;f+=step){
        window.render(f/fps);
        for(const [kind,query] of [['hook','text[data-hook]'],['captions','[data-caption] text'],['scientificLabels','text[data-science]']]){
          for(const node of document.querySelectorAll(query)){
            const css=getComputedStyle(node);
            seen[kind].add(css.fontFamily);
            if(Number.parseFloat(css.strokeWidth)>0&&css.paintOrder.startsWith('stroke')&&css.strokeLinejoin==='round')outlines++;
            if(node.querySelector('tspan')) emphasis=true;
          }
        }
      }
    }
    return {...Object.fromEntries(Object.entries(seen).map(([key,value])=>[key,[...value]])),
      loaded:[...document.fonts].filter(font=>font.status==='loaded').map(font=>font.family),
      outlines,emphasis,sampledShots:shots.length};
  },timing);
  const normalize=str=>str.replaceAll('"','');
  assert.deepEqual(result.hook.map(normalize),['TH-b']);
  assert.deepEqual(result.captions.map(normalize),['TH-c']);
  assert.ok(result.scientificLabels.map(normalize).includes('TH-science'));
  assert.ok(result.loaded.includes('TH-b')&&result.loaded.includes('TH-c')&&result.loaded.includes('TH-science'));
  assert.ok(result.outlines>0&&result.emphasis);
  await fs.writeFile(file,JSON.stringify({status:'PASS',...result},null,2)+'\n');
}finally{
  await browser.close();closeServer();
}
