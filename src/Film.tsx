import React from 'react';
import {AbsoluteFill, useCurrentFrame, Html5Audio, Sequence, staticFile} from 'remotion';
import {z} from 'zod';
import {briefSchema,activeShot,highlightIndex} from './engine/contract.mjs';
import {pose,cameraScale} from './engine/motion.mjs';
import registry from '../assets/registry.json';
type Brief=z.infer<typeof briefSchema>;
const ink=registry.style.ink, accent=registry.style.accent, teal=registry.style.secondary;
const Limb:React.FC<{x:number;y:number;angle:number;knee?:number;length:number;tail:number}>=({x,y,angle,knee=0,length,tail})=><g transform={`translate(${x} ${y}) rotate(${angle})`}><path d={`M0 0 V${length}`}/><g transform={`translate(0 ${length}) rotate(${knee})`}><path d={`M0 0 V${tail}`}/></g></g>;
function Character({motion,expression,frame,durationFrames}:{motion:string;expression:string;frame:number;durationFrames:number}){
 const p=pose(motion,frame,durationFrames);
 return <g transform={`translate(${540+p.x} ${990+p.y})`} stroke={ink} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none">
   <ellipse cx="0" cy={350-p.y} rx="120" ry="18" fill={ink} opacity=".12" stroke="none"/>
   <Limb x={-15} y={128} angle={p.leftLeg} knee={p.leftKnee} length={108} tail={110}/>
   <Limb x={15} y={128} angle={p.rightLeg} knee={p.rightKnee} length={108} tail={110}/>
   <Limb x={-54} y={-30} angle={p.leftArm} knee={-10} length={85} tail={78}/>
   <Limb x={54} y={-30} angle={p.rightArm} knee={12} length={85} tail={78}/>
   <rect x="-62" y="-62" width="124" height="200" rx="48" fill={teal}/>
   <g transform={`rotate(${p.head} 0 -70)`}>
    <circle cx="0" cy="-155" r="98" fill={registry.characters.minh.head}/>
    <path d="M-76 -219 Q-37 -267 16 -250 Q60 -245 77 -215" fill={ink} strokeWidth="5"/>
    {frame%96<5?<path d="M-48 -160h24 M24 -160h24" strokeWidth="8"/>:<><ellipse cx="-36" cy="-160" rx="8" ry="13" fill={ink} stroke="none"/><ellipse cx="36" cy="-160" rx="8" ry="13" fill={ink} stroke="none"/></>}
    <path strokeWidth="7" d={expression==='worried'?'M-35 -116 Q0 -142 35 -116':expression==='happy'?'M-35 -126 Q0 -83 35 -126':'M-22 -118 Q0 -106 22 -118'}/>
   </g>
 </g>;
}
function Background({kind}:{kind:string}){
 return <g>
 <rect width="1080" height="1920" fill="#F8EEDC"/>
 <rect y="1350" width="1080" height="570" fill="#E8D8BE"/>
 {kind==='street'?<>
   <circle cx="850" cy="275" r="130" fill="#F5CC79"/>
   {[60,280,795].map((x,i)=><g key={x}><rect x={x} y={650-i*65} width="200" height={700+i*65} rx="12" fill={['#D7BA9D','#B4C9BC','#D9A99C'][i]}/>{[0,1,2].map(j=><rect key={j} x={x+40} y={735-i*65+j*150} width="110" height="75" rx="8" fill="#FBF2DF"/>)}</g>)}
   <path d="M0 1350H1080" stroke={ink} strokeWidth="7"/>
 </>:<>
   <rect x="110" y="330" width="380" height="420" rx="28" fill="#FDF9ED" stroke={ink} strokeWidth="8"/>
   <path d="M300 330V750M110 540H490" stroke={ink} strokeWidth="6"/>
   <circle cx="780" cy="370" r="120" fill="#EBC47D" stroke={ink} strokeWidth="7"/>
   <path d="M780 300V370L830 400" stroke={ink} strokeWidth="10" fill="none" strokeLinecap="round"/>
   <path d="M700 1120H1010V1190H700Z M735 1190V1350 M975 1190V1350" fill="#C99F7A" stroke={ink} strokeWidth="8"/>
   {kind==='desk'?<g fill={accent} stroke={ink} strokeWidth="6"><path d="M770 1120V950H910V1120Z"/><path d="M790 1015L825 1055L885 980" fill="none" stroke="#FFF9EF" strokeWidth="12"/></g>:<path d="M830 1120V960 M830 985Q760 915 745 945Q755 1030 830 1035 M830 1010Q915 910 940 965Q910 1040 830 1050" fill={teal} stroke={ink} strokeWidth="6"/>}
 </>}
 </g>;
}
export const Film:React.FC<{brief:Brief}>=({brief})=>{
 const frame=useCurrentFrame();
 const {shot,local}=activeShot(brief,frame);
 const scale=cameraScale(shot.camera,local,shot.durationFrames);
 const current=highlightIndex(shot.caption,local);
 const style=brief.caption;
 let offset=0;
 const soundEvents=brief.shots.flatMap((s)=>{const events=s.events.map(e=>({...e,global:offset+e.frame}));offset+=s.durationFrames;return events;});
 return <AbsoluteFill style={{background:registry.style.paper}}>
  {soundEvents.map((e,i)=><Sequence key={i} from={e.global} durationInFrames={Math.min(e.type==='footstep'?4:11,offset-e.global)}><Html5Audio src={staticFile(`sfx/${e.type}.wav`)} volume={0.65}/></Sequence>)}
  <svg viewBox="0 0 1080 1920" width="100%" height="100%">
    <g transform={`translate(540 960) scale(${scale}) translate(-540 -960)`}>
      <Background kind={shot.background}/>
      <Character motion={shot.motion} expression={shot.expression} frame={local} durationFrames={shot.durationFrames}/>
      {shot.motion==='think'&&<g fill={accent}><circle cx="710" cy="730" r="11"/><circle cx="741" cy="690" r="16"/><text x="758" y="665" fontSize="95" fontWeight="900" fontFamily="Arial">?</text></g>}
      {shot.motion==='celebrate'&&local>45&&Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return <path key={i} d={`M${540+Math.cos(a)*190} ${760+Math.sin(a)*190}l${Math.cos(a)*45} ${Math.sin(a)*45}`} stroke={i%2?teal:accent} strokeWidth="13" strokeLinecap="round"/>;})}
    </g>
    <text x="540" y="185" textAnchor="middle" fill={ink} fontSize="35" fontFamily="Arial" fontWeight="bold" letterSpacing="6">{brief.title}</text>
    <path d="M370 220H710" stroke={accent} strokeWidth="8" strokeLinecap="round"/>
  </svg>
  <div style={{position:'absolute',left:90,right:90,bottom:285,display:'flex',flexWrap:'wrap',justifyContent:'center',gap:16,textAlign:'center',fontFamily:style.fontFamily,fontSize:style.fontSize,fontWeight:900,lineHeight:1.25}}>
    {shot.caption.map((w:{text:string},i:number)=><span key={i} style={{color:i===current?style.highlight:style.color,WebkitTextStroke:`${style.outlineWidth}px ${style.outline}`,paintOrder:'stroke fill'}}>{w.text}</span>)}
  </div>
  <div style={{position:'absolute',bottom:135,left:95,right:95,height:9,borderRadius:8,background:'#d9cdb9'}}><div style={{width:`${(frame+1)/brief.shots.reduce((n:number,s:{durationFrames:number})=>n+s.durationFrames,0)*100}%`,height:9,borderRadius:8,background:accent}}/></div>
 </AbsoluteFill>;
};
