import {add, mul, len, project, sub, toCamera, smooth} from '../phase14b/world-camera.mjs';
import {cell, oval, n, random} from '../phase14b/geometry.mjs';

// Positions are local world coordinates. Seed and point order stay fixed as detail fades in.
const tau = 2 * Math.PI;
const arc = (r, a, y) => [r*Math.cos(a), y, r*Math.sin(a)];
const ball = (r,u,v) => arc(r*Math.sqrt(1-u*u),tau*v,r*u);
const recipes = {
  'tidal-tail': {wave:'F', tags:'galaxy tidal stellar stream', intent:'A long curved stellar strand pulled from a galactic disk.',
    point:(u,v,w,t)=>[2.3*u-1.15, .65*Math.sin(u*3.8+t*.26)+(v-.5)*(.21-.14*u), .44*u*u+(w-.5)*.17]},
  'stellar-nursery-knot': {wave:'F',tags:'cloud gas young stars star formation',intent:'Bright knots embedded in a clumpy gas complex.',
    point:(u,v,w,t,i)=>add(ball(.32*Math.cbrt(u),v*2-1,w),arc(.52+(i%3)*.08,(i%5)*2.4,.19*Math.sin(i%5)))},
  'open-star-cluster': {wave:'F',tags:'cluster loose stars',intent:'A sparse, irregular young stellar association.',
    point:(u,v,w,t,i)=>add(ball(Math.cbrt(u)*.71,v*2-1,w),[.42*Math.sin(i%3*2),.16*(i%3),0])},
  'globular-star-cluster': {wave:'F',tags:'cluster spherical old stars',intent:'A dense spherical population with a strong central concentration.',
    point:(u,v,w)=>ball(.08+1.17*u**1.8,v*2-1,w)},
  'barred-galaxy': {wave:'F',tags:'galaxy bar spiral disk',intent:'A straight stellar bar joins two winding arms.',
    point:(u,v,w,t,i)=>i%3===0?[(u-.5)*1.35,(w-.5)*.13,(v-.5)*.15]:arc(.54+.68*u,(i%2)*Math.PI+u*2.9+(v-.5)*.28,(w-.5)*.13)},
  'irregular-dwarf-galaxy': {wave:'F',tags:'galaxy irregular gas asymmetric',intent:'A displaced distribution of stars with patchy star-forming complexes.',
    point:(u,v,w,t,i)=>add(ball(.56*Math.cbrt(u),v*2-1,w),[[.64,.11,0],[-.38,.26,.36],[-.18,-.22,-.6],[.11,-.08,-.2]][i%4])},
  'molecular-filament': {wave:'F',tags:'molecular gas filament star formation',intent:'Dense knots sit on a narrow winding gas ridge.',
    point:(u,v,w)=>[2*u-1,(v-.5)*(.11+.27*Math.sin(u*11)**2)+.36*Math.sin(u*6),(w-.5)*.22+.27*Math.cos(u*4)]},
  'bipolar-outflow': {wave:'B',tags:'jet protostar gas bipolar',intent:'Opposing cones of gas diverge from a young star.',
    point:(u,v,w,t,i)=>{const h=(u+t*.16)%1;return arc(.035+h*(.18+w*.26),tau*v,(i%2?1:-1)*h*1.24)}},
  'shell-remnant': {wave:'B',tags:'supernova remnant ejecta shell',intent:'Filaments trace an expanding irregular shell of ejecta.',
    point:(u,v,w,t)=>ball((.84+.12*Math.sin(19*v+u*3)+.08*w)*(.84+.24*t),Math.sin((Math.floor(u*11)+.25*w)/11*Math.PI-Math.PI/2),v)},
  'protostellar-disc': {wave:'B',tags:'disk protostar accretion dust',intent:'A flared accretion disk thickens with orbital radius.',
    point:(u,v,w,t)=>arc(.12+.98*Math.sqrt(u),tau*v+t*.32/(.3+u),(w-.5)*(.05+.29*u))},
  'kuiper-belt-volume': {wave:'A',tags:'kuiper belt transneptunian disk',intent:'Small bodies occupy a thick annulus beyond Neptune.',
    point:(u,v,w,t)=>arc(.68+.43*u,tau*v+t*.04,(w-.5)*(.22+.18*Math.sin(v*7)**2))},
  'oort-cloud-volume': {wave:'A',tags:'oort cloud comet spherical hypothetical',intent:'A schematic distant spherical reservoir of comet nuclei.',
    point:(u,v,w)=>ball(.53+.71*Math.cbrt(u),v*2-1,w)},
};
const palettes={
  'tidal-tail':['#fbd393','#d2b4ad','#aac5eb'], 'stellar-nursery-knot':['#ffbd97','#d886ac','#77c5eb'],
  'barred-galaxy':['#ffe2a4','#ffc894','#ffd4bd'],
  'molecular-filament':['#a5d8dc','#69a9c8','#fbc8a2'],'bipolar-outflow':['#8cd4f1','#f4c8ab','#d78bb6'],
  'shell-remnant':['#fbaf79','#80cfe2','#dc8db3'],'protostellar-disc':['#ffe7a6','#ed997b','#b47793'],
};
const seeds = new Map();
function particles(id) {
  if(!seeds.has(id)){
    const rng=random([...id].reduce((h,c)=>h*31+c.charCodeAt(0)>>>0,29));
    seeds.set(id,Array.from({length:520},()=>[rng(),rng(),rng(),rng()]));
  }
  return seeds.get(id);
}
export const cloudRecords = Object.entries(recipes).map(([id,r])=>({id,wave:r.wave,tags:r.tags.split(' '),intent:r.intent,
  camera:['orbit','dolly','tracking','perspective'],motion:['rotation','floating','reveal'],lod:['silhouette','distribution','fine-grains'],
  anchors:{center:[0,0,0],rim:[.9,0,0],north:[0,.9,0]},limits:'Qualitative spatial distribution. Populations, distances and evolution are illustrative.',
  source:'experiments/phase15/clouds.mjs',model:'volume'}));
cloudRecords.push({id:'atmospheric-limb',wave:'C',tags:['atmosphere','limb','shell','ozone','planet'],
  intent:'Show a thin, concentric atmospheric band around a spherical body and animate its visual emphasis.',
  camera:['orbit','dolly','tracking','perspective'],motion:['reveal','light-pulse'],lod:['limb','banded-limb'],
  anchors:{center:[0,0,0],rim:[1,0,0],north:[0,1,0]},limits:'Band thickness and color are exaggerated to keep the layer visible. Opacity relates to the stated comparison only.',
  source:'experiments/phase15/clouds.mjs',model:'volume'});
function limb(e,camera,depth){
  const point=project(e.position,camera), size=(e.radius??1)*e.scale, range=len(sub(camera.pos,e.position));
  if(!point||depth<=camera.near||range<=size)return '';
  const r=camera.focal*size/Math.sqrt(range*range-size*size), tint=e.color??'#65DCEB';
  const bands=[[1.025,.035,.15],[1.048,.033,.63],[1.082,.021,.19]];
  return '<g opacity="'+n(e.opacity??1)+'">'+bands.map(([k,width,a])=>
    oval(...point,r*k,r*k,'none','stroke="'+tint+'" opacity="'+n(a)+'" stroke-width="'+n(Math.max(1,width*r))+'"')).join('')+'</g>';
}
export function drawCloud(e,ctx) {
  const eye=ctx.camera, depth=toCamera(e.position,eye)[2];
  if(e.asset==='atmospheric-limb')return limb(e,eye,depth);
  const recipe=recipes[e.asset];
  if(!recipe)return null;
  if(depth<=eye.near)return '';
  const radius=(e.radius??1)*e.scale, px=eye.focal*radius/depth;
  const turn=(e.rotation??0)*Math.PI/180, co=Math.cos(turn),si=Math.sin(turn);
  const incline=(e.inclination??0)*Math.PI/180, ci=Math.cos(incline), sa=Math.sin(incline);
  const shades=palettes[e.asset]??['#ffe2b5','#bbd6f3','#98a9df'];
  const detail=smooth((px-28)/44), fine=smooth((px-85)/85), dots=[];
  const samples=particles(e.asset);
  const limit=e.asset==='open-star-cluster'?145:samples.length;
  const fog=['stellar-nursery-knot','molecular-filament','shell-remnant','protostellar-disc'].includes(e.asset);
  for(let i=0;i<limit;i++){
    const level=i<84?1:i<233?detail:fine;
    if(level<.001)break;
    const [u,v,w,k]=samples[i];
    const [x,h,d]=recipe.point(u,v,w,e.phase??0,i);
    const y=h*ci-d*sa,z=h*sa+d*ci;
    const world=add(e.position,mul([x*co+z*si,y,z*co-x*si],radius));
    const proj=project(world,eye);
    if(!proj)continue;
    const size=Math.max(.53,Math.min(5.4,px*(.0045+.014*k*k)));
    const shade=shades[i%shades.length], a=level*(.39+.59*k)*(e.opacity??1);
    if((fog&&i%4===0)||k>.96)dots.push(cell(...proj,size*(fog?6:3.3),shade,a*(fog?.073:.11)));
    if(e.asset==='barred-galaxy'&&i%3===0)dots.push(cell(...proj,size*4.4,shade,a*.12));
    dots.push(cell(...proj,size,shade,a));
  }
  const center=project(e.position,eye);
  if(center&&e.asset==='barred-galaxy'){
    const id='bar-haze-'+ctx.scene.id+'-'+e.id;
    const glow='<defs><radialGradient id="'+id+'"><stop stop-color="#ffd398" stop-opacity=".58"/>'+
      '<stop offset="1" stop-color="#d8a783" stop-opacity="0"/></radialGradient></defs>';
    dots.unshift(glow+cell(...center,Math.max(2,px*.56),'url(#'+id+')',.79*(e.opacity??1)));
    dots.push(cell(...center,Math.max(1,px*.061),'#ffe5bd',.91*(e.opacity??1)));
  }
  return '<g data-model="volume" opacity="'+n(Math.min(1,Math.max(.1,e.light??1)))+'">'+dots.join('')+'</g>';
}

