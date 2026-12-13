import assert from 'node:assert/strict';
import {linesFor,splitsProtectedPhrase} from './captions.mjs';

const clean=text=>text.normalize('NFC').replace(/\s+/gu,' ').trim();
const lexical=text=>clean(text).toLocaleLowerCase('vi').match(/[\p{L}\p{M}\p{N}]+/gu)?.join(' ')??'';
const frameAt=(ms,fps)=>Math.ceil(ms*fps/1000-1e-7);
const count=text=>[...text].length;

export const NATIVE_READING={targetMinCps:14,targetMaxCps:19,thresholdCps:23,minDwellSeconds:.65};

export function compileNativePhrases(shot, phrases, fps) {
  assert.ok(Array.isArray(phrases)&&phrases.length>0, 'Native caption plan is empty');
  const tokens=(shot.captions??[]).filter(t=>lexical(t.text));
  const frames=shot.globalEndFrame-shot.globalStartFrame;
  let i=0;
  let previousEnd=0;
  const pages=phrases.map(({spoken,text},index)=>{
    const wanted=lexical(spoken);
    const first=i;
    let actual='';
    for(;i<tokens.length;i++){
      actual+=(actual?' ':'')+lexical(tokens[i].text);
      if(!wanted.startsWith(actual))break;
      if(actual===wanted){i++;break;}
    }
    assert.ok(wanted && actual===wanted && i>first,
      shot.id+' caption phrase '+(index+1)+' must match whole, consecutive aligned tokens (stale wording or split token).');
    const observedStartMs=tokens[first].startMs,observedEndMs=tokens[i-1].endMs;
    const startFrame=frameAt(observedStartMs,fps),endFrame=frameAt(observedEndMs,fps);
    assert.ok(startFrame>=previousEnd&&endFrame>startFrame&&endFrame<=frames,
      shot.id+' caption must fit its observed, non-overlapping phrase.');
    previousEnd=endFrame;
    const display=clean(text);
    assert.ok(display,shot.id+' requires a display phrase for each spoken span.');
    const lines=linesFor(display,31);
    return {text:display,lines,startFrame,endFrame,observedStartMs,observedEndMs,
            source:'aligned-editorial-phrase',verbatim:clean(spoken)};
  });
  assert.equal(i,tokens.length,shot.id+' caption plan must account for the complete narration.');
  return pages;
}

export function readingSummary(shots,fps){
  const pages=shots.flatMap(shot=>shot.captionPages.map(page=>{
    const frames=page.endFrame-page.startFrame;
    const duration=frames/fps;
    const cps=count(clean(page.text))/duration;
    return {shot:shot.id,frame:shot.globalStartFrame+page.startFrame,text:page.text,lines:page.lines,duration,cps};
  }));
  const format=page=>({shot:page.shot,frame:page.frame,text:page.text,cps:Number(page.cps.toFixed(2)),
    seconds:Number(page.duration.toFixed(3))});
  const fastReading=pages.filter(x=>x.cps>NATIVE_READING.thresholdCps).map(format);
  const shortDwell=pages.filter(x=>x.duration<NATIVE_READING.minDwellSeconds).map(format);
  const overWidth=pages.filter(x=>x.lines.length>2||x.lines.some(l=>count(l)>31)).map(format);
  const isolated=pages.filter(x=>lexical(x.text).split(' ').length===1).map(format);
  const duplicates=pages.filter((page,i)=>i>0&&pages[i-1].text===page.text).map(format);
  const splitPhrases=pages.filter((page,i)=>i>0&&pages[i-1].shot===page.shot&&
    splitsProtectedPhrase(pages[i-1].text,page.text)).map(format);
  const sorted=pages.map(x=>x.cps).sort((a,b)=>a-b);
  return {pages:pages.length,fastReading,shortDwell,overWidth,isolated,duplicates,splitPhrases,
    targetCount:pages.filter(p=>p.cps>=NATIVE_READING.targetMinCps&&p.cps<=NATIVE_READING.targetMaxCps).length,
    p90Cps:Number((sorted[Math.max(0,Math.ceil(sorted.length*.9)-1)]??0).toFixed(2)),
    maxCps:Number((sorted.at(-1)??0).toFixed(2)),
    status:duplicates.length||splitPhrases.length?'FAIL':
      fastReading.length||shortDwell.length||overWidth.length||isolated.length?'PASS_WITH_WARNINGS':'PASS'};
}
