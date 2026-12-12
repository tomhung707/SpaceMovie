import {colors as c,buildPack,axle,lattice} from './solid.mjs';
const city={
 'scale-pedestrian':['person walking pedestrian everyday height comparison',(m,t,d)=>{
   m.ball([0,.68,0],.17,c.shell);m.box([0,.23,0],[.37,.52,.22],c.blue);
   const phase=t*2*Math.PI;for(const s of [-1,1]){const step=s*Math.sin(phase)*.25;
     m.line([s*.13,-.03,0],[s*.14,-.40,step],c.dark,.12);m.line([s*.14,-.4,step],[s*.16,-.76,step*1.4],c.dark,.11);
     m.line([s*.22,.41,0],[s*.30,.02,-step],c.iron,.099);m.box([s*.16,-.78,step*1.4+.05],[.16,.11,.29],c.dark)}
 }],
 'scale-cottage':['house pitched roof chimney window human scale',(m,t,d)=>{
   m.box([0,-.12,0],[1.36,.80,.95],c.shell);m.profile([[-.81,.27],[0,.82],[.81,.27]],-.56,.56,c.copper);
   m.box([-.44,.57,-.05],[.16,.48,.17],c.dark);m.box([-.28,-.19,.487],[.26,.57,.025],c.iron);
   for(const x of [-.56,.28])m.box([x,-.06,.493],[.22,.25,.04],c.glass);
 }],
 'scale-skyscraper':['building skyscraper stepped tower city scale',(m,t,d)=>{
   for(const [w,y,h] of [[.77,-.43,.77],[.62,.17,.45],[.48,.54,.29],[.30,.76,.19]]){
      m.box([0,y,0],[w,h,w*.82],c.blue);
      if(d)for(let i=1;i<4;i++)m.line([-w/2,y-h/2+h*i/4,w*.414],[w/2,y-h/2+h*i/4,w*.414],c.glass,.018)}
   m.line([0,.79,0],[0,1.06,0],c.iron,.023);
 }],
 'urban-block':['city street block buildings roads blocks overhead scale',(m,t,d)=>{
   m.box([0,-.55,0],[1.75,.07,1.38],c.dark);
   for(let i=0;i<3;i++)for(let j=0;j<2;j++){const h=.33+.14*((i*3+j*7)%5);
     m.box([-.59+i*.57,-.51+h/2,-.35+j*.66],[.36,h,.41],i%2?c.blue:c.shell)}
   if(d)for(let i=0;i<7;i++)m.line([-.76+i*.23,-.496,-.01],[-.66+i*.23,-.496,-.01],c.gold,.014);
 }],
 'scale-car':['car passenger vehicle wheels windscreen',(m,t,d)=>{
   m.profile([[-.91,-.16],[-.88,.04],[-.43,.12],[-.23,.38],[.29,.38],[.55,.14],[.87,.06],[.89,-.17]],-.31,.31,c.blue);
   m.profile([[-.35,.16],[-.18,.32],[.23,.32],[.41,.16]],.315,.325,c.glass);
   for(const x of [-.56,.54])for(const z of [-.32,.32])axle(m,x,-.18,z,.19);
 }],
 'scale-city-bus':['bus public transportation wheels long carriage',(m,t,d)=>{
   m.box([0,.01,0],[1.86,.61,.64],c.gold);
   for(let i=0;i<6;i++)m.box([-.72+i*.27,.13,.327],[.20,.21,.021],c.glass);
   for(const x of [-.60,.61])for(const z of [-.31,.31])axle(m,x,-.28,z,.18);
   m.box([.49,-.10,.336],[.2,.43,.02],c.dark);
 }],
 'scale-passenger-plane':['airliner civilian passenger aircraft wings tail',(m,t,d)=>{
   m.loft([[-1,.02],[-.75,.135],[.50,.16],[.86,.09],[1,.022]],[0,.02,0],c.shell,'x',16);
   for(const s of [-1,1]){m.face([[-.32,.04,s*.10],[.27,0,s*1.02],[.42,0,s*1.03],[.23,.05,s*.11]],c.iron);
      m.face([[.62,.06,s*.08],[.88,.07,s*.39],[.95,.04,s*.40],[.85,.02,s*.06]],c.blue);
      m.loft([[-.16,.09],[.13,.085]],[.02,-.10,s*.43],c.iron,'x')}
   m.face([[.48,.1,0],[.83,.46,0],[.94,.49,0],[.87,.10,0]],c.blue);
 }],
 'scale-container-ship':['container ship ocean cargo vessel hull',(m,t,d)=>{
   m.profile([[-.98,.12],[-.71,-.29],[.67,-.29],[.91,-.09],[.96,.13]],-.30,.30,c.dark);
   for(const z of [-.15,.15])for(let i=0;i<4;i++)m.box([-.58+i*.29,.24,z],[.26,.22,.26],i%2?c.copper:c.blue);
   m.box([.66,.31,0],[.31,.37,.48],c.shell);m.box([.66,.53,0],[.34,.09,.51],c.glass);
 }],
 'scale-football-pitch':['football field pitch penalty boxes center circle sports field',(m,t,d)=>{
   m.box([0,-.06,0],[1.85,.12,1.15],'#548475');const y=.008;
   const line=(x,z,u,v)=>m.line([x,y,z],[u,y,v],c.white,.017);
   for(const s of [-1,1]){line(-.87,s*.5,.87,s*.5);line(s*.87,-.5,s*.87,.5);line(s*.67,-.24,s*.67,.24);
     line(s*.87,-.24,s*.67,-.24);line(s*.87,.24,s*.67,.24)}
   line(0,-.5,0,.5);for(let i=0;i<24;i++){const a=i*Math.PI/12,b=(i+1)*Math.PI/12;line(.15*Math.cos(a),.15*Math.sin(a),.15*Math.cos(b),.15*Math.sin(b))}
 }],
 'scale-deciduous-tree':['tree branch deciduous crown trunk height scale',(m,t,d)=>{
   m.loft([[-.85,.14],[-.64,.10],[.27,.08]],[0,0,0],c.copper,'y',9);
   for(const [x,y,z,r] of [[0,.57,0,.41],[-.34,.26,.07,.34],[.36,.29,0,.33],[.08,.29,.35,.31],[-.08,.29,-.30,.32]]){
     m.line([0,-.07,0],[x,y,z],c.copper,.073);m.ball([x,y,z],r,'#769575')}
 }],
 'scale-football':['football spherical ball pentagonal panels',(m,t,d)=>{
   m.ball([0,0,0],.72,c.white);
   for(const [lat,lon] of [[0,0],[38,52],[-34,49],[36,-57],[-32,-55],[0,125],[0,-122],[74,0],[-72,0]]){
    const p=(a,b)=>[.728*Math.cos(a)*Math.sin(b),.728*Math.sin(a),.728*Math.cos(a)*Math.cos(b)];
    const points=Array.from({length:5},(_,i)=>p((lat+10*Math.sin(i*2*Math.PI/5))*Math.PI/180,(lon+13*Math.cos(i*2*Math.PI/5))*Math.PI/180));m.face(points,c.dark)}
 }],
 'scale-floor-lamp':['floor lamp shade bulb stand everyday',(m,t,d)=>{
   m.loft([[-.035,.39],[.035,.34]],[0,-.79,0],c.dark);m.line([0,-.76,0],[0,.40,0],c.iron,.055);
   m.loft([[-.22,.43],[.24,.22]],[0,.55,0],c.gold,'y',20);m.ball([0,.36,0],.105,c.white);
 }],
 'scale-horseshoe-magnet':['magnet horseshoe iron magnetic poles',(m,t,d)=>{
   const pts=[];for(let i=0;i<=16;i++){const a=Math.PI*i/16;pts.push([.64*Math.cos(a),-.04+.65*Math.sin(a)])}
   pts.push([-.64,-.61],[-.36,-.61],[-.36,-.04]);
   for(let i=16;i>=0;i--){const a=Math.PI*i/16;pts.push([.36*Math.cos(a),-.04+.36*Math.sin(a)])}
   pts.push([.36,-.61],[.64,-.61]);m.profile(pts,-.17,.17,c.red);
   for(const x of [-.5,.5])m.box([x,-.55,0],[.28,.21,.35],c.iron);
 }],
 'scale-smartphone':['smartphone display mobile device comparison',(m,t,d)=>{
   m.box([0,0,0],[.78,1.50,.12],c.dark);m.box([0,.014,.067],[.68,1.30,.018],c.glass);
   m.line([-.12,.68,.078],[.12,.68,.078],c.dark,.037);
   for(let i=0;i<3;i++)m.ball([-.24+(i%2)*.16,.51+Math.floor(i/2)*.16,-.086],.064,c.blue);
 }],
 'scale-bicycle':['bicycle pedals tires frame two wheels',(m,t,d)=>{
   for(const x of [-.60,.60]){const cy=-.18;
     for(let i=0;i<20;i++){const a=i*Math.PI/10,b=(i+1)*Math.PI/10;
       m.line([x+.31*Math.cos(a),cy+.31*Math.sin(a),0],[x+.31*Math.cos(b),cy+.31*Math.sin(b),0],c.dark,.052);
       if(d&&i%2===0)m.line([x,cy,0],[x+.30*Math.cos(a),cy+.30*Math.sin(a),0],c.iron,.012)}}
   const pts=[[-.60,-.18,0],[-.22,.27,0],[.04,-.21,0],[.38,.30,0],[.60,-.18,0]];
   for(const [a,b] of [[0,1],[0,2],[1,2],[1,3],[2,3],[3,4]])m.line(pts[a],pts[b],c.copper,.056);
   m.box([-.23,.34,0],[.26,.07,.14],c.dark);m.line([.38,.30,0],[.33,.49,0],c.dark,.051);m.line([.33,.49,-.16],[.33,.49,.16],c.dark,.045);
 }],
 'water-tower':['water tower tank support struts civil infrastructure',(m,t,d)=>{
   m.loft([[-.28,.28],[-.15,.43],[.22,.43],[.33,.1]],[0,.56,0],c.glass,'y',16);
   for(const x of [-.27,.27])for(const z of [-.27,.27])m.line([x,.35,z],[x*1.45,-.81,z*1.45],c.iron,.045);
   m.line([-.32,-.54,.34],[.30,.13,.29],c.iron,.032);m.line([.32,-.54,.34],[-.30,.13,.29],c.iron,.032);
 }],
 'railway-bridge':['bridge truss span roadway structural comparison',(m,t,d)=>{
   m.box([0,-.1,0],[1.88,.11,.57],c.iron);
   for(const z of [-.31,.31]){m.line([-.87,.32,z],[.87,.32,z],c.copper,.049);
     for(let i=0;i<6;i++){const x=-.87+i*.29;m.line([x,-.09,z],[x+.145,.32,z],c.copper,.035);m.line([x+.145,.32,z],[x+.29,-.09,z],c.copper,.035)}}
   for(const x of [-.71,.71])m.box([x,-.36,0],[.19,.44,.53],c.shell);
 }],
 'scale-globe-stand':['classroom globe terrestrial reference stand meridian hoop',(m,t,d)=>{
   m.ball([0,.15,0],.51,c.glass);m.loft([[-.04,.36],[.04,.30]],[0,-.73,0],c.dark);
   m.line([0,-.71,0],[-.19,-.36,0],c.gold,.06);
   for(let i=0;i<22;i++){const a=(i/22*1.17+.40)*Math.PI,b=((i+1)/22*1.17+.40)*Math.PI;
     m.line([.62*Math.cos(a),.15+.62*Math.sin(a),0],[.62*Math.cos(b),.15+.62*Math.sin(b),0],c.gold,.037)}
 }],
};
export const {records:referenceRecords,draw:drawReference}=buildPack(city,'G','experiments/phase15/asset-packs/references.mjs',
 'Everyday scale reference; dimensions vary by instance. Scene authors must supply dimensions and common scale before making a quantitative comparison.');

