import {add, sub, mul, dot, len, unit, project, toCamera, sphere, rad, smooth} from '../../phase14b/world-camera.mjs';
import {cell,n,random} from '../../phase14b/geometry.mjs';

const surfaces = {
  'mars-globe':['Mars rocky iron dust polar cap canyon volcano','rust',['#b9573d','#e69362','#5e4248']],
  'mercury-globe':['Mercury crater basin rays scarp','basin',['#938c86','#ccc2a8','#575665']],
  'venus-cloud-globe':['Venus sulfuric cloud sweeping atmosphere','cloud',['#e8b278','#ffdc9e','#b97a48']],
  'jupiter-cloud-globe':['Jupiter cloud belts vortex atmosphere','vortex',['#dba474','#f6d8a4','#ad705a']],
  'uranus-globe':['Uranus ice giant polar hood atmospheric haze','hood',['#9cd8d3','#d4eddb','#69a8ba']],
  'neptune-globe':['Neptune ice giant wind high cirrus','cirrus',['#72a2d3','#c2dbea','#537db2']],
  'pluto-globe':['Pluto dwarf planet bright plains heart terrain','heart',['#d4b394','#f0dfc5','#805c55']],
  'ceres-globe':['Ceres dwarf planet bright salts deposits basin','salt',['#85848c','#e6e2ce','#585664']],
  'io-globe':['Io volcanic caldera sulfur lava lakes','caldera',['#d6ba6e','#f2df97','#864f40']],
  'europa-globe':['Europa ice lineae brown fractures','lineae',['#d7c3a5','#efe2c6','#935e4c']],
  'ganymede-globe':['Ganymede moon grooved terrain ice','groove',['#afa391','#d2cbb7','#786b65']],
  'callisto-globe':['Callisto multi ring basin old craters ice','multi-ring',['#776c6c','#b6a798','#464956']],
  'enceladus-globe':['Enceladus icy south polar tiger stripe fissures','stripes',['#bad6db','#f0eee1','#6f9aaf']],
  'titan-globe':['Titan moon methane orange atmospheric haze','haze',['#ce994c','#f1cf85','#996a40']],
  'iapetus-globe':['Iapetus two tone albedo equatorial ridge','ridge',['#d2cbbb','#e8dfcc','#504740']],
  'mimas-globe':['Mimas Herschel crater central peak moon','peak',['#abaeb6','#e6deda','#687084']],
};
export const globeRecords=Object.entries(surfaces).map(([id,[tags,feature]])=>({
  id,wave:'A',category:'solar-system',tags:tags.toLowerCase().split(' '),intent:tags,model:'spherical relief',
  camera:['orbit','dolly','tracking','perspective','macro'],motion:['rotation','floating','reveal'],
  lod:['limb','major terrain','surface grains'],anchors:{center:[0,0,0],north:[0,1,0],rim:[1,0,0]},
  limits:'Original schematic cartography based on distinguishing morphology. Features, orientation, colors and relief are qualitative.',
  source:'experiments/phase15/asset-packs/globes.mjs',feature
}));
const locations=new Map();
function terrainFor(id){
  if(locations.has(id))return locations.get(id);
  const rng=random([...id].reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)>>>0,295));
  const patches=Array.from({length:115},()=>({lat:Math.asin(2*rng()-1)*180/Math.PI,lon:rng()*360,
    size:2.5+rng()**2*16,aspect:.5+rng(),bend:rng()*5,noise:rng()}));
  locations.set(id,patches);return patches;
}
const path=ps=>'M'+ps.map(p=>p.map(n).join(' ')).join('L');
export function drawGlobe(e,ctx){
  const item=surfaces[e.asset];if(!item)return null;
  const [,kind,[base,hi,lo]]=item,c=ctx.camera,r=(e.radius??1)*(e.scale??1),origin=e.position;
  const center=project(origin,c);if(!center)return '';
  const distance=len(sub(c.pos,origin));if(distance<=r*1.01)return '';
  const depth=toCamera(origin,c)[2], size=Math.min(1200,c.focal*r/Math.sqrt(Math.max(.02,depth*depth-r*r)));
  const view=unit(sub(c.pos,origin)),light=e.lightFrom?unit(sub(ctx.anchor(e.lightFrom),origin)):unit([-.63,.60,.65]);
  const spin=(e.rotation??0)+(e.spin??0), id='pg-'+ctx.scene.id+'-'+e.id;
  const [cx,cy]=center, detail=smooth((size-19)/34), fine=smooth((size-58)/76);
  const parts=[];
  const surf=(lat,lon)=>sphere(lat,lon+spin);
  function at(v){return dot(v,view)>r/distance ? project(add(origin,mul(v,r)),c):null}
  function curve(points,tint,w,alpha=1){
    let d='',before=false;
    for(const [lat,lon] of points){const p=at(surf(lat,lon));if(p)d+=(before?'L':'M')+p.map(n).join(' ');before=!!p}
    if(d.includes('L'))parts.push('<path d="'+d+'" fill="none" stroke="'+tint+'" stroke-width="'+n(w)+'" stroke-linecap="round" opacity="'+n(alpha)+'"/>');
  }
  function feature(lat,lon,rx,ry,color,wobble=.13,alpha=1){
    const v=surf(lat,lon);if(dot(v,view)<r/distance-.2)return;
    const pts=[];
    for(let k=0;k<30;k++){
      const a=k*Math.PI/15,h=1+wobble*(Math.sin(3*a+lat)+.6*Math.sin(5*a+lon));
      const p=at(surf(Math.min(89.96,Math.max(-89.96,lat+ry*h*Math.sin(a))),lon+rx*h*Math.cos(a)/Math.max(.24,Math.cos(rad(lat)))));
      if(p)pts.push(p);
    }
    if(pts.length>2)parts.push('<path d="'+path(pts)+'Z" fill="'+color+'" opacity="'+n(alpha)+'"/>');
  }
  const samples=terrainFor(e.asset);
  const belt=(latitude,amplitude,frequency,width,color,alpha,phase=0)=>curve(Array.from({length:102},(_,i)=>[latitude+amplitude*Math.sin(i/101*Math.PI*2*frequency+phase),i/101*360-180]),color,width,alpha);
  const crater=(lat,lon,sz,alpha)=>{
    feature(lat,lon,sz,sz*.87,hi,.08,alpha);feature(lat+.15*sz,lon-.10*sz,sz*.81,sz*.67,lo,.075,alpha*.95);
  };
  if(['vortex','cloud','hood','cirrus','haze'].includes(kind)){
    const count={vortex:17,cloud:13,hood:5,cirrus:7,haze:6}[kind];
    for(let i=0;i<count;i++){
      const latitude=-68+i*136/(count-1);
      const amp=kind==='cloud'?6+3*Math.sin(i):kind==='vortex'?2.4:1.5;
      belt(latitude,amp,kind==='cloud'?1:3,Math.max(.7,size*(kind==='vortex'?.064:.049)),i%3===0?lo:hi,
        (kind==='hood'||kind==='haze'?.16:.44)*detail,i*.83+(kind==='cloud'?Math.sin(latitude/30):0));
    }
    if(kind==='vortex'){
      feature(-18,10,18,8,'#bd624d',.02);feature(-17.5,11,11,4,hi,.06,.47);
      for(let i=0;i<7;i++)feature(-31,30+i*27,4.4,2.1,hi,.09,.8*detail);
    }else if(kind==='hood')for(let i=0;i<7;i++)belt(43+i*5,1.4,2,Math.max(1,size*.086),hi,.18*detail,i*.5);
    else if(kind==='cirrus')for(let i=0;i<9;i++)curve(Array.from({length:22},(_,j)=>[-33+i*8+2*Math.sin(j/6),-37+j*2+i*17]),hi,Math.max(.8,size*.021),.56*detail);
    else if(kind==='cloud')for(let i=0;i<7;i++)curve(Array.from({length:57},(_,j)=>[-47+j*1.7,-62+i*17+32*Math.cos((j-27)/22)]),lo,Math.max(.8,size*.015),.33*detail);
    else if(kind==='haze')feature(53,0,135,21,lo,.04,.19);
  }else{
    for(let i=0;i<samples.length;i++){
      const s=samples[i],alpha=(i<37?detail:fine)*(.20+s.noise*.28);if(alpha<=.001)continue;
      if(['caldera','multi-ring','peak','salt','basin'].includes(kind))crater(s.lat,s.lon,s.size*(i<37?.69:.31),alpha);
      else feature(s.lat,s.lon,s.size*s.aspect,s.size*.54,i%4===0?hi:lo,.25,alpha);
    }
    if(kind==='rust'){
      for(let i=0;i<6;i++)feature(-23+i*3,-25+i*11,18,5.4,lo,.38,.61);
      feature(84,15,125,11,hi,.14);feature(-84,10,110,9,hi,.16);
      curve(Array.from({length:44},(_,i)=>[-11+Math.sin(i*.34)*1.15,-51+i*1.55]),lo,Math.max(.7,size*.024),detail);
    }else if(kind==='lineae'||kind==='groove'||kind==='stripes'){
      const count=kind==='lineae'?24:kind==='groove'?32:6;
      for(let i=0;i<count;i++){
        const span=kind==='stripes'?35:kind==='groove'?47:130;
        const lat=kind==='stripes'?-65+i*3:kind==='groove'? -36+Math.floor(i/8)*18+(i%8)*1.45:-61+i*5;
        const lon=kind==='groove'?-67+Math.floor(i/8)*39:kind==='stripes'?-23: -177+(i*73)%360;
        curve(Array.from({length:36},(_,j)=>[lat+(kind==='stripes'?3:8)*Math.sin(j/12+i*.41)+j*(i%2?.17:-.19),lon+span*j/35]),
          i%4===0?hi:lo,Math.max(.62,size*(kind==='lineae'?.009:.012)),detail*.78);
      }
    }else if(kind==='heart'){
      feature(11,-9,23,23,hi,.16);feature(17,14,17,16,hi,.10);feature(-2,0,13,13,hi,.08);
    }else if(kind==='salt'){crater(15,13,14,.78);feature(15,13,3.5,2.6,hi);feature(17,19,2.3,2.3,hi)}
    else if(kind==='ridge'){
      feature(4,-39,73,66,lo,.14,.96);for(let i=0;i<3;i++)belt(-1.1+i*.75,.7,4,size*.013,hi,.46*detail);
    }else if(kind==='peak'){crater(12,9,29,.92);feature(10,11,4,5,hi,.09)}
    else if(kind==='multi-ring'||kind==='basin'){
      const rings=kind==='multi-ring'?7:3;
      for(let j=0;j<rings;j++)curve(Array.from({length:85},(_,i)=>[18+(8+j*3.2)*Math.sin(i*Math.PI/42),5+(11+j*4.8)*Math.cos(i*Math.PI/42)]),hi,Math.max(.6,size*.009),detail*.62);
      if(kind==='basin')for(let j=0;j<15;j++)curve([[18,5],[18+21*Math.sin(j),5+26*Math.cos(j)]],hi,size*.009,detail*.32);
    }else if(kind==='caldera')for(let j=0;j<17;j++){const p=samples[j];feature(p.lat,p.lon,7,5,lo,.26);feature(p.lat,p.lon,4.3,3,'#4e4440',.19)}
  }
  const sx=.5+.48*dot(light,c.right),sy=.5-.48*dot(light,c.up);
  const rim=kind==='haze'?.07:kind==='cloud'||kind==='hood'?.038:.012;
  return '<g opacity="'+n(e.opacity??1)+'"><defs><radialGradient id="'+id+'-shade" cx="'+n(sx)+'" cy="'+n(sy)+'" r=".87"><stop stop-color="#fff0cc" stop-opacity=".20"/><stop offset=".50" stop-color="#101528" stop-opacity=".04"/><stop offset=".78" stop-color="#0f1727" stop-opacity=".66"/><stop offset="1" stop-color="#070d1a" stop-opacity=".93"/></radialGradient><clipPath id="'+id+'-clip"><circle cx="'+n(cx)+'" cy="'+n(cy)+'" r="'+n(size)+'"/></clipPath></defs>'+
    cell(cx,cy,size*(1+rim),hi,.26)+cell(cx,cy,size,base)+'<g clip-path="url(#'+id+'-clip)">'+parts.join('')+'</g>'+cell(cx,cy,size,'url(#'+id+'-shade)')+'</g>';
}

