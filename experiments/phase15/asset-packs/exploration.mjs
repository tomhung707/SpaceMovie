import {colors as c,buildPack,axle,cells,dish,lattice} from './solid.mjs';
const machine={
 'mars-rover':['mars rover six wheels mast bogie suspension', (m,t,d)=>{
   m.box([0,.04,0],[1.4,.32,.82],c.gold);m.box([0,.25,0],[1.36,.11,.9],c.shell);
   for(const side of [-1,1])for(const x of [-.65,0,.64]){axle(m,x,-.35,side*.51,.24);m.line([x*.55,-.01,side*.39],[x,-.34,side*.50],c.iron,.07)}
   m.line([.32,.28,.12],[.32,.8,.12],c.iron,.075);m.box([.32,.83,.13],[.32,.17,.23],c.shell);
   m.ball([.32,.84,.26],.067,c.glass);if(d)m.line([-.55,.08,.4],[-.91,.0,.56],c.iron,.07);
 }],
 'lunar-lander':['lunar lander four legs footpad descent', (m,t,d)=>{
   m.loft([[-.22,.49],[.18,.55],[.35,.33]],[0,.09,0],c.gold,'y',8);
   m.box([-.05,.57,0],[.51,.37,.53],c.shell);
   for(let i=0;i<4;i++){const a=(i+.5)*Math.PI/2,x=Math.cos(a),z=Math.sin(a);
     m.line([x*.34,.10,z*.34],[x*.85,-.58,z*.85],c.iron,.066);m.line([x*.52,-.25,z*.52],[x*.85,-.58,z*.85],c.shell,.037);
     m.loft([[-.03,.16],[.03,.12]],[x*.85,-.61,z*.85],c.gold)}
   m.loft([[-.17,.24],[.12,.11]],[0,-.24,0],c.dark);if(d)m.line([.2,.67,0],[.37,1,0],c.iron,.025);
 }],
 'transfer-tug':['spacecraft transfer tug propellant tanks truss', (m,t,d)=>{
   m.box([0,.04,0],[.37,.32,1.5],c.dark);
   for(const side of [-1,1]){m.loft([[-.5,.14],[-.34,.26],[.37,.26],[.52,.12]],[side*.35,0,0],c.shell,'z');cells(m,[side*.79,.22,.05],.58,.40,d)}
   m.loft([[-.13,.25],[.12,.16]],[0,0,-.82],c.copper,'z');m.ball([0,.15,.8],.15,c.gold);
 }],
 'orbital-lab-module':['laboratory orbit habitat docking windows pressure vessel', (m,t,d)=>{
   m.loft([[-.94,.24],[-.73,.42],[.70,.42],[.92,.24]],[0,0,0],c.shell,'x',20);
   for(const x of [-.73,-.37,.36,.71])m.loft([[-.025,.43],[.025,.43]],[x,0,0],c.iron,'x',20);
   for(const x of [-.5,0,.48])m.ball([x,.14,.37],.107,c.glass);
   m.box([0,.49,0],[.38,.21,.34],c.gold);
 }],
 'docking-collar':['docking port latching ring spacecraft alignment', (m,t,d)=>{
   const outer=.71;for(let i=0;i<20;i++){const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
     const p=(v,r,z)=>[Math.cos(v)*r,Math.sin(v)*r,z];
     m.face([p(a,outer,.19),p(b,outer,.19),p(b,.44,.19),p(a,.44,.19)],c.shell);
     m.face([p(a,.44,.19),p(b,.44,.19),p(b,.44,-.25),p(a,.44,-.25)],c.iron);
     m.face([p(a,outer,.19),p(b,outer,.19),p(b,outer,-.25),p(a,outer,-.25)],c.dark);
     if(i%5===0)m.ball(p(a,.57,.21),.095,c.gold)}
 }],
 'launch-gantry':['launch pad tower umbilical mast steel platform', (m,t,d)=>{
   m.box([0,-.87,0],[1.55,.14,1.05],c.iron);
   for(const z of [-.24,.24])lattice(m,[-.32,-.79,z],.18,1.58,c.copper);
   for(const y of [-.36,.12,.62]){m.box([.04,y,0],[.82,.075,.58],c.shell);if(d)m.line([-.42,y+.12,.26],[.42,y+.12,.26],c.gold,.024)}
 }],
 'orbital-observatory':['space telescope segmented mirror layered shade optics', (m,t,d)=>{
   for(let i=0;i<4;i++){const k=1-i*.055;m.face([[-1*k,-.42+.07*i,-.38*k],[.25*k,-.42+.07*i,-.72*k],[1*k,-.42+.07*i,.25*k],[-.35*k,-.42+.07*i,.66*k]],i%2?c.shell:c.iron)}
   m.box([0,-.02,0],[.36,.35,.42],c.dark);
   for(const [x,y] of [[0,.43],[-.28,.43],[.28,.43],[-.14,.67],[.14,.67],[-.14,.19],[.14,.19]]){
     m.loft([[-.05,.154],[.04,.154]],[x,y,.03],c.gold,'z',6)}
   for(const x of [-.35,.35])m.line([x,.4,.07],[0,.5,.53],c.dark,.032);m.ball([0,.51,.53],.058,c.copper);
 }],
 'tracking-dish':['radio telescope dish curved reflector receiver pedestal',(m,t,d)=>{
   m.loft([[-.79,.45],[-.66,.38],[-.56,.20],[.02,.14]],[0,0,0],c.iron);
   dish(m,[0,.06,0],.91,d);m.line([-.37,-.46,0],[-.68,.15,0],c.dark,.068);
 }],
 'star-tracker':['star tracker optical baffle CCD instrument',(m,t,d)=>{
   m.box([0,-.17,0],[.75,.45,.85],c.iron);m.loft([[-.30,.24],[-.16,.30],[.17,.36],[.35,.45]],[0,.17,.42],c.dark,'z');
   m.loft([[0,.30],[.018,.30]],[0,.17,.772],c.glass,'z',20);
   for(const x of [-.43,.43])m.box([x,-.39,0],[.22,.10,.64],c.gold);
 }],
 'solar-array-wing':['solar array wing photovoltaic panels articulated hinge',(m,t,d)=>{
   const bend=.13+.47*t;for(const side of [-1,1]){cells(m,[side*.32,0,0],.56,.68,d);
     const x=side*(.64+.24*Math.cos(bend));cells(m,[x,0,.24*Math.sin(bend)],.45,.63,d);m.line([side*.58,0,0],[x,0,.24*Math.sin(bend)],c.iron,.055)}
   m.loft([[-.22,.105],[.22,.105]],[0,0,0],c.gold,'y',10);
 }],
 'sample-return-canister':['sample return canister heat shield sealed specimen capsule',(m,t,d)=>{
   m.loft([[-.53,.24],[-.37,.49],[.16,.55],[.39,.35],[.53,.14]],[0,0,0],c.shell,'y',22);
   m.loft([[-.25,.49],[-.19,.56],[-.14,.53]],[0,-.15,0],c.dark,'y',22);
   for(let i=0;i<8;i++){const a=i*Math.PI/4;m.line([.5*Math.sin(a),-.07,.5*Math.cos(a)],[.33*Math.sin(a),.37,.33*Math.cos(a)],c.copper,.034)}
 }],
 'microgravity-glovebox':['laboratory glovebox sealed ports sample handling',(m,t,d)=>{
   m.box([0,0,0],[1.45,.8,.64],c.iron);m.box([0,.07,.344],[1.25,.51,.035],c.glass);
   for(const x of [-.37,.37]){m.loft([[0,.19],[.04,.19]],[x,-.06,.379],c.dark,'z');m.ball([x,-.07,.45],.125,c.shell)}
   m.box([.49,.49,-.07],[.27,.16,.22],c.gold);
 }],
 'seismometer':['seismometer planetary instrument ground leveling legs',(m,t,d)=>{
   m.loft([[-.36,.49],[-.18,.51],[.13,.44],[.37,.13]],[0,.08,0],c.copper,'y',22);
   for(let i=0;i<3;i++){const a=i*Math.PI*2/3;m.line([.36*Math.cos(a),-.1,.36*Math.sin(a)],[.74*Math.cos(a),-.45,.74*Math.sin(a)],c.iron,.06);m.ball([.74*Math.cos(a),-.45,.74*Math.sin(a)],.085,c.dark)}
   if(d)m.line([.4,-.11,0],[.94,-.39,.3],c.gold,.025);
 }],
 'space-shuttle-glider':['original winged orbiter glider payload bay thermal tiles',(m,t,d)=>{
   m.loft([[-.94,.04],[-.49,.18],[.39,.23],[.83,.15]],[0,0,0],c.shell,'x');
   for(const s of [-1,1])m.face([[-.26,-.05,s*.12],[.65,-.08,s*.91],[.77,-.05,s*.14]],c.iron);
   m.face([[.4,.12,0],[.77,.58,0],[.81,.10,0]],c.shell);m.ball([-.43,.125,.08],.11,c.glass);
   m.loft([[-.1,.10],[.09,.14]],[.83,0,0],c.dark,'x');
 }],
 'solar-sail':['solar sail membrane diagonal booms photon pressure',(m,t,d)=>{
   const corners=[[0,.94,0],[.94,0,.06],[0,-.94,0],[-.94,0,-.06]];
   m.box([0,0,-.12],[.15,.16,.27],c.gold);
   for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4],p=[(a[0]+b[0])*.34,(a[1]+b[1])*.34,-.13];
     m.face([[0,0,0],a,p],i%2?c.white:c.iron);m.face([a,b,p],c.shell);m.face([[0,0,0],p,b],c.iron);m.line([0,0,.03],a,c.gold,.026)}
 }],
 'sample-carousel':['sample wheel carousel labeled bays robotic laboratory',(m,t,d)=>{
   m.loft([[-.15,.70],[.12,.70]],[0,0,0],c.dark,'y',24);
   for(let i=0;i<8;i++){const a=i*Math.PI/4+t*.6;m.loft([[0,.10],[.19,.10]],[.48*Math.sin(a),.13,.48*Math.cos(a)],c.shell,'y',10)}
   m.loft([[0,.19],[.24,.15]],[0,.11,0],c.gold,'y',12);
 }],
};
export const {records:engineeringRecords,draw:drawEngineering}=buildPack(machine,'D','experiments/phase15/asset-packs/exploration.mjs',
 'Original conceptual exploration equipment. Dimensions, mechanical performance and flight qualification are illustrative.');

