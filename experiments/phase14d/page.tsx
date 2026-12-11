import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { CaptionLayer } from '../../src/composition/CaptionLayer.tsx';
import { TomHungCosmic } from '../../src/visual/motion-engine/tomhung-cosmic.tsx';
import { evaluateTomHungPose } from '../../src/visual/motion-engine/tomhung-rig.ts';
import { KineticText } from '../../src/visual/motion-engine/typography.tsx';
import { DEFAULT_PRODUCTION_VISIBILITY_POLICY } from '../../contracts/visibility.ts';
import { backdropDefs } from '../phase14b/geometry.mjs';
import { presentation,validateDirection } from './director.mjs';

const fontFamily='Segoe UI,Arial,sans-serif';
const mount=createRoot(document.getElementById('frame')!);
const globals=window as any;
let data:any;
globals.setup=(input:any)=>{validateDirection(input.spec,input.timeline);data=input;};

globals.render=(frame:number)=>{
  const index=data.timeline.shots.findIndex((s:any)=>frame>=s.globalStartFrame&&frame<s.globalEndFrame);
  if(index<0)throw new RangeError(`Frame ${frame} outside timeline`);
  const shot=data.timeline.shots[index],local=frame-shot.globalStartFrame;
  const {art,host,labels,camera,anchors}=presentation(data,index,frame);
  const hooks=(shot.motionScene?.textCues??[]).filter((c:any)=>c.id.startsWith('hook-title-')&&local<c.endFrame);
  const stage={viewport:{width:1080,height:1920},objectsMap:new Map()} as Parameters<typeof KineticText>[0]['scene'];
  const motion=host?.move==='thinking'?'look-at':host?.move==='explain'?'talk-gesture':host?.move;
  const emotion=host?.move==='thinking'?'thinking':host?.move==='surprise'?'surprised':host?.move==='look-at'?'curious':host?.move==='brand-signature'?'proud':'explaining';
  const pose=host&&evaluateTomHungPose({frame:local,ambientFrame:frame,fps:30,seed:301,
    states:[{frame:0,motion,emotion,facing:host.x<270?'three-quarter-right':'three-quarter-left',safeMarginPx:96}],
    fallbackTarget:{x:(host.target.x-host.x)/host.scale,y:(host.target.y-host.y)/host.scale}});
  flushSync(()=>mount.render(<>
    <svg width="540" height="960" viewBox="0 0 540 960" fontFamily={fontFamily}>
      <g dangerouslySetInnerHTML={{__html:backdropDefs}}/>
      <defs>
        <linearGradient id="head" x2="0" y2="1"><stop stopColor="#060b17" stopOpacity=".85"/><stop offset="1" stopColor="#060b17" stopOpacity="0"/></linearGradient>
        <linearGradient id="foot" x2="0" y2="1"><stop stopColor="#060b17" stopOpacity="0"/><stop offset=".43" stopColor="#060b17" stopOpacity=".80"/><stop offset="1" stopColor="#060b17"/></linearGradient>
        <clipPath id="world-stage"><rect width="540" height="862"/></clipPath>
      </defs>
      <g clipPath="url(#world-stage)" dangerouslySetInnerHTML={{__html:art}}/>
      {hooks.length>0&&<rect width="540" height="303" fill="url(#head)"/>}
      {data.timeline.captionMode!=='off'&&<rect y="704" width="540" height="256" fill="url(#foot)"/>}
      {host&&pose&&<g transform={`translate(${host.x} ${host.y}) scale(${host.scale})`} opacity={host.opacity}>
        <TomHungCosmic id="phase14d-host" pose={pose} seed={87} seconds={frame/30}/>
      </g>}
    </svg>
    <div className="overlay">
      {hooks.length>0&&<svg width="1080" height="1920" style={{position:'absolute'}}>
        {hooks.map((cue:any)=><KineticText key={cue.id} id={`cine-${cue.id}`} cue={cue} frame={local} fps={30} scene={stage}
          color="#FFF6E8" accent="#FFD42A" fontFamily={fontFamily} outline={{color:'#071322',width:4}}
          visibilityPolicy={DEFAULT_PRODUCTION_VISIBILITY_POLICY}/>)}
      </svg>}
      {data.timeline.captionMode!=='off'&&<CaptionLayer captions={shot.captions??[]} localFrame={local} fps={30} style={data.timeline.captionStyle}
        mode={shot.captionMode??data.timeline.captionMode??'off'} width={1080} height={1920}/>}
    </div>
  </>));
  return {frame,scene:shot.id,layout:data.spec.scenes[index].layout,camera,labels,anchors,
    host:host&&{x:host.x,y:host.y,scale:host.scale},hookCues:hooks.map((c:any)=>c.id)};
};
await document.fonts.ready;
globals.ready=true;
