import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const protectedNames = [
  'Hệ Mặt Trời','Mặt Trời','Trái Đất','Mặt Trăng','Sao Hỏa','Sao Kim','Sao Mộc',
  'Sao Thổ','Sao Thủy','Sao Thiên Vương','Sao Hải Vương','Ngân Hà','Hệ Ngân Hà',
  'Râu Ăng-ten','Xuân Vĩnh','siêu tân tinh','chân không','khí quyển','ôxít sắt','âm thanh','sóng vô tuyến',
];
const clean = value => value.normalize('NFC').replace(/\s+/gu,' ').trim();
const words = value => clean(value).toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').filter(Boolean);
const names = protectedNames.map(words);
const frameAt = (ms,fps) => Math.ceil(ms * fps / 1000 - 1e-7);
const charCount = value => [...value].length;
const fullStop = /[.!?…][”’)\]]*$/u;
const pauseMark = /[,;:–—][”’)\]]*$/u;
const blocked = (before, after) => names.some(name=>{
  for(let i=1;i<name.length;i++){
    if(before.slice(-i).join(' ')===name.slice(0,i).join(' ')&&after.slice(0,name.length-i).join(' ')===name.slice(i).join(' '))return true;
  }
  return false;
});
function units(captions) {
  const values=captions.map(c=>({...c,text:clean(c.text)})).filter(c=>c.text);
  const merged=[];
  for(const [i,t] of values.entries()){
    const prior=merged.at(-1);
    const next=values.slice(i,i+3).flatMap(c=>words(c.text));
    if(prior&&blocked(words(prior.text),next)){
      prior.text+=' '+t.text;
      prior.endMs=t.endMs;
    }else merged.push({...t});
  }
  return merged;
}
function linesFor(text,limit) {
  if(charCount(text)<=limit)return [text];
  const parts=text.split(' ');
  const candidates=[];
  for(let i=1;i<parts.length;i++){
    const a=parts.slice(0,i).join(' '), b=parts.slice(i).join(' ');
    if(blocked(words(a),words(b)))continue;
    const lengths=[charCount(a),charCount(b)];
    const overflow=Math.max(0,lengths[0]-limit)+Math.max(0,lengths[1]-limit);
    const balance=Math.abs(lengths[0]-lengths[1]);
    candidates.push({lines:[a,b],score:overflow*100+balance-(pauseMark.test(a)?6:0)});
  }
  return candidates.sort((a,b)=>a.score-b.score)[0]?.lines??[text];
}
export function makePages(captions,{fps=30,frames,cap=31}){
  const tokens=units(captions);
  let previous=-1;
  for(const t of tokens){
    assert.ok(Number.isFinite(t.startMs+t.endMs)&&t.startMs>=-1e-6&&t.endMs>=t.startMs&&t.startMs+1>=previous,
      'Invalid or nonmonotonic aligned caption tokens');
    previous=t.endMs;
  }
  const pages=[];
  for(let i=0;i<tokens.length;i++){
    let {text,startMs,endMs}=tokens[i];
    while(i+1<tokens.length){
      const next=tokens[i+1], candidate=text+' '+next.text;
      if(fullStop.test(text)&&charCount(text)>=14||endMs-startMs>=2200&&pauseMark.test(text)||
         next.startMs-endMs>340||next.endMs-startMs>3600||
         linesFor(candidate,cap).some(l=>charCount(l)>cap))break;
      i++;text=candidate;endMs=next.endMs;
    }
    const startFrame=Math.max(0,frameAt(startMs,fps)),endFrame=Math.min(frames,frameAt(endMs,fps));
    assert.ok(endFrame>startFrame,'Aligned caption cannot occupy a rendered frame');
    pages.push({text,lines:linesFor(text,cap),startFrame,endFrame,observedStartMs:startMs,observedEndMs:endMs,source:'aligned-phrase'});
  }
  return pages;
}
const toMs=(frame,fps)=>Math.round(frame*1000/fps);
function stamp(ms) {
  const div=[3600000,60000,1000];
  const str=div.map(unit=>{const n=Math.floor(ms/unit);ms%=unit;return String(n).padStart(2,'0');});
  return str.join(':')+','+String(ms).padStart(3,'0');
}
export function compilePages(timeline,spec){
  const {fps}=timeline;
  assert.equal(fps,30);
  assert.equal(timeline.shots.length,spec.scenes.length);
  const prepared={...timeline,shots:timeline.shots.map((shot,i)=>{
    const scene=spec.scenes[i];
    assert.equal(shot.id,scene.id);
    const captionAnchor=scene.captionAnchor??'bottom';
    assert.ok(['bottom','upper'].includes(captionAnchor));
    const captionPages=makePages(shot.captions??[],{fps,frames:shot.globalEndFrame-shot.globalStartFrame,cap:31});
    return {...shot,captionAnchor,captionPages};
  })};
  const metrics={pages:0,overlap:[],duplicates:[],overWidth:[],shortDwell:[],wordsCutAcrossPages:[],missingCaptionShots:[],
    source:'Locked Vietnamese VO alignment, same source for burn-in and SRT; no inferred word timestamps'};
  const master=[];
  for(const shot of prepared.shots){
    if(!shot.captionPages.length)metrics.missingCaptionShots.push(shot.id);
    for(const page of shot.captionPages){
      const start=shot.globalStartFrame+page.startFrame,end=shot.globalStartFrame+page.endFrame,prior=master.at(-1);
      master.push({...page,shot:shot.id,start,end});
      const key=shot.id+':'+page.startFrame;
      if(prior&&start<prior.end)metrics.overlap.push(key);
      if(prior&&page.text===prior.text)metrics.duplicates.push(key);
      if(page.lines.some(l=>charCount(l)>31))metrics.overWidth.push(key);
      if(end-start<10)metrics.shortDwell.push(key);
      if(prior&&blocked(words(prior.text),words(page.text)))metrics.wordsCutAcrossPages.push(key);
      metrics.pages++;
    }
  }
  const srt=master.map((p,i)=>[i+1,stamp(toMs(p.start,fps))+' --> '+stamp(toMs(p.end,fps)),...p.lines].join('\n')).join('\n\n')+'\n';
  const failure=metrics.overlap.length||metrics.duplicates.length||metrics.wordsCutAcrossPages.length||metrics.missingCaptionShots.length;
  return {prepared,srt,metrics:{...metrics,status:failure?'FAIL':metrics.overWidth.length||metrics.shortDwell.length?'PASS_WITH_WARNINGS':'PASS'}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [timeline,spec,out]=process.argv.slice(2);
  const read=async p=>JSON.parse((await fs.readFile(p,'utf8')).replace(/^\uFEFF/,''));
  const result=compilePages(await read(timeline),await read(spec));
  await fs.mkdir(out,{recursive:true});
  await fs.writeFile(path.join(out,'aligned-timeline.json'),JSON.stringify(result.prepared,null,2)+'\n');
  await fs.writeFile(path.join(out,'subtitles.srt'),result.srt);
  await fs.writeFile(path.join(out,'subtitle-qa.json'),JSON.stringify(result.metrics,null,2)+'\n');
  console.log(JSON.stringify(result.metrics));
  if(result.metrics.status==='FAIL')process.exitCode=1;
}

