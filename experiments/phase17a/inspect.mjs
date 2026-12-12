/** Audit the render contract with Lemo's own browser and page server. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [lemo,scene]=process.argv.slice(2);
const {openDemo,closeServer}=await import(pathToFileURL(path.join(lemo,'core/render/page.mjs')).href);
const timing=JSON.parse(await fs.readFile(path.join(scene,'timing.json'),'utf8'));
const {browser,page}=await openDemo(scene,{w:540,h:960,gl:false});
try{
  const result=await page.evaluate(async ({fps,totalFrames,shots})=>{
    const root=document.querySelector('#picture');
    const bounds=node=>{
      const r=node.getBoundingClientRect();
      return {x:r.x,y:r.y,w:r.width,h:r.height};
    };
    const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))
      *Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
    const traces=[], issues=[], hostActions={}, labelsByShot={}, shotHashes={};
    for(const shot of shots){
      const acts=new Set(), seenLabels=new Set(), frames=[];
      for(let f=shot.globalStartFrame;f<shot.globalEndFrame;f++){
        window.render(f/fps);
        const markup=root.innerHTML;
        if (/(?:transform|d|x|y|width|height)="[^"]*\b(?:NaN|Infinity|undefined)\b/.test(markup))
          issues.push({frame:f,reason:'nonfinite-geometry'});
        frames.push(markup);
        const cap=root.querySelector('[data-caption]');
        const hosts=[...root.querySelectorAll('[data-tomhung]')];
        hosts.forEach(h=>acts.add(h.dataset.tomhung));
        const labelNodes=[...root.querySelectorAll('[data-science], [data-hook]')];
        const science=[...root.querySelectorAll('[data-science]')];
        science.forEach(n=>seenLabels.add(n.textContent));
        const labels=labelNodes.map(node=>({text:node.textContent,bounds:bounds(node)}));
        for (const l of labels){
          const b=l.bounds;
          if(b.w===0||b.h===0||b.x<14||b.x+b.w>526||b.y<18||b.y+b.h>897)
            issues.push({frame:f,reason:'label-safe-area',text:l.text});
        }
        if(science.some((a,i)=>science.slice(i+1).some(b=>overlap(bounds(a),bounds(b))>80)))
          issues.push({frame:f,reason:'science-label-overlap'});
        const wanted=shot.captionPages.find(p=>p.startFrame<=f-shot.globalStartFrame&&f-shot.globalStartFrame<p.endFrame);
        const lines=cap?JSON.parse(cap.dataset.caption):null;
        if(JSON.stringify(lines)!==JSON.stringify(wanted?.lines??null))issues.push({frame:f,reason:'caption-mismatch'});
        if(cap){
          const capBox=bounds(cap);
          if(hosts.some(host=>overlap(capBox,bounds(host))>100))
            issues.push({frame:f,reason:'caption-character-overlap'});
          if([...cap.querySelectorAll('text')].some(node=>{
            const b=bounds(node);return b.x<capBox.x+6||b.x+b.w>capBox.x+capBox.w-6;
          })) issues.push({frame:f,reason:'caption-glyph-overflow'});
        }
        traces.push({caption:cap?{lines,box:bounds(cap)}:null,labels:labels.map(({text,bounds:b})=>
          ({text,x:b.x+b.w/2,y:b.y+b.h-9,width:b.w,height:b.h})),
          hostBounds:hosts.length?Object.fromEntries(hosts.map((n,i)=>[i,bounds(n)])):null,
          hookCues:root.querySelector('[data-hook]')?1:0});
      }
      hostActions[shot.id]=[...acts];
      labelsByShot[shot.id]=[...seenLabels];
      const bytes=new TextEncoder().encode(frames.join('\u0000'));
      shotHashes[shot.id]=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
        n=>n.toString(16).padStart(2,'0')).join('');
    }
    window.render(0);
    const first=root.innerHTML;
    window.render((totalFrames-1)/fps);
    window.render(0);
    return {traces, issues,hostActions,labelsByShot,shotHashes,deterministicSeek:first===root.innerHTML,equalDuration:Math.round(window.DUR*fps)===totalFrames,
            events:window.EV,assets:window.TOMHUNG_ASSETS};
  },timing);
  assert.equal(result.traces.length,timing.totalFrames);
  assert.ok(result.equalDuration&&result.deterministicSeek);
  const issueCounts={};
  for(const issue of result.issues)issueCounts[issue.reason]=(issueCounts[issue.reason]??0)+1;
  assert.equal(result.issues.length,0,JSON.stringify({issueCounts,samples:result.issues.slice(0,8)}));
  const traces=path.join(scene,'traces');
  await fs.mkdir(traces,{recursive:true});
  for(let i=0;i<result.traces.length;i++){
    await fs.writeFile(path.join(traces,String(i).padStart(5,'0')+'.json'),JSON.stringify(result.traces[i]));
  }
  delete result.traces;
  await fs.writeFile(path.join(scene,'inspection.json'),JSON.stringify({...result,checkedFrames:timing.totalFrames},null,2));
}finally{
  await browser.close();closeServer();
}
