import {add,sub,cross,dot,mul,unit,projectPolygon,toCamera,smooth} from '../phase14b/world-camera.mjs';
import {n} from '../phase14b/geometry.mjs';

const sq=x=>x*x, bell=x=>Math.exp(-x*x), length=Math.hypot;
const rugged=(x,z)=>Math.sin(x*15+z*3)*Math.cos(z*12-x)*.018+Math.sin(z*24+x*7)*.011;
const terrain={
 'barchan-dunes':['C','dune wind crescent sand',[208,145,94],(x,z)=>.31*bell((z+.38*Math.cos(x*3.2))*5)*bell(x*1.3)+.13*bell((z-.68+.19*Math.cos(x*4))*7)],
 'yardang-field':['C','wind erosion ridges mars',[190,122,89],(x,z)=>.36*Math.max(0,Math.cos(x*11+z*1.4))**3*bell(z*1.18)],
 'shield-volcano':['C','volcano caldera shield',[165,114,104],(x,z)=>{const r=length(x,z);return .64*bell(r*1.9)-.26*bell(r*8)}],
 'impact-basin':['C','crater impact rim ejecta',[162,151,141],(x,z)=>{const r=length(x,z);return .23*bell((r-.62)*10)-.23*bell(r*2.4)+.15*bell(r*9)}],
 'ocean-swell':['C','ocean water waves',[63,153,181],(x,z,t)=>.105*Math.sin(z*9+x*1.5-t*5)+.055*Math.cos(x*7+z*1.8+t*3)],
 'ice-penitentes':['C','ice snow pinnacles sublimation',[166,207,218],(x,z)=>.59*Math.max(0,1-length(Math.sin(8*x+z),Math.sin(7*z+x))*.86)**2],
 'rift-escarpment':['C','rift fault scarp rock',[181,140,119],(x,z)=>.22*Math.tanh((x+.19*Math.sin(z*5))*9)-.11*Math.tanh((x-.68)*10)],
 'polygonal-ground':['C','periglacial ground fracture polygon',[166,170,172],(x,z)=>{let first=9,second=9;for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const d=sq(x-i*.43-.12*Math.sin(i+7*j))+sq(z-j*.43-.1*Math.cos(5*i-j));if(d<first){second=first;first=d}else second=Math.min(second,d)}return .13*Math.tanh((second-first)*26)}],
 'lava-channel':['C','lava flow channel volcanic',[161,76,59],(x,z)=>{const d=x-.27*Math.sin(z*3.8);return -.16*bell(d*7)+.17*bell((Math.abs(d)-.25)*13)}],
 'alluvial-fan':['C','sediment fan fluvial delta',[191,150,108],(x,z)=>{const span=.13+(z+1)*.48;return .27*bell(x/span)*(1-(z+1)*.32)+.059*bell(x/span)*Math.cos(12*x/span)}],
 'folded-strata':['H','geology strata folded cross-section',[196,151,112],(x,z)=>.25*Math.sin(5*x+2*z)+.12*Math.sin(z*6+x)],
 'basalt-columns':['H','basalt rock cooling column',[125,137,152],(x,z)=>{const j=Math.round(z*4.5),i=Math.round(x*4.4-(j%2)*.46);return .11*Math.cos(i*1.6+j)+.09*j}],
};
export const landRecords=Object.entries(terrain).map(([id,[wave,tags]])=>({id,wave,tags:tags.split(' '),intent:tags.split(' ').join(' · '),model:'relief',
  camera:['orbit','dolly','tracking','perspective'],motion:['rotation','floating','reveal'],lod:['relief','surface-grain'],anchors:{center:[0,0,0],rim:[.9,0,0],north:[0,.23,-.86]},
  limits:'Schematic local landform; topography, vertical relief and materials are illustrative, not a survey of a named site.',source:'experiments/phase15/landforms.mjs'}));
const light=unit([-.8,1,.48]),tint=(v,k)=>'rgb('+v.map(n=>Math.max(0,Math.min(255,Math.round(n*k)))).join(',')+')';
export function drawLand(e,ctx){
  const recipe=terrain[e.asset];if(!recipe)return null;
  const [, ,color,height]=recipe,eye=ctx.camera,rad=(e.radius??1)*e.scale;
  const depth=toCamera(e.position,eye)[2];if(depth<=eye.near)return '';
  const px=eye.focal*rad/depth,grain=smooth((px-56)/90);
  const a=(e.rotation??0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const N=18, vertices=[],faces=[];
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const x=2*i/N-1,z=2*j/N-1;
    const y=height(x,z,e.phase??0)+grain*rugged(x,z);
    vertices.push(add(e.position,mul([1.09*x*c+z*s,y,z*c-x*1.09*s],rad)));
  }
  const face=(points,side=false)=>{
    const normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    const middle=mul(points.reduce(add,[0,0,0]),1/points.length), poly=projectPolygon(points,eye);
    if(poly.length<3||dot(normal,sub(eye.pos,middle))<0)return;
    const strata=e.asset==='folded-strata'? .09*Math.sin((middle[1]-e.position[1])*40/rad):0;
    const k=(side?.38:.52)+Math.max(0,dot(normal,light))*.49+strata;
    faces.push([toCamera(middle,eye)[2],'<path d="M'+poly.map(v=>v.map(n).join(' ')).join('L')+'Z" fill="'+tint(color,k)+'" stroke="'+tint(color,k)+'" stroke-width=".68"/>']);
  };
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const k=j*(N+1)+i,A=vertices[k],B=vertices[k+1],C=vertices[k+N+1],D=vertices[k+N+2];
    face([A,C,D]);face([A,D,B]);
    const edge=(p,q)=>face([p,q,[q[0],e.position[1]-.48*rad,q[2]],[p[0],e.position[1]-.48*rad,p[2]]],true);
    if(!j)edge(A,B);if(j===N-1)edge(D,C);if(!i)edge(C,A);if(i===N-1)edge(B,D);
  }
  return '<g opacity="'+n(e.opacity??1)+'">'+faces.sort((a,b)=>b[0]-a[0]).map(f=>f[1]).join('')+'</g>';
}

