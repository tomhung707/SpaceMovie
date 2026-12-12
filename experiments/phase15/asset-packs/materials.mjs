import {colors as c,buildPack} from './solid.mjs';
import {random} from '../../phase14b/geometry.mjs';
const ice='#caf0ef',frost='#7cb4cb',carbon='#647280',ox='#df8068',hyd='#e5e2d6';
const molecule=(m,positions,bonds)=>{
 for(const [a,b,weight] of bonds)m.line(positions[a][0],positions[b][0],c.iron,weight??.065);
 for(const [p,r,col] of positions)m.ball(p,r,col);
};
function clast(m,scale,seed,colors){
 const rng=random(seed),rings=[];
 for(const [y,rad] of [[-.75,.47],[-.31,.87],[.23,.91],[.69,.43]]){
  rings.push(Array.from({length:9},(_,i)=>{const a=i*Math.PI*2/9+(rng()-.5)*.14,k=rad*(.78+rng()*.26);
   return [scale[0]*k*Math.sin(a),scale[1]*(y+(rng()-.5)*.21),scale[2]*k*Math.cos(a)]}))
 }
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<9;i++){const n=(i+1)%9;m.face([rings[j][i],rings[j+1][i],rings[j+1][n]],colors[Math.floor(rng()*colors.length)]);m.face([rings[j][i],rings[j+1][n],rings[j][n]],colors[Math.floor(rng()*colors.length)])}
 m.face(rings[0],colors[0]);m.face(rings.at(-1),colors.at(-1));
}
const samples={
 'basalt-chip':['basalt chip rock dark vesicles mafic stone',(m,t,d)=>{
   clast(m,[1.03,.76,.83],332,['#596475','#727881','#56606a','#848783']);
   if(d){for(let i=0;i<10;i++){const a=i*2.39;m.ball([.63*Math.cos(a),.16*Math.sin(i*1.51),.55*Math.sin(a)],.04+(i%3)*.019,'#373f50')}}
 }],
 'pumice-fragment':['pumice foam vesicles volcanic porous',(m,t,d)=>{
   clast(m,[.82,.78,.85],189,['#d3ba98','#d5b798','#b9a48f']);
   for(let i=0;i<(d?32:13);i++){const y=-.45+(i%6)*.17,a=i*2.41;
     m.ball([(.62-.25*Math.abs(y))*Math.cos(a),y,(.62-.25*Math.abs(y))*Math.sin(a)],.10-(i%4)*.014,'#837268')}
 }],
 'chondrule-cutaway':['chondrite meteorite cut sample embedded spherical chondrules',(m,t,d)=>{
   m.profile([[-.83,-.4],[-.6,.55],[-.11,.73],[.72,.46],[.84,-.37],[.43,-.64]],-.28,.22,'#79665b');
   const rng=random(189);for(let i=0;i<(d?42:15);i++){const x=(rng()-.5)*1.3,y=(rng()-.5)*.84,r=.036+rng()*.065;
    m.loft([[0,r],[.012,r]],[x,y,.224],'#c0a78b','z',12);if(i%3===0)m.line([x-r*.5,y,.243],[x+r*.5,y+r*.3,.243],c.dark,.02)}
 }],
 'quartz-prism':['quartz crystal six sided mineral termination',(m,t,d)=>{
   for(const [x,z,h,r] of [[0,0,1.2,.34],[-.42,.13,.75,.24],[.38,.24,.69,.21],[.18,-.37,.86,.18]]){
    m.loft([[-.52,r*.87],[h*.28,r],[h*.66,.03]],[x,0,z],iColor(x),'y',6,.17)}
 }],
 'halite-cleavage':['halite rock salt cubic mineral cleavage stepped facets',(m,t,d)=>{
   for(const [x,y,z,r] of [[-.27,-.18,0,.78],[.32,-.24,.24,.66],[.22,.25,-.10,.69],[-.38,.20,-.23,.51]]){
    m.box([x,y,z],[r,r,r],x>0?'#d3beb1':'#c1d6d1');
    if(d)m.line([x-r/2,y+r/2,z+r/2],[x+r/2,y+r/2,z+r/2],c.white,.018)}
 }],
 'snow-dendrite':['ice snow hexagonal crystal branched dendrite',(m,t,d)=>{
   for(let i=0;i<6;i++){const a=i*Math.PI/3,dir=[Math.cos(a),Math.sin(a),0];
    const at=(r,k=0)=>[dir[0]*r-dir[1]*k,dir[1]*r+dir[0]*k,0];
    m.line([0,0,0],at(.91),ice,.061);
    for(const r of [.29,.52,.73])for(const side of [-1,1])m.line(at(r),at(r+.12,side*(.27-.19*r)),frost,.035)}
   m.loft([[-.025,.13],[.025,.13]],[0,0,0],ice,'z',6);
 }],
 'ice-platelet':['ice hexagonal plate layered steps basal face',(m,t,d)=>{
   for(let i=0;i<4;i++)m.loft([[-.025,.78-i*.11],[.025,.78-i*.11]],[i*.034,i*.049,0],i%2?ice:frost,'y',6,.25);
   if(d)for(let i=0;i<6;i++){const a=i*Math.PI/3+.25;m.line([0,.178,0],[.45*Math.sin(a),.178,.45*Math.cos(a)],c.white,.018)}
 }],
 'liquid-droplet':['water droplet suspended surface tension liquid',(m,t,d)=>{
   m.loft([[-.78,.04],[-.68,.29],[-.43,.50],[-.1,.57],[.21,.48],[.45,.30],[.69,.11],[.86,.025]],[0,0,0],frost,'y',26);
   if(d)m.line([-.3,.05,.42],[-.19,.28,.37],ice,.045);
 }],
 'water-molecule':['water molecule bent oxygen hydrogen H2O ball and stick',(m,t,d)=>{
   const a=52.25*Math.PI/180;const h=[.72*Math.sin(a),.72*Math.cos(a)-.13,0];
   molecule(m,[[[0,-.13,0],.34,ox],[h,.225,hyd],[[-h[0],h[1],0],.225,hyd]],[[0,1],[0,2]]);
 }],
 'carbon-dioxide-molecule':['carbon dioxide molecule linear OCO CO2',(m,t,d)=>{
   molecule(m,[[[-.7,0,0],.26,ox],[[0,0,0],.24,carbon],[[.7,0,0],.26,ox]],[]);
   for(const side of [-1,1])for(const y of [-.046,.046])m.line([0,y,0],[side*.7,y,0],c.iron,.035);
 }],
 'ozone-molecule':['ozone three oxygen atoms bent atmosphere O3',(m,t,d)=>{
   molecule(m,[[[0,.27,0],.24,ox],[[-.65,-.12,0],.24,ox],[[.65,-.12,0],.24,ox]],[[0,1],[0,2]]);
 }],
 'methane-molecule':['methane tetrahedral carbon hydrogen CH4',(m,t,d)=>{
   const pos=[[[0,0,0],.28,carbon],...[[1,1,1],[-1,1,-1],[1,-1,-1],[-1,-1,1]].map(v=>[v.map(x=>x*.45),.17,hyd])];
   molecule(m,pos,[[0,1],[0,2],[0,3],[0,4]]);
 }],
 'sodium-chloride-lattice':['sodium chloride salt crystal ionic lattice alternating sites',(m,t,d)=>{
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++){const p=[(i-1)*.47,(j-1)*.47,(k-1)*.47],even=(i+j+k)%2===0;
    m.ball(p,even?.16:.115,even?'#8bb7a2':'#c39ad6');for(let ax=0;ax<3;ax++)if([i,j,k][ax]<2){const next=[...p];next[ax]+=.47;m.line(p,next,c.iron,.027)}}
 }],
 'graphite-sheets':['graphite layered hexagonal carbon lattice',(m,t,d)=>{
   for(let l=0;l<3;l++)for(let row=0;row<2;row++)for(let col=0;col<2;col++){
    const x=(col-.5)*.53+(row-.5)*.26,z=(row-.5)*.45,y=(l-1)*.28;
    const points=Array.from({length:6},(_,i)=>[x+.3*Math.sin(i*Math.PI/3),y,z+.3*Math.cos(i*Math.PI/3)]);
    for(let i=0;i<6;i++){m.line(points[i],points[(i+1)%6],c.iron,.032);m.ball(points[i],.06,carbon)}}
 }],
 'silicate-tetrahedron':['silicate silicon oxygen mineral tetrahedral unit',(m,t,d)=>{
   const corners=[[.47,.43,.45],[-.47,.43,-.45],[-.47,-.43,.45],[.47,-.43,-.45]];
   for(const v of corners){m.line([0,0,0],v,c.gold,.06);m.ball(v,.17,ox)}
   for(let a=0;a<4;a++)for(let b=a+1;b<4;b++)m.line(corners[a],corners[b],c.iron,.02);
   m.ball([0,0,0],.22,c.gold);
 }],
 'water-ice-network':['water ice hydrogen bond open network oxygen atoms',(m,t,d)=>{
   const ring=Array.from({length:6},(_,i)=>[.57*Math.cos(i*Math.PI/3),(i%2-.5)*.22,.57*Math.sin(i*Math.PI/3)]);
   for(let i=0;i<6;i++){const a=ring[i],b=ring[(i+1)%6],h=a.map((x,j)=>.68*x+.32*b[j]);m.ball(a,.13,ox);m.line(a,h,c.iron,.046);m.ball(h,.074,hyd);
    for(let j=4;j<9;j+=2)m.line(a.map((x,k)=>x+(b[k]-x)*j/10),a.map((x,k)=>x+(b[k]-x)*(j+1)/10),frost,.017)}
 }],
 'meteorite-widmanstatten-section':['iron meteorite interleaved lamellae etched metal structure',(m,t,d)=>{
   m.profile([[-.8,-.58],[-.7,.51],[-.31,.68],[.78,.53],[.72,-.6]],-.22,.20,'#9c9793');
   for(let i=0;i<7;i++){const y=-.40+i*.13;m.line([-.68,y,.207],[.65,y+.16,.207],i%2?c.shell:c.dark,.041)}
   for(let i=0;i<7;i++){const x=-.65+i*.20;m.line([x,-.47,.212],[x+.21,.44,.212],c.iron,.024)}
 }],
};
function iColor(x){return x<0?'#91b8ce':x>0?'#b7cdd5':'#d5ded7'}
export const {records:materialRecords,draw:drawMaterial}=buildPack(samples,'H','experiments/phase15/asset-packs/materials.mjs',
 'Illustrative morphology and ball-and-stick connectivity. Atomic sizes, bond lengths, mineral color, porosity and aggregate dimensions are not measurements.');

