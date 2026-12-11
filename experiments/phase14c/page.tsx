import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { CaptionLayer } from '../../src/composition/CaptionLayer.tsx';
import { TomHungCosmic } from '../../src/visual/motion-engine/tomhung-cosmic.tsx';
import { evaluateTomHungPose } from '../../src/visual/motion-engine/tomhung-rig.ts';
import { KineticText } from '../../src/visual/motion-engine/typography.tsx';
import { DEFAULT_PRODUCTION_VISIBILITY_POLICY } from '../../contracts/visibility.ts';
import { backdropDefs } from '../phase14b/geometry.mjs';
import { Presentation } from '../phase14b/presentation.tsx';
import { compose, validate } from './composer.mjs';
import { specimen } from './specimens.mjs';

const fontFamily='Segoe UI,Arial,sans-serif';
const head=<linearGradient id="head" x2="0" y2="1"><stop stopColor="#060b17" stopOpacity=".75"/><stop offset="1" stopColor="#060b17" stopOpacity="0"/></linearGradient>;
const foot=<linearGradient id="foot" x2="0" y2="1"><stop stopColor="#060b17" stopOpacity="0"/><stop offset=".8" stopColor="#060b17" stopOpacity=".90"/><stop offset="1" stopColor="#060b17"/></linearGradient>;
const mount=createRoot(document.getElementById('frame')!);
const globals=window as any;
let input:any;
globals.setup=(data:any)=>{input=data;if(data.mode==='show')validate(input.spec,input.timeline);};

function Scene({data,shot,scene,local,absolute}:{data:any;shot:any;scene:any;local:number;absolute:number}){
  const duration=shot.globalEndFrame-shot.globalStartFrame;
  const {art,host}=compose(data.spec,scene,local,duration,absolute);
  const hook=(shot.motionScene?.textCues??[]).filter((c:any)=>c.id.startsWith('hook-title-')&&local<c.endFrame);
  const stage={viewport:{width:1080,height:1920},objectsMap:new Map()} as Parameters<typeof KineticText>[0]['scene'];
  const prior=host?.move;
  const rigMotion=prior==='thinking'?'look-at':prior==='explain'?'talk-gesture':prior;
  const emotion=prior==='thinking'?'thinking':prior==='surprise'?'surprised':prior==='look-at'?'curious':prior==='brand-signature'?'proud':'explaining';
  const pose=host&&evaluateTomHungPose({frame:local,ambientFrame:absolute,fps:30,seed:301,
    states:[{frame:0,motion:rigMotion,emotion,facing:host.x<270?'three-quarter-right':'three-quarter-left',safeMarginPx:96}],
    fallbackTarget:{x:(host.target.x-host.x)/host.scale,y:(host.target.y-host.y)/host.scale}});
  return <>
    <svg width="540" height="960" viewBox="0 0 540 960" fontFamily={fontFamily}>
      <g dangerouslySetInnerHTML={{__html:backdropDefs}}/>
      <defs>{head}{foot}<clipPath id="stage"><rect width="540" height="824"/></clipPath></defs>
      <g clipPath="url(#stage)" dangerouslySetInnerHTML={{__html:art}} />
      {hook.length>0&&<rect width="540" height="298" fill="url(#head)"/>}
      <rect y="713" width="540" height="247" fill="url(#foot)"/>
      {host&&pose&&<g transform={`translate(${host.x} ${host.y}) scale(${host.scale})`} opacity={host.opacity}>
        <TomHungCosmic id="phase14c-host" pose={pose} seed={87} seconds={absolute/30}/>
      </g>}
    </svg>
    <div className="overlay">
      {hook.length>0&&<svg width="1080" height="1920" style={{position:'absolute'}}>
        {hook.map((cue:any)=><KineticText key={cue.id} id={`phase14c-${cue.id}`} cue={cue} frame={local} fps={30} scene={stage}
          color="#FFF6E8" accent="#FFD42A" fontFamily={fontFamily} outline={{color:'#071322',width:4}}
          visibilityPolicy={DEFAULT_PRODUCTION_VISIBILITY_POLICY}/>)}
      </svg>}
      <CaptionLayer captions={shot.captions??[]} localFrame={local} fps={30} style={data.timeline.captionStyle}
        mode={shot.captionMode??data.timeline.captionMode??'off'} width={1080} height={1920}/>
    </div>
  </>;
}

globals.render=(frame:number)=>{
  if(input.mode==='asset'){
    flushSync(()=>mount.render(<svg width="540" height="960" fontFamily={fontFamily} dangerouslySetInnerHTML={{__html:specimen(input.asset,frame)}}/>));
    return {};
  }
  if(input.mode==='legacy'){
    flushSync(()=>mount.render(<Presentation content={input} frame={frame}/>));
    return {};
  }
  const i=input.timeline.shots.findIndex((s:any)=>frame>=s.globalStartFrame&&frame<s.globalEndFrame);
  if(i<0)throw new RangeError(`Frame ${frame} outside timeline`);
  const shot=input.timeline.shots[i],scene=input.spec.scenes[i],local=frame-shot.globalStartFrame;
  const {camera,labels,host,objective,visibleAssets}=compose(input.spec,scene,local,shot.globalEndFrame-shot.globalStartFrame,frame);
  flushSync(()=>mount.render(<Scene data={input} scene={scene} shot={shot} local={local} absolute={frame}/>));
  return {frame,scene:scene.id,camera,labels,host,objective,visibleAssets};
};
await document.fonts.ready;
globals.ready=true;
