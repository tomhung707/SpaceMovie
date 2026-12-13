/** Minimal authoring bridge. Lemo owns browser setup, frame capture and encoding. */
import {scenes, assets, events} from './film.mjs';
import {group,rect,label,esc} from './lib/art.mjs';

const response=await fetch('./timing.json');
if(!response.ok)throw new Error('Missing Studio timeline');
const timing=await response.json();
const {fps,totalFrames,shots}=timing;
const only = new URLSearchParams(location.search).get('shot');
const selected = only ? shots.find(s=>s.id===only) : undefined;
if(only&&!selected)throw new Error('Unknown render shot '+only);
const offset = selected?.globalStartFrame ?? 0;
const activeFrames = selected ? selected.globalEndFrame-offset : totalFrames;
const root=document.querySelector('#picture');
const indices=Object.fromEntries(shots.map(s=>[s.id.replace(/^s\d+_/,''),s]));
const nameOf=s=>s.id.replace(/^s\d+_/,'');
for (const shot of shots) if(typeof scenes[nameOf(shot)]!=='function')throw new Error('Missing scene '+shot.id);
const eventRows=events.map(({shot,at,kind,reason})=>{
  const span=indices[shot];
  if(!span||!Number.isFinite(at)||at<0||at>1)throw new Error('Invalid shot event '+shot);
  return {frame:span.globalStartFrame+Math.round(at*(span.globalEndFrame-span.globalStartFrame-1)),kind,reason};
}).sort((a,b)=>a.frame-b.frame);

const metrics=document.createElement('canvas').getContext('2d');
const widths=new Map();
function caption(page,y){
  const lines=page.lines, height=lines.length*34+22;
  const measured=lines.map(line=>{
    if(!widths.has(line)){
      metrics.font='700 28px "Segoe UI", Arial, sans-serif';
      widths.set(line,metrics.measureText(line).width);
    }
    return widths.get(line);
  });
  const widest=Math.max(...measured);
  const size=Math.max(24,Math.min(28,Math.floor(432*28/Math.max(1,widest))));
  const width=Math.min(472,Math.max(102,Math.ceil(widest*size/28+40)));
  return group(rect(270-width/2,y-height/2,width,height,'#0D1530',16,'opacity=".96"')+
    lines.map((line,i)=>label(line,270,y+(i-(lines.length-1)/2)*34+8,{size,color:'#FCFAEE',science:false})).join(''),
    'data-caption="'+esc(JSON.stringify(lines))+'"');
}

window.DUR=activeFrames/fps;
window.EV=eventRows.map(e=>({...e,t:e.frame/fps}));
window.TOMHUNG_ASSETS=assets;
window.render=t=>{
  const frame=offset+Math.max(0,Math.min(activeFrames-1,Math.round(t*fps)));
  const shot=selected ?? shots.find(s=>s.globalStartFrame<=frame&&frame<s.globalEndFrame);
  const local=frame-shot.globalStartFrame, span=shot.globalEndFrame-shot.globalStartFrame;
  const page=shot.captionPages.find(p=>p.startFrame<=local&&local<p.endFrame);
  root.innerHTML=scenes[nameOf(shot)](local/Math.max(1,span-1),local/fps,span/fps)
    +(page?caption(page,shot.captionAnchor==='upper'?225:760):'');
};
window.render(0);
window.READY=true;
