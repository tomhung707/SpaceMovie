import React from 'react';
import {extensions} from '../phase14d/extensions.mjs';
import {install as installPhase15} from '../phase15/entry.mjs';
import {checkHost,environment,positionHost,stageIntent} from './direction.mjs';
import {teachingLayer} from './teaching-layer.tsx';

installPhase15();
const legacyPrepare=extensions.prepare;
Object.assign(extensions,{
  environment,positionHost,teachingLayer,
  prepare(data:any){
    const revised={...data,spec:{...data.spec,scenes:data.spec.scenes.map((s:any)=>{
      checkHost(s);return stageIntent(s);
    })}};
    return legacyPrepare(revised);
  },
  activeCaption(shot:any,frame:number){
    return shot.captionPages?.find((p:any)=>p.startFrame<=frame&&frame<p.endFrame);
  },
  caption(page:any,shot:any,style:any){
    if(!page)return null;
    const fontSize=page.lines.some((l:string)=>[...l].length>31)?44:49;
    const alignment:React.CSSProperties=shot.captionAnchor==='upper'?{top:510}:{bottom:295};
    return <div style={{position:'absolute',left:72,right:156,...alignment,textAlign:'center',pointerEvents:'none'}}>
      <span data-phase16-caption="true" style={{display:'inline-block',maxWidth:'100%',background:'rgba(6,12,22,.82)',borderRadius:7,
        color:style?.color??'#fff6e8',fontFamily:style?.fontFamily??'Segoe UI,Arial,sans-serif',fontSize,fontWeight:650,
        padding:'8px 20px',lineHeight:1.15,boxShadow:'0 4px 18px rgba(3,6,12,.28)',textShadow:'0 2px 4px #060a12'}}>
        {page.lines.map((line:string,i:number)=><span key={i} data-phase16-line={i} style={{display:'block',whiteSpace:'nowrap'}}>{line}</span>)}
      </span>
    </div>;
  },
  trace(active:any){
    const rect=(el:Element)=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};};
    const caption=document.querySelector('[data-phase16-caption]');
    const glyphs=caption?[...caption.querySelectorAll('[data-phase16-line]')].map(rect):[];
    const host=document.querySelector('[data-frame-host]');
    const crown=host?.querySelector('[data-tomhung-crown]');
    const body=host?.querySelector('[data-tomhung-body]');
    const teaching=document.querySelector('[data-teaching-state]');
    const teachingLabels=[...(teaching?.querySelectorAll('[data-teaching-label]')??[])].map(el=>({text:el.textContent,...rect(el)}));
    const ball=teaching?.querySelector('[data-tunnel-ball]');
    return {caption:active&&caption?{text:active.text,lines:[...caption.querySelectorAll('[data-phase16-line]')].map(x=>x.textContent),
      box:rect(caption),glyphs}:null,hostBounds:body&&crown?{body:rect(body),crown:rect(crown)}:null,
      ...(teaching?{teaching:{state:teaching.getAttribute('data-teaching-state'),labels:teachingLabels,ballX:ball?.getAttribute('cx')}}:{})};
  }
});
await import('../phase14d/page.tsx');

