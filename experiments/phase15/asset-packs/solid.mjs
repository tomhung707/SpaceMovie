import {add,sub,mul,dot,len,unit,cross,rad,project,toCamera,projectPolygon} from '../../phase14b/world-camera.mjs';
import {n,cell,random} from '../../phase14b/geometry.mjs';
export const colors={shell:'#d4d8cc',blue:'#6382ae',dark:'#33425c',iron:'#91a4ac',copper:'#ca8554',gold:'#e6af60',glass:'#64bac9',white:'#f4e8cc',red:'#dd6d59',rock:'#827986'};
export const turn=(p,a)=>[p[0]*Math.cos(a)+p[2]*Math.sin(a),p[1],p[2]*Math.cos(a)-p[0]*Math.sin(a)];
const tau=Math.PI*2;
const point=(x,y,z)=>[x,y,z];
const tinted=(hex,k)=>'#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*k))).toString(16).padStart(2,'0')).join('');
export function parts(){
  const faces=[],segments=[],spheres=[];
  function face(points,color){faces.push({points,color})}
  function line(a,b,color='#a3c9d0',width=.013){segments.push({a,b,color,width})}
  function box(center,size,color){
    const v=Array.from({length:8},(_,i)=>center.map((x,j)=>x+size[j]*((i>>j)&1? .5:-.5)));
    for(const idx of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])face(idx.map(i=>v[i]),color);
  }
  function loft(profile,center,color,axis='y',sides=16,roll=0){
    const xyz=(r,y,a)=>axis==='x'?[y,r*Math.cos(a),r*Math.sin(a)]:axis==='z'?[r*Math.sin(a),r*Math.cos(a),y]:[r*Math.sin(a),y,r*Math.cos(a)];
    const rings=profile.map(([y,r])=>Array.from({length:sides},(_,i)=>add(center,xyz(r,y,tau*i/sides+roll))));
    for(let i=1;i<rings.length;i++)for(let j=0;j<sides;j++){const k=(j+1)%sides;face([rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j]],color)}
    face(rings[0],color);face(rings.at(-1),color);
  }
  function ball(pos,r,color){spheres.push({pos,r,color})}
  function profile(points,z1,z2,color){
    const a=points.map(([x,y])=>[x,y,z1]),b=points.map(([x,y])=>[x,y,z2]);
    face(a,color);face(b,color);
    for(let i=0;i<a.length;i++){const j=(i+1)%a.length;face([a[i],a[j],b[j],b[i]],color)}
  }
  return {faces,segments,spheres,face,line,box,loft,ball,profile};
}
export function solids(e,ctx,model,detail){
 const camera=ctx.camera,radial=(e.radius??1)*(e.scale??1),depth=toCamera(e.position,camera)[2];
 if(depth<=camera.near)return '';
 const theta=rad(e.rotation??0), world=v=>add(e.position,mul(turn(v,theta),radial)),draw=[];
 const light=e.lightFrom?unit(sub(ctx.anchor(e.lightFrom),e.position)):unit([-.72,.73,.57]);
 for(const f of model.faces){
   if(f.points.length<3)continue;
   const pts=f.points.map(world),projected=projectPolygon(pts,camera);if(projected.length<3)continue;
   let normal=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));if(len(normal)<1e-8)continue;
   normal=unit(normal);
   const mid=mul(pts.reduce(add,[0,0,0]),1/pts.length);
   if(dot(normal,sub(camera.pos,mid))<0)normal=mul(normal,-1);
   const k=.53+.56*Math.max(0,dot(normal,light)),tone=tinted(f.color,k);
   const d='M'+projected.map(p=>p.map(n).join(' ')).join('L')+'Z';
   draw.push({z:toCamera(mid,camera)[2],s:'<path d="'+d+'" fill="'+tone+'" stroke="'+tone+'" stroke-width=".55" stroke-linejoin="round"/>'});
 }
 for(const s of model.segments){
   const a=world(s.a),b=world(s.b),pa=project(a,camera),pb=project(b,camera);if(!pa||!pb)continue;
   const z=(toCamera(a,camera)[2]+toCamera(b,camera)[2])*.5;
   draw.push({z:z-.004*radial,s:'<path d="M'+pa.map(n).join(' ')+'L'+pb.map(n).join(' ')+'" fill="none" stroke="'+s.color+'" stroke-linecap="round" stroke-width="'+n(Math.max(.52,s.width*radial*camera.focal/z))+'"/>'});
 }
 for(const s of model.spheres){
   const p=world(s.pos),xy=project(p,camera);if(!xy)continue;
   const z=toCamera(p,camera)[2],r=s.r*radial*camera.focal/z;
   draw.push({z:z-s.r*radial*.4,s:cell(...xy,r,tinted(s.color,.78))+cell(xy[0]-.12*r,xy[1]-.15*r,.82*r,s.color)+cell(xy[0]-.36*r,xy[1]-.4*r,.24*r,tinted(s.color,1.24),.76)});
 }
 return '<g opacity="'+n(e.opacity??1)+'">'+draw.sort((a,b)=>b.z-a.z).map(x=>x.s).join('')+'</g>';
}
export function buildPack(designs,wave,source,limits){
 const records=Object.entries(designs).map(([id,[tags]])=>({id,wave,tags:tags.split(' '),intent:tags,model:'authored assembly',source,
   camera:['orbit','tracking','dolly','perspective','macro'],motion:['rotation','tracking','reveal'],lod:['assembly silhouette','part joints and surface fittings'],
   anchors:{center:[0,0,0],north:[0,.8,0],rim:[.9,0,0]},limits}));
 const draw=(e,ctx)=>{
   const design=designs[e.asset];if(!design)return null;
   const depth=toCamera(e.position,ctx.camera)[2];if(depth<=ctx.camera.near)return '';
   const px=(e.radius??1)*(e.scale??1)*ctx.camera.focal/depth;
   const model=parts();design[1](model,e.phase??0,px>=40,px>=90);
   return solids(e,ctx,model);
 };
 return {records,draw};
}
export function lattice(m,base,w,h,color){
  const [x,y,z]=base;
  for(let i=0;i<4;i++){const a=y+i*h/4,b=y+(i+1)*h/4;
    m.line([x-w,a,z],[x+w,b,z],color,.024);m.line([x+w,a,z],[x-w,b,z],color,.024);
    m.line([x-w,a,z],[x+w,a,z],color,.024)}
  for(const side of [-1,1])m.line([x+side*w,y,z],[x+side*w,y+h,z],color,.046);
}
export function axle(m,x,y,z,r,dir='z'){
 m.loft([[-.075,r*.88],[-.054,r],[.054,r],[.075,r*.88]],[x,y,z],'#38465a',dir,16);
 m.loft([[-.081,r*.47],[.081,r*.47]],[x,y,z],'#9faab0',dir,10);
}
export function cells(m,pos,w,h,detail=true){
 const [x,y,z]=pos;m.box(pos,[w,h,.045],colors.blue);
 if(detail){for(let i=1;i<7;i++)m.line([x-w/2+w*i/7,y-h/2,z+.026],[x-w/2+w*i/7,y+h/2,z+.026],'#a0c0ce',.009);
  for(let i=1;i<4;i++)m.line([x-w/2,y-h/2+h*i/4,z+.026],[x+w/2,y-h/2+h*i/4,z+.026],'#8eafc5',.009)}
}
export function dish(m,pos,r,detail,axis='y'){
 const fn=(x,y,z)=>axis==='x'?[y,x,z]:[x,y,z];
 const t=v=>add(pos,fn(...v));
 const rings=[.16,.47,.75,1].map(k=>Array.from({length:16},(_,i)=>t([r*k*Math.cos(i*tau/16),r*.38*k*k,r*k*Math.sin(i*tau/16)])));
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<16;i++){const k=(i+1)%16;m.face([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]],i%4===0?'#99b0bd':'#c5d3d3')}
 for(let i=0;i<3;i++)m.line(rings.at(-1)[i*5],t([0,r*.68,0]),colors.dark,.021);
 m.ball(t([0,r*.66,0]),r*.085,colors.gold);
}

