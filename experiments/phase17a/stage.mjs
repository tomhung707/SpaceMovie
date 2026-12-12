/** Minimal authoring bridge. Lemo owns browser setup, frame capture and encoding. */
import {scenes, assets, events} from './film.mjs';
import {group,rect,label,esc} from './lib/art.mjs';

const response=await fetch('./timing.json');
if(!response.ok)throw new Error('Missing Studio timeline');
const timing=await response.json();
const {fps,totalFrames,shots}=timing;
const root=document.querySelector('#picture');
const indices=Object.fromEntries(shots.map(s=>[s.id.replace(/^s\d+_/,''),s]));
const nameOf=s=>s.id.replace(/^s\d+_/,'');
for (const shot of shots) if(typeof scenes[nameOf(shot)]!=='function')throw new Error('Missing scene '+shot.id);
const eventRows=events.map(({shot,at,kind,reason})=>{
  const span=indices[shot];
  if(!span||!Number.isFinite(at)||at<0||at>1)throw new Error('Invalid shot event '+shot);
  return {frame:span.globalStartFrame+Math.round(at*(span.globalEndFrame-span.globalStartFrame-1)),kind,reason};
}).sort((a,b)=>a.frame-b.frame);

function caption(page,y){
  const lines=page.lines, height=lines.length*34+22;
  const width=Math.min(456,Math.max(102,...lines.map(line=>[...line].length*15.6+36)));
  return group(rect(270-width/2,y-height/2,width,height,'#0D1530',16,'opacity=".96"')+
    lines.map((line,i)=>label(line,270,y+(i-(lines.length-1)/2)*34+8,{size:28,color:'#FCFAEE',science:false})).join(''),
    'data-caption="'+esc(JSON.stringify(lines))+'"');
}

window.DUR=totalFrames/fps;
window.EV=eventRows.map(e=>({...e,t:e.frame/fps}));
window.TOMHUNG_ASSETS=assets;
window.render=t=>{
  const frame=Math.max(0,Math.min(totalFrames-1,Math.round(t*fps)));
  const shot=shots.find(s=>s.globalStartFrame<=frame&&frame<s.globalEndFrame);
  const local=frame-shot.globalStartFrame, span=shot.globalEndFrame-shot.globalStartFrame;
  const page=shot.captionPages.find(p=>p.startFrame<=local&&local<p.endFrame);
  root.innerHTML=scenes[nameOf(shot)](local/Math.max(1,span-1),local/fps,span/fps)
    +(page?caption(page,shot.captionAnchor==='upper'?225:760):'');
};
window.render(0);
window.READY=true;
