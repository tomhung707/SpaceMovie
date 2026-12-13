import {group,oval,path,place,rect,stroke} from './lib/art.mjs';
import {planet} from './lib/world.mjs';
import {globe,sun} from './premium-artwork.mjs';
import {portrait} from './premium-poses.mjs';

const orb=(x,y,r,fill,extra='')=>oval(x,y,r,r,fill,extra);
const orbit=(d,fill,width=3)=>stroke(d,fill,width,'opacity=".73"');
const builtins={
  earth:(id)=>planet(0,0,97,{id}),
  moon:(id)=>globe(id,0,0,100,'moon'),
  venus:(id)=>globe(id,0,0,100,'venus'),
  jupiter:(id)=>globe(id,0,0,100,'jupiter'),
  uranus:(id)=>globe(id,0,0,100,'uranus'),
  sun:(id,color)=>sun(id,0,0,57,['#FFF5B0','#FBB46A',color]),
  ripple:(_id,color)=>[94,65,36].map((r,i)=>oval(0,0,r,r*.43,'none',`stroke="${color}" stroke-width="${2+i}" opacity="${.46+i*.22}"`)).join(''),
  beam:(_id,color)=>path('M-100-8L100-58V58L-100 8Z',color,'opacity=".31"')+
    orbit('M-100 0H98',color,2),
  grid:(_id,color)=>Array.from({length:7},(_,i)=>stroke(`M${i*30-90}-90V90M-90 ${i*30-90}H90`,color,1,'opacity=".34"')).join(''),
  orbit:(_id,color)=>orbit('M-82 41C-165-17 86-113 97-30C109 39 -50 105-87 60',color,4)+orb(-82,41,7,color),
  spark:(_id,color)=>path('M0-51L8-9 52 0 8 9 0 51-8 9-52 0-8-9Z',color),
  rock:(_id,color)=>path('M-83 53L-97-12-37-69 33-86 94-18 84 62 29 89Z',color)+
    path('M-83 53L-15 14 33-86 94-18 84 62 29 89Z','#222A54','opacity=".45"')+
    orbit('M-83 53L-15 14 33-86M-15 14L84 62','#D6DDF1',2),
  cloud:(_id,color)=>path('M-94 35C-128 10-82-34-55-24C-38-79 39-78 55-34C101-45 115 3 89 28Q33 50-94 35Z',color),
  droplet:(_id,color)=>path('M0-95C9-46 75-20 71 34C67 101-70 101-71 38C-74-17-11-51 0-95Z',color)+
    orbit('M-42 17Q-56 52-26 63','#F1FBFF',7),
  surface:(_id,color)=>path('M-110 46Q-51-37 7-36Q65-40 110 51V111H-110Z',color)+
    path('M-112 82Q-15 28 110 65V112H-112Z','#2B2F4B','opacity=".68"'),
};

function registered(asset,id) {
  const ref=value=>value in (asset.gradients??{})?'url(#'+id+'-'+value+')':value;
  const gradients=Object.entries(asset.gradients??{}).map(([key,g])=>{
    const tag=g.kind==='radial'?'radialGradient':'linearGradient';
    return `<${tag} id="${id}-${key}" ${g.kind==='radial'?'cx=".32" cy=".23" r=".81"':'x2=".12" y2="1"'}>`+
      g.stops.map(([at,fill])=>`<stop offset="${at}" stop-color="${fill}"/>`).join('')+`</${tag}>`;
  }).join('');
  const art=asset.shapes.map(shape=>{
    const fill=ref(shape.fill??'none');
    const extra=`stroke="${ref(shape.stroke??'none')}" stroke-width="${shape.strokeWidth??0}" opacity="${shape.alpha??1}" stroke-linecap="round" stroke-linejoin="round"`;
    if(shape.kind==='ellipse')return oval(shape.x,shape.y,shape.rx,shape.ry,fill,extra);
    if(shape.kind==='rect')return rect(shape.x,shape.y,shape.w,shape.h,fill,shape.r??0,extra);
    if(shape.kind==='line')return path(`M${shape.x} ${shape.y}L${shape.toX} ${shape.toY}`,fill,extra);
    return path(shape.d,fill,extra);
  }).join('');
  return '<defs>'+gradients+'</defs>'+art;
}

export function geometry(aspect) {
  if(aspect==='16:9')return {w:960,h:540,box:[432,21,511,491],title:{x:215,y:[212,335],sizes:[86,94],width:391}};
  if(aspect==='1:1')return {w:540,h:540,box:[9,183,522,339],title:{x:270,y:[76,162],sizes:[61,68],width:477}};
  if(aspect==='4:5')return {w:540,h:675,box:[12,214,516,438],title:{x:270,y:[93,193],sizes:[74,82],width:472}};
  return {w:540,h:960,box:[12,283,516,614],title:{x:270,y:[151,273],sizes:[94,109],width:460}};
}

function background(plan,w,h,area) {
  const {top,bottom,accent}=plan.palette;
  const [left,y,aw,ah]=area;
  const bend=y+ah*.82;
  const glowX=left+aw*.57,glowY=y+ah*.46;
  const glow='<defs><linearGradient id="ua-sky" x2=".18" y2="1">'+
    `<stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`+
    `<radialGradient id="ua-lit"><stop stop-color="${accent}" stop-opacity=".45"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs>`;
  const dust=Array.from({length:58},(_,i)=>{
    const x=(43+i*137.23)%w, yy=(45+i*i*11.17)%h;
    return orb(x,yy,i%7===0?1.6:.65,accent,`opacity="${.18+i%6*.08}"`);
  }).join('');
  const field={
    space:()=>dust,
    sky:()=>dust+path(`M0 ${bend}Q${w*.22} ${bend-60} ${w*.55} ${bend+22}T${w} ${bend-20}V${h}H0Z`,bottom,'opacity=".43"'),
    sunset:()=>path(`M0 ${bend}Q${w*.24} ${bend-66} ${w*.49} ${bend+21}T${w} ${bend-6}V${h}H0Z`,top)+dust,
    abyss:()=>dust+orbit(`M0 ${bend+35}Q${w*.45} ${bend-15} ${w} ${bend+19}`,accent,2),
    laboratory:()=>Array.from({length:10},(_,i)=>stroke(`M${i*w/9} ${bend}L${w/2+(i-4.5)*w/5} ${h}`,accent,1,'opacity=".16"')).join('')+
      stroke(`M0 ${bend}H${w}`,accent,2,'opacity=".24"'),
    terrain:()=>path(`M0 ${bend-28}L${w*.19} ${bend-36} ${w*.38} ${bend+14} ${w*.66} ${bend-51} ${w} ${bend-23}V${h}H0Z`,top,'opacity=".55"'),
  }[plan.background]();
  return glow+rect(0,0,w,h,'url(#ua-sky)')+orb(glowX,glowY,Math.max(aw,ah)*.67,'url(#ua-lit)')+field;
}

export function universalArt(plan,aspect,layout=geometry(aspect)) {
  const {w,h,box}=layout;
  const [left,top,wide,tall]=box;
  const unit=Math.min(wide/516,tall/614);
  const depths={background:0,subject:1,support:2,character:3,foreground:4};
  const ordered=[...plan.layers].sort((a,b)=>depths[a.role]-depths[b.role]);
  return background(plan,w,h,box)+ordered.map((layer,index)=>{
    const pos=layer.aspects?.[aspect]??layer;
    const id='ua-'+index;
    const x=left+wide*pos.x,y=top+tall*pos.y;
    const scale=pos.scale*unit;
    if(layer.role==='character'){
      return portrait(layer.pose,x,y,scale,{tilt:layer.rotation,flip:layer.flip??false,helmet:layer.helmet??false,crownFly:layer.crownFly??false});
    }
    const drawing=builtins[layer.asset]?builtins[layer.asset](id,layer.color??plan.palette.accent):
      registered(plan.assetsResolved[layer.asset],id);
    return group(place(drawing,x,y,scale,layer.rotation??0),`opacity="${layer.opacity??1}" ${layer.role==='subject'?'data-hero="'+layer.asset+'"':''}`);
  }).join('');
}
