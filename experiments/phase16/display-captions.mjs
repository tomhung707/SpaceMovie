import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {compilePages,linesFor} from './captions.mjs';
import {compileNativePhrases,readingSummary,NATIVE_READING} from './native-subtitles.mjs';

const quantities=[['bốn trăm sáu mươi bảy độ C','467°C'],['chín mươi ba lần','93 lần'],['một cây số','1 km'],
  ['năm mươi cây số','50 km'],['năm mươi ba phút','53 phút'],['ba mươi tám phút','38 phút'],['một phẩy ba giây','1,3 giây'],
  ['tám phút','8 phút'],['bốn năm ánh sáng','4 năm ánh sáng'],['bốn năm trước','4 năm trước'],['các bon đi ô xít','CO₂']];
export function normalizeDisplay(value){
  for(const [before,after] of quantities)value=value.replace(new RegExp(`(?<![\\p{L}\\p{N}])${before}(?![\\p{L}\\p{N}])`,'giu'),after);
  return value;
}
const count=s=>[...s].length;
const summarize=(shots,fps)=>{
  const pages=shots.flatMap(s=>s.captionPages.map(p=>({shot:s.id,text:p.text,lines:p.lines,start:s.globalStartFrame+p.startFrame,
    duration:(p.endFrame-p.startFrame)/fps,cps:count(p.text)*fps/(p.endFrame-p.startFrame)})));
  const details=p=>({shot:p.shot,frame:p.start,text:p.text,cps:Number(p.cps.toFixed(1))});
  const fastReading=pages.filter(p=>p.cps>23).map(details);
  const shortDwell=pages.filter(p=>p.duration<.65).map(details);
  const overWidth=pages.filter(p=>p.lines.some(l=>count(l)>31)).map(details);
  const sorted=pages.map(p=>p.cps).sort((a,b)=>a-b);
  return {pages:pages.length,fastReading,shortDwell,overWidth,p90Cps:Number((sorted[Math.max(0,Math.ceil(sorted.length*.9)-1)]??0).toFixed(1)),
    status:fastReading.length||shortDwell.length||overWidth.length?'PASS_WITH_WARNINGS':'PASS'};
};
const stamp=(frame,fps)=>new Date(Math.round(frame*1000/fps)).toISOString().slice(11,23).replace('.',',');
function srt(timeline){
  return timeline.shots.flatMap(s=>s.captionPages.map(p=>[stamp(s.globalStartFrame+p.startFrame,timeline.fps)+' --> '+stamp(s.globalStartFrame+p.endFrame,timeline.fps),...p.lines]))
    .map((page,i)=>[i+1,...page].join('\n')).join('\n\n')+'\n';
}
export function compileDisplay(timeline,spec,edits={}){
  const {prepared:access,srt:accessibilitySrt,metrics:accessibility}=compilePages(timeline,spec);
  assert.notEqual(accessibility.status,'FAIL','Accessibility alignment QA failed');
  const changes=[];
  const native=spec.visualBackend==='lemo-native';
  const shots=access.shots.map((s,index)=>{
    const planned=spec.scenes[index].displayPhrases;
    if(native&&planned){
      assert.ok(!edits[s.id],s.id+' has both a Native phrase plan and legacy display edits.');
      const captionPages=compileNativePhrases(s,planned,access.fps);
      for(const page of captionPages)if(page.text!==page.verbatim)changes.push({shot:s.id,before:page.verbatim,after:page.text,
        startFrame:s.globalStartFrame+page.startFrame,endFrame:s.globalStartFrame+page.endFrame});
      return {...s,captionPages};
    }
    const pages=[];
    for(let i=0;i<s.captionPages.length;i++){
      const head=s.captionPages[i],edit=edits[s.id]?.[i];
      const tail=edit?.joinNext?s.captionPages[i+1]:head;
      assert.ok(tail,`Missing page after ${s.id}:${i}`);
      if(tail!==head)assert.ok(!edits[s.id]?.[i+1]&&head.endFrame<=tail.startFrame&&tail.startFrame-head.endFrame<=2,
        `Display merge must share a natural, contiguous alignment span ${s.id}:${i}`);
      const source=head.text+(tail!==head?' '+tail.text:'');
      if(edit)assert.equal(source,edit.before,`Editorial caption stale ${s.id}:${i}`);
      if(!edit&&source==='Ví dụ,'&&(head.endFrame-head.startFrame)/access.fps<.65){
        changes.push({shot:s.id,page:i,before:source,after:'',startFrame:s.globalStartFrame+head.startFrame,
          endFrame:s.globalStartFrame+head.endFrame,reason:'Short discourse marker omitted from display only'});
        continue;
      }
      const newText=normalizeDisplay(edit?.after??source);
      if(newText===source&&tail===head){pages.push(head);continue;}
      assert.ok(newText.length>0,'An edit cannot remove a full spoken phrase');
      const lines=linesFor(newText,31);
      const revised={...head,text:newText,lines,endFrame:tail.endFrame,observedEndMs:tail.observedEndMs};
      changes.push({shot:s.id,page:i,before:source,after:newText,startFrame:s.globalStartFrame+head.startFrame,
        endFrame:s.globalStartFrame+tail.endFrame,joined:tail!==head});
      if(tail!==head)i++;
      pages.push(revised);
    }
    return {...s,captionPages:pages};
  });
  for(const [id,rows] of Object.entries(edits)){
    const shot=access.shots.find(s=>s.id===id);
    assert.ok(shot&&Object.keys(rows).every(i=>shot.captionPages[i]),`Unknown caption edit ${id}`);
  }
  const prepared={...access,shots};
  const final=native?readingSummary(shots,access.fps):summarize(shots,access.fps);
  const baseline=summarize(access.shots,access.fps);
  const report={...final,baseline,changes,accessibility,thresholdCps:23,minDwellSeconds:.65,
    ...(native?{targetCps:[NATIVE_READING.targetMinCps,NATIVE_READING.targetMaxCps],
      nativePhrasePlanShots:spec.scenes.filter(scene=>scene.displayPhrases).map(scene=>scene.id),
      nativeFallbackShots:spec.scenes.filter(scene=>!scene.displayPhrases).map(scene=>scene.id)}:{}),
    measurement:'NFC Unicode code points including spaces and punctuation / actual displayed frames × 30 fps. Phase 16B threshold unchanged.',
    timing:'Forced alignment outer phrase frames. Editorial display changes preserve these frames. No inferred word timings.'};
  return {prepared,report,accessibilitySrt,displaySrt:srt(prepared)};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [timeline,spec,out,edits]=process.argv.slice(2);
  const read=async p=>JSON.parse((await fs.readFile(p,'utf8')).replace(/^\uFEFF/,''));
  const r=compileDisplay(await read(timeline),await read(spec),edits?await read(edits):{});
  await fs.mkdir(out,{recursive:true});
  const json=x=>JSON.stringify(x,null,2)+'\n';
  await Promise.all(Object.entries({'aligned-timeline.json':json(r.prepared),'subtitles.srt':r.accessibilitySrt,
    'display-captions.srt':r.displaySrt,'subtitle-qa.json':json(r.report)}).map(([name,text])=>fs.writeFile(path.join(out,name),text)));
}
