import React from 'react';
import {tunnelMotion} from './tunnel-motion.mjs';

const cyan='#80e5ff', gold='#ffd078', warm='#fb8f63', ink='#081523';
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const curve=(p:number)=>p*p*(3-2*p);
const travel=(start:number,end:number,p:number)=>start+(end-start)*p;
function Label({y,text,color=gold,x=270}:{y:number,text:string,color?:string,x?:number}){
  return <text data-teaching-label="1" x={x} y={y} textAnchor="middle" fill={color} fontSize="25" fontWeight="700"
    stroke={ink} strokeWidth="4" paintOrder="stroke">{text}</text>;
}
function Ball({x,y,r=13}:{x:number,y:number,r?:number}){
  return <><circle cx={x} cy={y} r={r+4} fill={cyan} opacity=".25"/>
    <circle data-tunnel-ball="1" cx={x} cy={y} r={r} fill="#e2f7f6" stroke="#54758b" strokeWidth="2"/>
    <path d={`M${x},${y-4}l4,3 -2,5h-4l-2,-5z`} fill="#172a41"/></>;
}
function TunnelMouth({frame}:{frame:number}){
  const p=clamp((frame-107)/126),radius=travel(16,4,p);
  const track=curve(p);
  return <g data-teaching-state="mouth-tracking">
    <defs><radialGradient id="shaft-wall"><stop stopColor="#070c16"/><stop offset=".66" stopColor="#172a36"/><stop offset="1" stopColor="#84614e"/></radialGradient></defs>
    <rect y="135" width="540" height="572" fill="#18212a"/>
    <path d="M0 138 Q144 168 228 142T540 150 V360 H0Z" fill="#355361"/>
    <path d="M0 702V428Q142 252 269 267T540 395V705Z" fill="#684f45"/>
    <ellipse cx="267" cy="416" rx="236" ry="196" fill="url(#shaft-wall)" stroke="#b98a66" strokeWidth="6"/>
    {[0,1,2,3,4,5].map(i=>{const r=(198-i*30)*(1+.25*track);return <ellipse key={i} cx={267+i*3*track} cy={418+i*3} rx={r} ry={r*.74}
      fill="none" stroke="#be9277" strokeOpacity={.58-i*.065} strokeWidth="3"/>;})}
    <path d="M58 343L235 405 M473 327L295 402 M71 538L235 448 M478 512L302 444" stroke="#ceb89c" strokeWidth="2" opacity=".35"/>
    <Ball x={travel(141,282,track)} y={travel(339,426,track)} r={radius}/>
    {frame>=144&&<Label y={212} text="TĂNG TỐC VỀ TÂM"/>}
  </g>;
}
function TunnelSection({frame,cue,drag}:{frame:number,cue:number,drag?:number}){
  const motion=drag===undefined?null:tunnelMotion(frame,cue,drag);
  const returning=motion!==null;
  const center=270;
  const offset=motion?motion.displacement*187:187*Math.sin(clamp((frame-cue)/111)*Math.PI/2);
  const approach=returning?offset:frame<cue?-187*Math.sin(clamp((cue-frame)/85)*Math.PI/2):offset;
  const speed=Math.cos(clamp(Math.abs(frame-cue)/(frame<cue?85:111))*Math.PI/2);
  const colors=motion?.state==='damped'?warm:cyan;
  const ballX=center+approach;
  return <g data-teaching-state={motion?.state??'center-speed'}>
    <defs><radialGradient id="earth-section"><stop stopColor="#e38847"/><stop offset=".67" stopColor="#753f3a"/><stop offset=".92" stopColor="#263552"/><stop offset="1" stopColor="#458694"/></radialGradient></defs>
    <rect x="0" y="147" width="540" height="565" fill="#091624"/>
    <circle cx={center} cy="420" r="202" fill="url(#earth-section)" stroke="#7eabb1" strokeWidth="2"/>
    <circle cx={center} cy="420" r="134" fill="none" stroke="#f39f6b" strokeOpacity=".40"/>
    <circle cx={center} cy="420" r="61" fill="none" stroke="#ffe0a5" strokeOpacity=".6"/>
    <path d="M68 420H472" stroke="#121d28" strokeWidth="25"/>
    <path d="M71 420H469" stroke="#adbec5" strokeWidth="2" opacity=".55"/>
    <path d="M270 382v76" stroke="#ffe5b3" strokeWidth="3" strokeDasharray="5 4"/>
    <Label y={477} text="TÂM"/>
    {motion?<>
      <Label y={190} color={colors} text={motion.label}/>
      <path d={`M${270-187*motion.envelope} 397h${374*motion.envelope}`} stroke={colors} strokeWidth="4"/>
      <path d={`M${270-187*motion.envelope} 390v15 M${270+187*motion.envelope} 390v15`} stroke={colors} strokeWidth="3"/>
      {motion.state==='damped'&&<Label y={540} color={warm} text="BIÊN ĐỘ GIẢM DẦN"/>}
    </>:<>
      {frame>=cue-3&&<Label y={192} text="NHANH NHẤT Ở TÂM"/>}
      <path d={`M${ballX-15} 420h-${Math.max(0,Math.min(ballX-72,49*speed))}`} stroke={cyan} strokeWidth="5"/>
      <path d="M151 553h238" stroke="#64778a" strokeWidth="5"/>
      <path d={`M151 553h${238*speed}`} stroke={cyan} strokeWidth="5"/>
      <Label y={590} text="VẬN TỐC" color={cyan}/>
    </>}
    <Ball x={ballX} y={420}/>
  </g>;
}
function Sky({state,frame,duration}:{state:string,frame:number,duration:number}){
  const p=frame/Math.max(1,duration-1),sunset=state==='sky-sunset',ground=state!=='sky-ray';
  const lift=state==='sky-pov'?curve(p)*100:0;
  const from=[sunset?462:449,sunset?502:147],eye=[104,ground?550+lift:471];
  const cross=[sunset?240:323,sunset?527:284];
  const shift=ground?0:travel(62,-73,p);
  const rayAge=clamp(p*1.1);
  const path=`M${from[0]} ${from[1]}L${cross[0]} ${cross[1]}L${eye[0]} ${eye[1]}`;
  return <g data-teaching-state={state}>
    <defs><linearGradient id="terrain-sky" x2="0" y2="1"><stop stopColor={sunset?'#192547':'#112e64'}/>
      <stop offset="1" stopColor={sunset?'#e9683e':'#56b9eb'}/></linearGradient></defs>
    {ground&&<><rect y="0" width="540" height="960" fill="#101c31"/><rect y="115" width="540" height="594" fill="url(#terrain-sky)"/>
      <path d={`M0 ${595+lift}Q103 ${520+lift} 221 ${610+lift}Q343 ${542+lift} 540 ${617+lift}V735H0Z`} fill={sunset?'#432f38':'#386071'}/>
      <path d={`M0 ${667+lift}Q159 ${614+lift} 282 ${674+lift}T540 ${657+lift}V740H0Z`} fill="#161f33"/>
      {state!=='sky-pov'&&<circle cx={from[0]} cy={from[1]} r="30" fill={sunset?'#ffc161':'#ffedb8'} opacity=".95"/>}</>}
    <g transform={`translate(${shift} 0)`}>
      {state==='sky-ray'&&<path d={`M${from[0]+60} ${from[1]-64}L${cross[0]} ${cross[1]}L67 557`} fill="none" stroke="#ffd994" strokeWidth="5" opacity=".72"/>}
      {state!=='sky-ray'&&state!=='sky-pov'&&<path d={path} fill="none" stroke={sunset?warm:gold} strokeWidth="4" opacity=".85"/>}
      {[0,1,2,3].map(i=>{
        const x=cross[0]+26*i,y=cross[1]+(sunset?-4*i:33*i),spread=44+i*16;
        const tip=state==='sky-pov'?eye:[x-spread,y-72+i*21];
        return <g key={i} opacity={Math.min(1,Math.max(.25,(rayAge-i*.08)*2))}>
          <circle cx={x} cy={y} r="4" fill={cyan}/><path d={`M${x} ${y}L${tip[0]} ${tip[1]}`} stroke={cyan} strokeWidth="3" opacity=".73"/>
        </g>;
      })}
      {state==='sky-ray'&&<><circle cx={cross[0]} cy={cross[1]} r="29" fill="none" stroke="#bdd2da" opacity=".55"/>
        <path d={`M${cross[0]} ${cross[1]}L222 438`} stroke={warm} strokeWidth="2" opacity=".48"/>
        <circle cx={travel(from[0],cross[0],rayAge)} cy={travel(from[1],cross[1],rayAge)} r="7" fill={gold}/></>}
      {state==='sky-pov'&&<circle cx={eye[0]} cy={eye[1]} r="8" fill="#fff4cf"/>}
    </g>
    {p>.24&&ground&&state!=='sky-day'&&<Label y={172} text={sunset?'ĐƯỜNG ĐI DÀI HƠN':'TỪ NHIỀU HƯỚNG'}/>}
  </g>;
}
type Anchor=[string,[number,number]|null];
function Delay({kind,frame,duration,anchors}:{kind:string,frame:number,duration:number,anchors:Anchor[]}){
  const layouts:Record<string,[number,number,number,number]>={moon:[419,291,122,545],sun:[-18,358,410,535],star:[417,239,218,573],galaxy:[125,323,438,562]};
  const [sx,sy,rx,ry]=layouts[kind];
  const source=anchors[0]?.[1],receiver=anchors[1]?.[1];
  const x1=source?.[0]??sx,y1=source?.[1]??sy;
  const x2=receiver&&receiver[0]>=65&&receiver[0]<=475?receiver[0]:rx;
  const y2=receiver&&receiver[0]>=65&&receiver[0]<=475?receiver[1]:ry;
  const p=clamp((frame-24)/Math.max(1,duration-76));
  const x=travel(x1,x2,p),y=travel(y1,y2,p);
  return <g data-teaching-state={`light-delay-${kind}`}>
    <path d={`M${x1} ${y1}L${x2} ${y2}`} fill="none" stroke={cyan} opacity=".5" strokeWidth="2" strokeDasharray="5 7"/>
    <path d={`M${x1} ${y1}L${x} ${y}`} stroke={gold} strokeWidth="3" opacity=".8"/>
    <circle cx={x} cy={y} r="7" fill={gold}/>
    <circle cx={x2} cy={y2} r={11+Math.sin(frame/8)*2} stroke={p>=1?gold:cyan} fill="none" strokeWidth="2"/>
    {p>=1&&<circle cx={x2} cy={y2} r="4" fill={gold}/>}
  </g>;
}
export function teachingLayer(scene:any,shot:any,frame:number,duration:number,anchors:Anchor[]=[]){
  const layer=scene.teaching;
  if(!layer)return null;
  const local=(absolute:number)=>absolute-shot.globalStartFrame;
  if(layer.kind==='tunnel-mouth')return <TunnelMouth frame={frame}/>;
  if(layer.kind==='tunnel-center'||layer.kind==='tunnel-return')return <TunnelSection frame={frame} cue={local(layer.cueFrame)} drag={layer.dragFrame===undefined?undefined:local(layer.dragFrame)}/>;
  if(layer.kind.startsWith('sky-'))return <Sky state={layer.kind} frame={frame} duration={duration}/>;
  if(layer.kind.startsWith('delay-'))return <Delay kind={layer.kind.slice(6)} frame={frame} duration={duration} anchors={anchors}/>;
  throw new Error(`Unknown teaching layer ${layer.kind}`);
}
