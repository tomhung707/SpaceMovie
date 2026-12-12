import {add,cross,dot,len,mul,sub,toCamera,unit,projectPolygon,smooth} from '../phase14b/world-camera.mjs';
import {n} from '../phase14b/geometry.mjs';

const tau=2*Math.PI, white=[206,223,230], blue=[64,112,154], gold=[224,173,97], dark=[48,62,82], aqua=[105,204,204];
export const part=(shape,at,size,color,more={})=>({shape,at,size,color,...more});
export const box=(at,size,color)=>part('box',at,size,color);
export const orb=(at,size,color)=>part('orb',at,size,color);
export const rod=(a,b,width,color)=>part('rod',a,[width,width,width],color,{end:b});
export const vessel=(at,size,color,profile)=>part('lathe',at,size,color,{profile});
const grain=(at,size,color,coating=false)=>part('grain',at,size,color,{coating});
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const tempGauge=[...Array.from({length:8},(_,i)=>box([.12,.2-i*.13,0],[.10+(i%2)*.08,.016,.12],white))];
export const blueprints={
 'graduated-cylinder':['D','laboratory cylinder volume scale',[vessel([0,0,0],[.52,.94,.52],aqua,[[-1,.7],[-.93,.95],[-.86,.46],[.8,.47],[.88,.56],[.94,.45]]),...tempGauge]],
 'centrifuge-rotor':['D','laboratory rotor radial sample tubes',[vessel([0,-.22,0],[.94,.6,.94],dark,[[-.78,.53],[-.5,.92],[.5,1],[.56,.72]]),...Array.from({length:6},(_,i)=>orb([.63*Math.cos(i*tau/6),.14,.63*Math.sin(i*tau/6)],[.16,.07,.16],aqua)),orb([0,.18,0],[.19,.12,.19],gold)]],
 'sample-vial':['D','laboratory vial sample sealed',[vessel([0,-.10,0],[.46,.82,.46],aqua,[[-1,.65],[-.9,1],[.52,1],[.7,.65],[1,.65]]),vessel([0,.73,0],[.37,.17,.37],gold,[[-1,1],[1,1]])]],
 'horseshoe-magnet':['G','magnet poles horseshoe',[...Array.from({length:12},(_,i)=>rod([.56*Math.cos(i*Math.PI/12),-.35-.56*Math.sin(i*Math.PI/12),0],[.56*Math.cos((i+1)*Math.PI/12),-.35-.56*Math.sin((i+1)*Math.PI/12),0],.17,[176,77,77])),...[-1,1].flatMap(s=>[box([s*.56,.1,0],[.32,.9,.34],[176,77,77]),box([s*.56,.65,0],[.32,.19,.34],white)])]],
 'pendulum-clock':['G','clock pendulum time reference',[box([0,.23,0],[1.05,1.10,.38],dark),orb([0,.36,.22],[.44,.44,.08],white),rod([0,.36,.31],[.23,.5,.31],.025,blue),rod([0,.36,.31],[-.03,.63,.31],.025,dark),rod([0,-.22,0],[.13,-.81,0],.028,gold),orb([.13,-.82,0],[.16,.16,.08],gold)]],
 'street-lamp':['G','street lamp human scale lighting',[vessel([0,-.15,0],[.19,.85,.19],dark,[[-1,1],[-.8,.6],[.78,.29],[1,.48]]),rod([0,.62,0],[.38,.77,0],.048,white),orb([.41,.74,0],[.25,.12,.17],gold)]],
 'football-goal':['G','football goal scale sports',[rod([-.98,-.67,0],[-.98,.55,0],.047,white),rod([-.98,.55,0],[.98,.55,0],.047,white),rod([.98,.55,0],[.98,-.67,0],.047,white),...[-1,1].map(s=>rod([s*.98,.55,0],[s*.98,-.66,-.53],.03,blue)),...Array.from({length:11},(_,i)=>rod([-.98+i*.196,.54,0],[-.98+i*.196,-.66,-.53],.009,aqua))]],
 'ice-hex-prism':['H','hexagonal ice crystal prism',[part('lathe',[0,0,0],[.57,.9,.57],aqua,{sides:6,profile:[[-1,.1],[-.76,1],[.81,1],[1,.22]]})]],
 'microscope-slide':['D','glass slide specimen microscopy',[box([0,0,0],[1.92,.065,.79],aqua),box([-.68,.047,0],[.43,.03,.75],white),orb([.17,.08,0],[.32,.062,.28],gold)]],
 'truss-bridge':['G','bridge truss span scale',[box([0,-.43,0],[2.1,.10,.65],dark),...[-.31,.31].flatMap(z=>[rod([-1,.09,z],[1,.09,z],.035,blue),...Array.from({length:8},(_,i)=>rod([-1+i*.25,i%2?-.4:.09,z],[-.75+i*.25,i%2?.09:-.4,z],.038,gold))])]],
 'diffraction-grating':['E','optics parallel grooves grating',[box([0,0,0],[1.58,.13,1.2],blue),...Array.from({length:15},(_,i)=>rod([-.68+i*.096,.09,-.53],[-.68+i*.096,.09,.53],.019,aqua))]],
 'balance-scale':['G','balance mass beam weights',[box([0,-.78,0],[.86,.12,.58],dark),rod([0,-.75,0],[0,.48,0],.065,white),rod([-.84,.4,0],[.84,.56,0],.046,gold),...[-1,1].flatMap(s=>[rod([s*.77,.47+s*.08,0],[s*.77,-.09+s*.08,0],.017,white),vessel([s*.77,-.19+s*.08,0],[.27,.13,.27],blue,[[-1,.2],[.15,.84],[.8,1]])])]],
};
export const oxideBlueprint={id:'oxide-coated-grain',wave:'H',tags:['oxide','coating','grain','dust','iron'],intent:'Show a partial iron-rich rind around a darker mineral grain, then expose the interior.',
  model:'assembly',parts:[grain([0,0,0],[.83,.64,.70],[101,98,102]),grain([0,0,0],[.87,.67,.74],[206,112,69],true)],
  variants:['exterior','section'],limits:'Schematic color and material contrast; a coating illustrates one configuration. Martian dust mineralogy is heterogeneous.',
  scienceSource:'https://www.esa.int/media/how-mars-turned-red'};
export const builtins=Object.entries(blueprints).map(([id,[wave,tags,parts]])=>({id,wave,tags:tags.split(' '),intent:tags,parts,model:'assembly',
  limits:'Original simplified reference model. Relative dimensions and materials are illustrative.'}));
export function record(b){return {...b,camera:['orbit','dolly','tracking','perspective','macro'],motion:['rotation','floating','reveal'],
  lod:['silhouette','faces','surface-detail'],anchors:{center:[0,0,0],rim:[.85,0,0],north:[0,.77,0]},source:'experiments/phase15/fabrication.mjs'};}
const verticesBox=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
const boxFaces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]];
const swatch=(arr,k)=>'rgb('+arr.map(v=>Math.max(0,Math.min(255,Math.round(v*k)))).join(',')+')';
function facesOf(part,detail,variant){
  const {shape,size,at}=part,point=(v)=>v.map((x,j)=>at[j]+x*size[j]);
  if(shape==='box')return boxFaces.map(ids=>ids.map(i=>point(mul(verticesBox[i],.5))));
  const rings=[],faces=[], sides=part.sides??(shape==='rod'?8:18);
  if(shape==='rod'){
    const axis=unit(sub(part.end,at)), normal=unit(cross(axis,Math.abs(axis[1])<.9?axes[1]:axes[0])),up=cross(axis,normal);
    for(const origin of [at,part.end])rings.push(Array.from({length:sides},(_,i)=>add(origin,mul(add(mul(normal,Math.cos(tau*i/sides)),mul(up,Math.sin(tau*i/sides))),size[0]))));
  }else{
    const profile=part.profile??Array.from({length:11},(_,i)=>[-Math.cos(Math.PI*i/10),Math.max(.003,Math.sin(Math.PI*i/10))]);
    for(const [j,[y,r]] of profile.entries())rings.push(Array.from({length:sides},(_,i)=>{
      const a=tau*i/sides;
      const relief=shape==='grain'?1+.09*Math.sin(3*a+2*y)+.048*Math.cos(7*a+y*4)+detail*.018*Math.sin(i*13+j*7):1;
      return point([relief*r*Math.cos(a),y*relief,r*relief*Math.sin(a)]);
    }));
  }
  faces.push([...rings[0]].reverse(),rings.at(-1));
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<sides;i++){
    // Leave one broad window toward the front of the sample in section view.
    if(part.coating&&(variant==='section'?i>=Math.ceil(sides*.965)||i<=Math.floor(sides*.24):Math.sin(i*.37+j*.55)>.72))continue;
    const k=(i+1)%sides;
    faces.push([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]]);
  }
  return faces;
}
export function drawAssembly(b,e,ctx){
  const eye=ctx.camera, depth=toCamera(e.position,eye)[2],size=(e.radius??1)*e.scale;
  if(depth<=eye.near)return '';
  const px=eye.focal*size/depth,detail=smooth((px-45)/110);
  const a=(e.rotation??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const toWorld=([x,y,z])=>add(e.position,mul([c*x+s*z,y,c*z-s*x],size));
  const lighting=e.lightFrom?unit(sub(ctx.anchor(e.lightFrom),e.position)):unit([-.6,1,.78]),faces=[];
  for(const part of b.parts){
    const center=toWorld(part.shape==='rod'?mul(add(part.at,part.end),.5):part.at);
    for(const face of facesOf(part,detail,e.variant)){
      const polygon=face.map(toWorld),mid=mul(polygon.reduce(add,[0,0,0]),1/polygon.length);
      let normal=cross(sub(polygon[1],polygon[0]),sub(polygon[2],polygon[0]));
      if(len(normal)<1e-9)continue;
      normal=unit(normal);if(dot(normal,sub(mid,center))<0)normal=mul(normal,-1);
      if(dot(normal,sub(eye.pos,mid))<0)continue;
      const projected=projectPolygon(polygon,eye);if(projected.length<3)continue;
      const color=swatch(part.color,.43+.64*Math.max(0,dot(normal,lighting)));
      const d='M'+projected.map(v=>v.map(n).join(' ')).join('L')+'Z';
      faces.push([toCamera(mid,eye)[2],'<path d="'+d+'" fill="'+color+'" stroke="'+color+'" stroke-width=".58"/>']);
    }
  }
  return '<g opacity="'+n(e.opacity??1)+'">'+faces.sort((a,b)=>b[0]-a[0]).map(x=>x[1]).join('')+'</g>';
}

