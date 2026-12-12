import {colors as c,buildPack} from './solid.mjs';
const tau=2*Math.PI;
function trace(m,points,shade,width=.022){
 for(let i=1;i<points.length;i++)m.line(points[i-1],points[i],shade,width);
}
function arrow(m,a,b,shade,width=.034){
 m.line(a,b,shade,width);const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
 m.line(b,[b[0]-.16*dx/l-.08*dy/l,b[1]-.16*dy/l+.08*dx/l,b[2]],shade,width);
 m.line(b,[b[0]-.16*dx/l+.08*dy/l,b[1]-.16*dy/l-.08*dx/l,b[2]],shade,width);
}
function sample(n,fn){return Array.from({length:n},(_,i)=>fn(i/(n-1)))}
const plate=(m,y,col=c.glass)=>m.box([0,y,0],[1.78,.055,.65],col);
const physics={
 'ray-reflection':['optics light ray reflection mirror equal angles',(m,t,d)=>{
   plate(m,-.21,c.shell);const y=-.17;
   trace(m,[[-.87,.64,0],[0,y,0],[.87,.64,0]],c.gold,.036);m.line([0,y,0],[0,.68,0],c.iron,.013);
   const u=t*2;m.ball(u<=1?[-.87+.87*u,.64-.81*u,0]:[.87*(u-1),y+.81*(u-1),0],.061,c.white);
 }],
 'ray-refraction':['optics refraction interface Snell law slower medium',(m,t,d)=>{
   plate(m,0);const theta=Math.asin(Math.sin(Math.PI/4)/1.33);
   const end=[.86*Math.tan(theta),-.86,0];trace(m,[[-.82,.82,0],[0,0,0],end],c.gold,.033);
   m.line([0,-.8,0],[0,.8,0],c.iron,.013);const u=t*2;
   m.ball(u<=1?[-.82+.82*u,.82-.82*u,0]:end.map(v=>v*(u-1)),.054,c.white);
 }],
 'total-internal-reflection':['total internal reflection ray boundary denser medium',(m,t,d)=>{
   plate(m,.30);trace(m,[[-.92,-.25,0],[0,.265,0],[.92,-.25,0]],c.gold,.035);m.line([0,-.6,0],[0,.44,0],c.iron,.013);
   for(let i=0;i<14;i++){const x=-.84+i*.127;m.line([x,-.34,-.2],[x+.07,-.44,-.2],c.blue,.021)}
   const u=t*2;m.ball([-.92+u*.92,u<1?-.25+.515*u:.265-.515*(u-1),0],.054,c.white);
 }],
 'prism-spectrum':['triangular prism optical dispersion rays spectrum',(m,t,d)=>{
   m.profile([[-.41,-.38],[.36,-.38],[.02,.54]],-.2,.2,c.glass);
   trace(m,[[-.95,.32,0],[-.17,.16,.21],[.22,.12,.21]],c.white,.033);
   ['#ed8a78','#f8bd73','#f6d77b','#94cb98','#78c5d9','#9b9ddf'].forEach((col,i)=>m.line([.20,.13-i*.004,.213],[.96,.08-i*.08,.213],col,.026));
 }],
 'converging-lens-rays':['convex lens optics paraxial focus ray bundle',(m,t,d)=>{
   m.loft([[-.095,.03],[-.07,.36],[0,.64],[.07,.36],[.095,.03]],[0,0,0],c.glass,'x',24);
   for(const h of [-.38,0,.38])trace(m,[[-.92,h,.05],[0,h,.05],[.69,0,.05],[.97,-.4*h,.05]],c.gold,.023);
   m.ball([.69,0,.05],.059,c.white);
 }],
 'diffraction-slits':['double slit wavefront interference coherent light',(m,t,d)=>{
   for(const [y,h] of [[-.61,.36],[0,.53],[.61,.36]])m.box([-.30,y,0],[.055,h,.5],c.iron);
   for(const y of [-.35,.35])for(let i=0;i<4;i++){const r=.11+((i/4+t*.35)%1)*.75;
     trace(m,sample(26,u=>[-.25+r*Math.cos((u-.5)*2.33),y+r*Math.sin((u-.5)*2.33),.10]),c.glass,.019)}
   for(let i=0;i<4;i++){const x=-.87+i*.13;m.line([x,-.73,.08],[x,.73,.08],c.gold,.015)}
 }],
 'doppler-wavefronts':['Doppler moving wave source compressed spacing',(m,t,d)=>{
   const speed=.63,wave=1.07,time=1+t*.72;const source=v=>-.67+speed*v;
   m.ball([source(time),0,0],.095,c.gold);
   for(let i=0;i<6;i++){const emitted=time-(i+.1)*.18,r=(time-emitted)*wave,mid=source(emitted);
     trace(m,sample(49,u=>[mid+r*Math.cos(u*tau),r*Math.sin(u*tau),0]),c.glass,.015)}
 }],
 'parallel-electric-plates':['electric field capacitor uniform interior charge plates',(m,t,d)=>{
   for(const s of [-1,1])m.box([s*.71,0,0],[.07,1.32,.68],s<0?c.copper:c.blue);
   for(const y of [-.46,0,.46])for(const z of [-.18,.18])arrow(m,[-.64,y,z],[.58,y,z],c.gold,.023);
   m.ball([-.58+t*1.15,.24,.02],.071,c.shell);
 }],
 'solenoid-field':['solenoid coil magnetic field axial direction',(m,t,d)=>{
   const turns=6;trace(m,sample(116,u=>[-.75+u*1.5,.33*Math.cos(tau*turns*u),.33*Math.sin(tau*turns*u)]),c.copper,.039);
   arrow(m,[-.85,0,0],[.89,0,0],c.glass,.043);
   for(const s of [-1,1])trace(m,sample(52,u=>[.88*Math.cos(u*tau),s*.54*Math.sin(u*tau),0]),c.blue,.014);
 }],
 'heat-conduction-bar':['heat energy transfer conduction temperature gradient rod',(m,t,d)=>{
   const labels=['#df795e','#de996c','#c9a587','#adada3','#8daeb8','#75a5b9','#748fb2'];
   labels.forEach((color,i)=>m.box([-.72+i*.24,0,0],[.243,.30,.30],color));
   for(let j=0;j<4;j++)m.ball([-.84+1.62*((t+j/4)%1),.29+.046*Math.sin((t+j)*tau),0],.043,c.white);
 }],
 'convection-cell':['convection cross section rising warm descending cool fluid',(m,t,d)=>{
   m.box([0,-.55,0],[1.68,.11,.52],c.copper);
   for(let half=0;half<2;half++)trace(m,sample(30,u=>{const a=(half+u)*Math.PI;return [.71*Math.cos(a),.42*Math.sin(a),.04]}),half?c.copper:c.glass,.04);
   for(let j=0;j<4;j++){const a=(t+j/4)*tau;m.ball([.71*Math.cos(a),.42*Math.sin(a),.04],.069,c.white)}
 }],
 'atmospheric-pressure-column':['air pressure density column gas particle lower altitude',(m,t,d)=>{
   m.box([0,-.74,0],[.92,.08,.75],c.iron);for(const x of [-.43,.43])m.line([x,-.72,0],[x,.76,0],c.glass,.023);
   for(let i=0;i<57;i++){const h=(i+.5)/57, y=-.65+1.38*h**2.7,x=.31*Math.sin(i*7.92+t*2),z=.25*Math.cos(i*4.33+t*2);
     m.ball([x,y,z],.033,c.shell)}
 }],
 'transverse-wave-rope':['transverse wave oscillation rope displacement perpendicular',(m,t,d)=>{
   trace(m,sample(74,u=>[-.95+1.9*u,.32*Math.sin(1.65*tau*u-t*tau),0]),c.glass,.041);
   const x=.52;m.ball([-.95+1.9*x,.32*Math.sin(1.65*tau*x-t*tau),0],.075,c.gold);
   m.line([-.93,0,-.08],[.93,0,-.08],c.iron,.017);
 }],
 'longitudinal-wave-spring':['sound longitudinal wave spring compression rarefaction',(m,t,d)=>{
   trace(m,sample(176,u=>[-.90+1.8*u+.054*Math.sin(tau*(2*u-t)),.18*Math.sin(18*tau*u),.18*Math.cos(18*tau*u)]),c.glass,.023);
   m.box([-.92,0,0],[.07,.55,.47],c.copper);m.line([-.85,-.39,0],[.89,-.39,0],c.iron,.018);
 }],
 'orbital-barycenter':['binary barycenter center of mass opposite circular paths',(m,t,d)=>{
   for(const [r,col] of [[.31,c.iron],[.68,c.blue]])trace(m,sample(49,u=>[r*Math.cos(tau*u),0,r*Math.sin(tau*u)]),col,.014);
   const a=t*tau;m.ball([.31*Math.cos(a),0,.31*Math.sin(a)],.16,c.gold);m.ball([-.68*Math.cos(a),0,-.68*Math.sin(a)],.103,c.glass);
   m.line([-.07,0,0],[.07,0,0],c.white,.022);m.line([0,-.07,0],[0,.07,0],c.white,.022);
 }],
 'light-travel-front':['light spherical wavefront emission source expanding signals',(m,t,d)=>{
   m.ball([0,0,0],.105,c.gold);for(let i=0;i<3;i++){const r=.12+((t+i/3)%1)*.76;
     for(let ax=0;ax<2;ax++)trace(m,sample(41,u=>[r*Math.cos(tau*u),ax?r*Math.sin(tau*u):0,ax?0:r*Math.sin(tau*u)]),i===1?c.glass:c.iron,.014)}
 }],
};
export const {records:physicsRecords,draw:drawPhysics}=buildPack(physics,'E','experiments/phase15/asset-packs/physics.mjs',
 'Qualitative geometric or particle diagram. Ray refraction uses a planar air-to-index-1.33 interface. Dispersion, wave interference and fields are schematic, without quantitative intensity or scale.');

