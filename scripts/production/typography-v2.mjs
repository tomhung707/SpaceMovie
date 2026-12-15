/** Versioned Stage overlay. The v3.1 stage remains byte-identical for existing tickets. */
import {accentMotion,palette,typography} from './typography-style.mjs';
await import('./v31-stage.mjs');
const oldRender=window.render;
window.renderTypographyBaseline=oldRender;
const root=document.querySelector('#picture');
const timing=await (await fetch('./timing.json')).json();
const selected=new URLSearchParams(location.search).get('shot');
const offset=timing.shots.find(shot=>shot.id===selected)?.globalStartFrame??0;
const ns='http://www.w3.org/2000/svg';

function drawAccents(node,line,marks,frame,lineOffset){
  node.textContent=line;
  node.setAttribute('fill','#FFFFFF');
  typography(node,4.55);
  const located=[];
  for(const mark of marks){
    const start=Math.max(0,mark.start-lineOffset), end=Math.min(line.length,mark.end-lineOffset);
    if(start>=end||frame<mark.startFrame||located.some(row=>start<row.end&&end>row.start)) continue;
    located.push({start,end,mark});
  }
  for(const row of located){
    const {start,end,mark}=row;
    const left=node.getStartPositionOfChar(start);
    const right=node.getEndPositionOfChar(end-1);
    const state=accentMotion(mark.motion,frame-mark.startFrame);
    const overlay=document.createElementNS(ns,'text');
    for(const name of ['font-size','y']) overlay.setAttribute(name,node.getAttribute(name));
    overlay.setAttribute('x',left.x);
    overlay.setAttribute('fill',palette[mark.color]??palette.primary);
    overlay.setAttribute('data-accent',mark.basis);
    overlay.style.fontFamily=node.style.fontFamily;
    overlay.style.fontWeight=node.style.fontWeight;
    overlay.style.filter=node.style.filter;
    typography(overlay,5.3);
    overlay.textContent=line.slice(start,end);
    node.parentNode.append(overlay);
    const cx=(left.x+right.x)/2;
    const baseline=left.y;
    const half=Math.max(1,(right.x-left.x)/2);
    const maxScale=Math.max(1,Math.min(cx-30,510-cx)/half);
    const scale=Math.min(state.scale,maxScale);
    const x=Math.max(30-cx+half*scale,Math.min(510-cx-half*scale,state.x));
    overlay.setAttribute('transform',`translate(${x} ${state.y}) translate(${cx} ${baseline}) scale(${scale}) translate(${-cx} ${-baseline})`);
  }
  if(located.length){
    let length=0;
    node.replaceChildren();
    for(const {start,end} of located.sort((a,b)=>a.start-b.start)){
      node.append(line.slice(length,start));
      const span=document.createElementNS(ns,'tspan');
      span.setAttribute('opacity','0');
      span.textContent=line.slice(start,end);
      node.append(span);
      length=end;
    }
    node.append(line.slice(length));
  }
}

window.render=(t)=>{
  oldRender(t);
  const frame=offset+Math.round(t*timing.fps);
  const shot=timing.shots.find(row=>row.globalStartFrame<=frame&&frame<row.globalEndFrame);
  if(!shot) return;
  const local=frame-shot.globalStartFrame;
  const page=shot.captionPages.find(row=>row.startFrame<=local&&local<row.endFrame);
  const caption=root.querySelector('[data-caption]');
  if(caption&&page){
    const backing=caption.querySelector('rect');
    backing.setAttribute('x','20');
    backing.setAttribute('width','500');
    const lines=JSON.parse(caption.dataset.caption);
    const phrase=lines.join(' ').toLocaleLowerCase('vi');
    const marks=(page.semanticEmphasis??[]).flatMap(mark=>{
      const term=mark.display.toLocaleLowerCase('vi');
      const start=phrase.indexOf(term);
      return start<0?[]:[{...mark,start,end:start+term.length}];
    });
    let shift=0;
    for(const [index,node] of [...caption.querySelectorAll('text')].entries()){
      drawAccents(node,lines[index],marks,local,shift);
      shift+=lines[index].length+1;
    }
  }
  for(const node of root.querySelectorAll('[data-science]')) typography(node,2.75);
  for(const [index,node] of [...root.querySelectorAll('[data-hook]')].entries()){
    typography(node,6.5);
    node.setAttribute('fill',index?palette.primary:'#FFFFFF');
    for(const part of node.querySelectorAll('tspan')) part.setAttribute('fill',index?palette.primary:palette.science);
    const state=accentMotion('impact-punch',local);
    if(index&&state.scale!==1){
      const box=node.getBBox(), x=box.x+box.width/2, y=box.y+box.height/2;
      node.style.transformOrigin=`${x}px ${y}px`;
      node.style.transform=`scale(${Math.min(state.scale,1.08)})`;
    }
  }
};
if(!selected){
  const events=[];
  for(const shot of timing.shots){
    for(const page of shot.captionPages){
      for(const mark of page.semanticEmphasis??[]){
        if(mark.sound) events.push({frame:shot.globalStartFrame+mark.startFrame,
          kind:mark.sound==='data-tone'?'science':mark.sound,
          reason:(mark.sound==='data-tone'?'Voice C tone · ':'Voice C · ')+mark.display});
      }
    }
  }
  window.EV=[...window.EV,...events.filter(event=>!window.EV.some(e=>Math.abs(e.frame-event.frame)<=12))]
    .sort((a,b)=>a.frame-b.frame).map(e=>({...e,t:e.frame/timing.fps}));
}
window.render(0);
