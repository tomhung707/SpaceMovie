import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const protectedNames = [
  'Hệ Mặt Trời','Mặt Trời','Trái Đất','Mặt Trăng','Sao Hỏa','Sao Kim','Sao Mộc',
  'Sao Thổ','Sao Thủy','Sao Thiên Vương','Sao Hải Vương','Ngân Hà','Hệ Ngân Hà',
  'Râu Ăng-ten','Xuân Vĩnh','siêu tân tinh','chân không','khí quyển','ôxít sắt','âm thanh','sóng vô tuyến',
  'nước lạnh','đám mây','tán xạ Rayleigh','lực hấp dẫn','năm ánh sáng','gia tốc trọng trường','tốc độ ánh sáng',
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
export const splitsProtectedPhrase = (before,after) => blocked(words(before),words(after));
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
export function linesFor(text,limit) {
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
  const choices=Array(tokens.length+1);
  choices[tokens.length]={cost:0};
  for(let i=tokens.length-1;i>=0;i--){
    const startMs=tokens[i].startMs;
    let text='';
    for(let j=i;j<tokens.length;j++){
      const endMs=tokens[j].endMs;
      const gap=j===i?0:tokens[j].startMs-tokens[j-1].endMs;
      const shortClause=j>i&&!fullStop.test(text)&&
        (tokens[j-1].endMs-startMs<650||tokens[j].endMs-tokens[j].startMs<650);
      if(gap>(shortClause?550:380)||endMs-startMs>4000&&j>i)break;
      text+=(j===i?'':' ')+tokens[j].text;
      const lines=linesFor(text,cap);
      const overflow=Math.max(0,...lines.map(l=>charCount(l)-cap));
      if(j>i&&overflow)break;
      const startFrame=Math.max(0,frameAt(startMs,fps)),endFrame=Math.min(frames,frameAt(endMs,fps));
      if(endFrame<=startFrame||!choices[j+1])continue;
      const duration=(endFrame-startFrame)/fps;
      const rate=charCount(text)/duration;
      const last=j===tokens.length-1||tokens[j+1].startMs-endMs>380;
      const breakCost=last||fullStop.test(text)?0:pauseMark.test(text)?2:7;
      const tiny=duration<.65?65+(.65-duration)*100:0;
      const isolated=words(text).length<=1&&tokens.length>1?26:0;
      const cost=choices[j+1].cost+12+tiny+isolated+breakCost+overflow*35+Math.max(0,rate-21)*.75;
      if(!choices[i]||cost<choices[i].cost)choices[i]={cost,next:j+1,page:{text,lines,startFrame,endFrame,
        observedStartMs:startMs,observedEndMs:endMs,source:'aligned-phrase'}};
    }
  }
  const pages=[];
  for(let i=0;i<tokens.length;){
    assert.ok(choices[i],'Aligned caption cannot occupy a rendered frame');
    pages.push(choices[i].page);
    i=choices[i].next;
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
  const metrics={pages:0,overlap:[],duplicates:[],overWidth:[],shortDwell:[],isolated:[],fastReading:[],wordsCutAcrossPages:[],missingCaptionShots:[],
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
      if((end-start)/fps<.65)metrics.shortDwell.push(key);
      if(words(page.text).length===1)metrics.isolated.push(key);
      const cps=charCount(page.text)*fps/(end-start);
      if(cps>23)metrics.fastReading.push({key,cps:Math.round(cps*10)/10});
      if(prior&&blocked(words(prior.text),words(page.text)))metrics.wordsCutAcrossPages.push(key);
      metrics.pages++;
    }
  }
  const srt=master.map((p,i)=>[i+1,stamp(toMs(p.start,fps))+' --> '+stamp(toMs(p.end,fps)),...p.lines].join('\n')).join('\n\n')+'\n';
  const failure=metrics.overlap.length||metrics.duplicates.length||metrics.wordsCutAcrossPages.length||metrics.missingCaptionShots.length;
  return {prepared,srt,metrics:{...metrics,status:failure?'FAIL':metrics.overWidth.length||metrics.shortDwell.length||metrics.fastReading.length||metrics.isolated.length?'PASS_WITH_WARNINGS':'PASS'}};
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

