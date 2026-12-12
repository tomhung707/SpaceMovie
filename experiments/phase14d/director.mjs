import { add,interpolateTrack,mix,smooth,sub } from '../phase14b/world-camera.mjs';
import { colors,group,n,stroke,svgPath,text } from '../phase14b/geometry.mjs';
import { palette } from '../phase14c/assets.mjs';
import { cameraAt } from '../phase14c/camera.mjs';
import { compose,validate } from '../phase14c/composer.mjs';
import { keyframe } from '../phase14c/motion.mjs';
import { asset,space } from './premium.mjs';
import { extensions } from './extensions.mjs';

export const layouts={hero:[292,420],asymmetric:[342,415],macro:[299,448],wide:[264,434],split:[270,410],
  foreground:[305,419],pov:[263,367],cutaway:[265,411],negative:[340,417],typography:[267,454],anchored:[246,405],reveal:[286,414]};
export const transitions=['match-anchor','foreground-wipe','object-portal','spatial-continuity'];
export const types=['keyword','mask','metric','anchor','comparison','settle'];

export function validateDirection(spec,timeline){
  validate(spec,timeline);
  for(const [i,s] of spec.scenes.entries()){
    if(!layouts[s.layout??'hero'])throw new Error(`Layout ${s.layout} in ${s.id}`);
    if(s.bridge){
      const previous=spec.scenes[i-1];
      if(!previous||!(transitions.includes(s.bridge.type)||extensions.transitionIds?.includes(s.bridge.type))||s.bridge.frames<2)throw new Error(`Invalid bridge ${s.id}`);
      for(const scene of [previous,s])if(!scene.entities.some(x=>x.id===s.bridge.anchor.split('.')[0]))throw new Error(`Bridge missing shared anchor in ${scene.id}`);
    }
    if(s.layout==='split'&&!s.panels?.length)throw new Error(`Split ${s.id} needs panels`);
    for(const a of s.annotations??[])if(!types.includes(a.type)||!a.position&&!a.target)throw new Error(`Invalid annotation in ${s.id}`);
  }
}

const clamp=(v,low,high)=>Math.max(low,Math.min(high,v));
function camera(scene,override){
  return (rig,p,anchor)=>{
    const adjusted=override?.camera??rig;
    let eye=extensions.camera?.(adjusted,p,anchor)??cameraAt(adjusted,p,anchor);
    const base=layouts[scene.layout??'hero'];
    const center=keyframe(adjusted.centerKeys,p,adjusted.center??base);
    const incoming=override?.incoming;
    if(incoming){
      const old=incoming.camera,delta=sub(anchor(incoming.anchor),incoming.oldPoint);
      eye=interpolateTrack([
        {t:0,position:add(old.position,delta),target:add(old.target,delta),focal:old.focal},
        {t:1,position:eye.pos,target:eye.target,focal:eye.focal}
      ],incoming.progress);
      return {...eye,cx:mix(old.center[0],center[0],incoming.progress),cy:mix(old.center[1],center[1],incoming.progress)};
    }
    return {...eye,cx:center[0]+(override?.shift?.[0]??0),cy:center[1]+(override?.shift?.[1]??0)};
  };
}

function annotate({scene,p,projected}){
  let art='';const labels=[];
  for(const [i,a] of (scene.annotations??[]).entries()){
    const start=a.start??0,end=a.end??1;
    if(p<start||p>end)continue;
    const q=clamp((p-start)/Math.max(end-start,.01),0,1),reveal=smooth(q*6),exit=end===1?1:Math.min(1,(1-q)*12);
    const coords=a.target?projected(a.target):null;
    if(a.type==='anchor'&&!coords)continue;
    const words=a.value??'', size=a.type==='metric'?53:a.type==='keyword'?43:a.type==='comparison'?25:a.size??28;
    const [x0,y0]=a.position??[coords[0]+(a.offset?.[0]??38),coords[1]+(a.offset?.[1]??-30)];
    const width=Math.min(464,Math.max(20,words.length*size*.58+12)),x=clamp(x0,width/2+21,515-width/2);
    const y=clamp(y0,104,723),lift=a.type==='settle'?Math.sin(q*22)*Math.exp(-8*q)*15:0;
    const bold=palette(a.color,a.type==='keyword'||a.type==='metric'?colors.gold:colors.white);
    const id=`annotation-${scene.id}-${i}`;
    if(coords&&a.type==='anchor'){
      const elbow=[x+(coords[0]>x?width*.48:-width*.48),y+9];
      art+=stroke(`M${coords.map(n).join(' ')}L${n(elbow[0])} ${n(elbow[1])}H${n(x)}`,bold,1.65,
        `opacity="${n(reveal*exit*.77)}"`);
    }
    const label=text(words,0,0,size,bold,'middle','stroke="#071224" stroke-width="3.8" stroke-linejoin="round" paint-order="stroke"');
    const rule=a.type==='metric'||a.type==='comparison'?
      stroke(`M${n(-width/2)} 10H${n(-width/2+width*reveal)}`,bold,1.4,'opacity=".75"'):'';
    const clip=a.type==='mask'||a.type==='keyword'?`<defs><clipPath id="${id}"><rect x="${n(-width*.63)}" y="${n(-size*1.38)}" width="${n(width*1.3*reveal)}" height="${n(size*1.9)}"/></clipPath></defs>`:'';
    art+=group(clip+(clip?`<g clip-path="url(#${id})">${label}</g>`:label)+rule,x,y+lift,1,0,`opacity="${n(reveal*exit)}"`);
    if(reveal*exit>.25)labels.push({x,y,width,height:size+12,text:words});
  }
  return {art,labels};
}

function layer(spec,scene,local,duration,frame,options={}){
  return compose(spec,scene,local,duration,frame,{environment:extensions.environment??space,asset:extensions.asset??asset,camera:camera(scene,options),
    annotations:options.annotations??annotate,transition:true,anchors:options.anchors??[]});
}

function split(spec,scene,local,duration,frame,base){
  const panels=scene.panels.map((panel,i)=>{
    const definition={...scene,id:`${scene.id}-side-${i}`,layout:'wide',grade:'diagram',annotations:[],host:null,
      entities:scene.entities.map(e=>panel.mute?.includes(e.id)?{...e,opacity:0}:e)};
    const inside=layer(spec,definition,local,duration,frame,{camera:panel.camera}).art;
    const y=194+i*243;
    return `<svg x="18" y="${y}" width="504" height="219" viewBox="0 318 540 233" overflow="hidden">${inside}</svg>`+
      `<rect x="18" y="${y}" width="504" height="219" rx="15" fill="none" stroke="#446B8C" stroke-width="1.6"/>`+
      text(panel.label,38,y+29,18,palette(panel.color,colors.white),'start','stroke="#071324" stroke-width="4" paint-order="stroke"');
  });
  const annotated=annotate({scene,p:local/Math.max(1,duration-1),projected:()=>null});
  return {...base,art:'<rect width="540" height="960" fill="#060C1A"/>'+panels.join('')+annotated.art,labels:annotated.labels,host:null};
}

export function presentation(data,i,frame){
  const current=data.spec.scenes[i],now=data.timeline.shots[i],local=frame-now.globalStartFrame,span=now.globalEndFrame-now.globalStartFrame;
  const bridge=current.bridge, keyed=bridge?[bridge.anchor]:current.teaching?.anchors??[];
  const result=layer(data.spec,current,local,span,frame,{anchors:keyed});
  if(current.layout==='split')return split(data.spec,current,local,span,frame,result);
  if(!bridge||local>=bridge.frames)return result;
  const previous=data.spec.scenes[i-1], prior=data.timeline.shots[i-1], last=prior.globalEndFrame-1;
  const u=smooth(local/(bridge.frames-1)), b=result.anchors?.[0]?.[1]??[270,428];
  const previousDuration=prior.globalEndFrame-prior.globalStartFrame;
  let old=layer(data.spec,previous,previousDuration-1,previousDuration,last,
    {anchors:[bridge.anchor],annotations:()=>({art:'',labels:[]})});
  if(previous.layout==='split')old=split(data.spec,previous,previousDuration-1,previousDuration,last,old);
  const a=old.anchors?.[0]?.[1]??b;
  const mixed=extensions.transition?.(bridge.type,u,{oldArt:old.art,newArt:result.art,anchor:b,id:current.id});
  if(mixed!=null)return {...result,art:mixed};
  if(bridge.type==='match-anchor'){
    const shift=[(a[0]-b[0])*(1-u),(a[1]-b[1])*(1-u)];
    return layer(data.spec,current,local,span,frame,{anchors:keyed,shift});
  }
  if(bridge.type==='foreground-wipe'){
    const x=-116+772*u;
    const edge=`M0 0H${n(x+52)}Q${n(x-58)} 491 ${n(x+15)} 960H0Z`;
    const rock=`M${n(x+49)} -11Q${n(x-76)} 396 ${n(x+15)} 971 L${n(x+98)} 971Q${n(x-12)} 422 ${n(x+117)} -11Z`;
    return {...result,art:`<defs><clipPath id="wipe-${current.id}"><path d="${edge}"/></clipPath></defs>`+old.art+
      `<g clip-path="url(#wipe-${current.id})">${result.art}</g>`+svgPath(rock,'#191725','stroke="#6C5362" stroke-width="2.5"')};
  }
  if(bridge.type==='object-portal'){
    const id=`portal-${current.id}`,radius=16+Math.pow(u,1.30)*680;
    return {...result,art:`<defs><clipPath id="${id}"><circle cx="${n(b[0])}" cy="${n(b[1])}" r="${n(radius)}"/></clipPath></defs>`+
      old.art+`<g clip-path="url(#${id})">${result.art}</g>`};
  }
  return layer(data.spec,current,local,span,frame,{anchors:keyed,
    incoming:{camera:old.camera,oldPoint:old.worldAnchors[0][1],anchor:bridge.anchor,progress:u}});
}
