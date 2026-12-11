import { backdropDefs, colors, group, skyFrame, text } from '../phase14b/geometry.mjs';
import { galleryFrame } from '../phase14b/gallery.mjs';
import { assetIndex, drawAsset } from './assets.mjs';
import { cameras } from './camera.mjs';
import { tracks, typeStyles, transitions } from './motion.mjs';

export function specimen(id,f){
  const a=assetIndex[id];
  if(a.variant==='legacy-gallery')return galleryFrame(id,f);
  const wide=new Set(['dust-fan','ion-stream','gas-jet','shadow-cone']);
  const variant=id==='comet'?'default':undefined;
  return backdropDefs+skyFrame(-4,f/30,'blue')+group(drawAsset(id,wide.has(id)?123:136,
    {seed:112,key:`asset-${id}`,phase:f/90,morph:f/90,time:f/30,variant}),wide.has(id)?103:267,426)+text(id,33,114,28,colors.white)+
    text(a.category,33,151,20,colors.teal);
}

const child=(id,asset,position,radius,motion=[],extra={})=>({id,asset,position,radius,motion,...extra});
const baseText=content=>({screen:[270,156],content,color:'white',size:'large',animation:'masked-rise'});
const common=()=>[
  child('a','earth',[-1.34,0,.5],.95,[{type:'breathing'}]),
  child('b','moon',[1.35,.08,-.45],.59,[{type:'floating'}]),
  child('fog','interstellar-dust',[0,.05,-4],3.2,[],{layer:-2}),
];
const overrides={
  hold:{offset:[.15,1,7]},path:{keys:[{t:0,position:[-2,1,7]},{t:.62,position:[-.5,.7,5.4]},{t:1,position:[1.8,.3,6]}]},
  tracking:{target:'b',offset:[0,1,6]},'foreground-occlusion':{offset:[-3,.55,6.5],endOffset:[3.7,.43,6.5]},
  'fly-through':{offset:[-1,1,9],endOffset:[.3,.2,3.8]},'surface-descent':{target:'a',radius:.95,from:2.4,to:.46,
    latitude:5,endLatitude:14,longitude:-12,endLongitude:-4,azimuth:12,pitch:-53},
  macro:{target:'b',offset:[.2,.2,5],from:1.25,to:.29},'semantic-scale':{target:'b',offset:[0,.6,6.4],from:.42,to:1.25},
  'focus-transfer':{target:'a',endTarget:'b',offset:[0,1,6.6]},'perspective':{offset:[-.7,.7,6],from:1.7,to:.58},
  roll:{offset:[0,.3,7],roll:-22,endRoll:24},dolly:{offset:[0,.55,7],from:1.6,to:.65},
  orbit:{latitude:26,endLatitude:42,longitude:-40,endLongitude:45,distance:7},
};

export function addDemo(kind){
  const scenes=[];
  const emit=(id,entities,camera,t,transition)=>scenes.push({id:`s${scenes.length+1}`,composition:'mechanismDetail',
    objective:`Show ${id} on actual projected geometry.`,background:'blue',camera,entities,text:[t??baseText(id)],transition});
  if(kind==='camera'){
    for(const id of Object.keys(cameras)){
      const entities=common();
      if(id==='tracking')entities[1].motion=[{type:'tracking',delta:[1,.15,.7]}];
      if(id==='foreground-occlusion'||id==='fly-through')entities.push(child('near','asteroid',[-.71,.28,3],.73,[],{layer:2}));
      if(id==='surface-descent')entities.push(child('land','lunar-highlands',[-1.31,.60,1.38],.54,[],{layer:1}));
      emit(id,entities,{mode:id,...overrides[id]});
    }
    emit('match cut',common(),{mode:'hold',target:'a',offset:[0,.3,7]},undefined,'match');
  }else{
    const effect={orbit:'moon',rotation:'space-suit','particle-flow':'ion-stream',collision:'metallic-meteor',morph:'gravity-grid','light-pulse':'coma-glow'};
    for(const id of Object.keys(tracks)){
      const subjects=[child('subject',effect[id]??'sampling-probe',[.1,0,0],1.15,[{type:id}])];
      if(id==='rotation'||id==='follow-through')subjects[0].orientation='screen';
      emit(id,subjects,{mode:'hold',offset:[0,.5,6.5]});
    }
    for(const id of Object.keys(typeStyles))emit(id,common(),{mode:'hold'},id==='counter'?
      {...baseText('Giá trị {}'),animation:id,counter:[0,100]}:{...baseText(id),animation:id});
    for(const id of ['fade','aperture'])emit(id,common(),{mode:'hold'},undefined,id);
  }
  const frames=40;
  return {mode:'show',spec:{version:'14c.1',title:`${kind} demonstration`,scenes},timeline:{fps:30,captionMode:'off',
    totalFrames:frames*scenes.length,shots:scenes.map((s,i)=>({id:s.id,globalStartFrame:i*frames,globalEndFrame:(i+1)*frames}))}};
}
