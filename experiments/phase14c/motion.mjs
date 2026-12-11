import { clamp, mix, rad, smooth } from '../phase14b/world-camera.mjs';

export const easings={linear:clamp,smooth,enter:x=>1-(1-clamp(x))**3,exit:x=>clamp(x)**3};
const wave=(p,c)=>Math.sin(p*Math.PI*2*c);
export const tracks={
  orbit:(p,o)=>({offset:[(o.radius??1)*Math.cos(rad((o.start??0)+(o.degrees??360)*p)),0,(o.radius??1)*Math.sin(rad((o.start??0)+(o.degrees??360)*p))]}),
  rotation:(p,o)=>({rotation:mix(o.from??0,o.to??360,p)}),
  floating:(p,o)=>({offset:[0,(o.amount??.12)*wave(p,o.cycles??1),0]}),
  breathing:(p,o)=>({scale:1+(o.amount??.05)*wave(p,o.cycles??1)}),
  'elastic-settle':(p,o)=>({scale:1-(o.amount??.4)*Math.exp(-7*p)*Math.cos(12*p)}),
  'particle-flow':p=>({phase:p}),
  collision:(p,o)=>({offset:[0,0,(o.amount??1)*(p<.65 ? 1-p/.65 : -.14*Math.sin((p-.65)/.35*Math.PI))],phase:p}),
  morph:p=>({morph:smooth(p)}),
  reveal:p=>({opacity:smooth(p)}),
  tracking:(p,o)=>({offset:(o.delta??[1,0,0]).map(x=>x*p)}),
  'follow-through':(p,o)=>({rotation:(o.amount??18)*Math.exp(-4*p)*Math.sin(13*p)}),
  'light-pulse':(p,o)=>({light:.65+(o.amount??.3)*(.5+.5*wave(p,o.cycles??2))}),
  'scale-comparison':(p,o)=>({scale:Math.exp(mix(Math.log(o.from??.45),Math.log(o.to??1),smooth(p)))}),
};

export function keyframe(keys,p,defaultValue){
  if(!keys?.length)return defaultValue;
  const i=keys.findIndex(k=>k.t>p);
  if(i===0)return keys[0].value;
  if(i<0)return keys.at(-1).value;
  const a=keys[i-1],b=keys[i],n=(easings[b.easing??'smooth'])((p-a.t)/(b.t-a.t));
  return Array.isArray(a.value)?a.value.map((v,j)=>mix(v,b.value[j],n)):mix(a.value,b.value,n);
}

export const typeStyles={
  hold:()=>({alpha:1,offset:0}),
  'masked-rise':p=>({alpha:smooth(p*4),offset:16*(1-smooth(p*4))}),
  kinetic:p=>({alpha:smooth(p*4),offset:9*Math.exp(-8*p)*Math.cos(p*15)}),
  counter:p=>({alpha:1,offset:0,value:smooth(p)}),
};
export const transitions={cut:()=>1,match:()=>1,fade:p=>smooth(p*8),aperture:p=>smooth(p*5)};
