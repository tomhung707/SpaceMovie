import {group,oval,path,place,stroke} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';

// Actions use the original Native silhouette. Accents and props do not replace its face.
export const poses={
  shocked:['surprised',-5,.50], confused:['thinking',-12,.52], terrified:['reaction',13,.65],
  surprised:['surprised',8,.63], curious:['inspecting',-9,.36], 'pulling-hard':['surprised',-26,.68],
  'being-dragged':['surprised',33,.73], falling:['surprised',151,.73], floating:['floating',-17,.48],
  'holding-giant-object':['holding',-6,.51], pointing:['pointing',-5,.49], 'running-away':['running',16,.71],
  sweating:['reaction',-7,.60], freezing:['thinking',7,.60], sleeping:['observing',73,.42],
  aging:['observing',6,.58], celebrating:['surprised',-9,.44],
  'looking-through-telescope':['telescope',-9,.51], 'holding-head':['surprised',-8,.65],
  'losing-crown':['surprised',27,.61],
};

const gold='#FFD42A';
const light='#E7FBFF';
const crownGroup=/<g transform="rotate\([^)]*\)"><path d="[^"]+" fill="#FFD42A"[^>]*\/>[^<]*(?:<path[^>]+\/>)*<\/g>/u;
const sparkle=(x,y,color)=>path(`M${x} ${y-13}l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z`,color);
const sweat=(x,y,s=1)=>place(path('M0 -14Q12 0 7 8Q0 16-7 8Q-11 1 0-14Z','#82EAFF','stroke="#18375C" stroke-width="2.5"'),x,y,s);
const breath=()=>[[-104,16,18,11],[-128,10,16,10],[-146,2,10,7]]
  .map(([x,y,a,b],i)=>oval(x,y,a,b,light,'opacity="'+(.64-i*.12)+'"')).join('');
const beard=()=>path('M-52 26Q-27 44-2 42Q25 44 60 26L47 67L31 79L20 68L3 85L-11 67L-27 78L-33 64L-47 61Z',
    '#D6E6F0','stroke="#344552" stroke-width="4"')+stroke('M-30 48l9 18m17-12l8 19m18-22l-3 15m20-21l-4 12','#F9FCFF',3);
const accents={
  shocked:()=>sparkle(-105,-78,'#FFE48B')+sparkle(109,-55,'#FFEDB2'),
  confused:()=>sparkle(-112,-66,'#FFCE85')+sparkle(105,-57,'#FFCE85'),
  terrified:()=>sweat(91,-50)+sweat(105,-26,.65)+stroke('M-101 -23l-21 -12M91 -72l17 -19','#FFE47C',6),
  curious:()=>sparkle(96,-71,'#9BF3FC'),
  'pulling-hard':()=>sweat(-91,-49,.74)+stroke('M-106 41l-23 17m29-5l-16 22','#FFF0AB',5),
  'being-dragged':()=>stroke('M-112 31l-36 9m41 11l-48 8','#82FAFF',6),
  falling:()=>stroke('M-123 -23v-43m244 62v-53','#CAF6FF',5),
  'holding-giant-object':()=>oval(112,-18,47,47,'#D2A471','stroke="#FFE2A5" stroke-width="4"'),
  sweating:()=>sweat(84,-53)+sweat(107,-23,.72)+sweat(-89,-20,.75),
  freezing:()=>breath()+sparkle(85,-45,'#AAEFFF'),
  sleeping:()=>sparkle(91,-77,'#ADBDF9')+sparkle(111,-99,'#ADBDF9'),
  aging:()=>beard()+stroke('M99 80V13q0-17 16-17q17 0 17 13','#503D46',9)+
    stroke('M99 77V14q0-16 16-16q15 0 15 12','#E2A263',4),
  celebrating:()=>sparkle(-121,-54,'#FFD46C')+sparkle(105,-58,'#6EECEF')+sparkle(119,18,'#FF737A'),
  'holding-head':()=>stroke('M-111 -40l-22 4m255-8l20 4','#FFCD69',6),
};

const armTargets={
  shocked:[[-104,-52],[103,-49]],
  'holding-head':[[-70,-48],[74,-48]],
  'pulling-hard':[[-97,30],[92,-48]],
  'being-dragged':[[-119,2],[109,-68]],
  falling:[[-83,-55],[113,8]],
};
const surprisedHands=[[-103,-30],[105,-26]];
function articulated(rig,targets) {
  return targets.reduce((drawing,[x,y],index)=>{
    const side=index===0?-1:1;
    const [oldX,oldY]=surprisedHands[index];
    const arm=(a,b)=>`M${side*58} 32 Q${side*84} ${42+(b-35)*.43} ${a} ${b}`;
    return drawing.replaceAll(arm(oldX,oldY),arm(x,y))
      .replace(`translate(${oldX} ${oldY}) rotate(${side*10})`,`translate(${x} ${y}) rotate(${side*10})`);
  },rig);
}

export function portrait(name,x,y,scale,{tilt,flip=false,helmet=false,crownFly=false}={}) {
  if(!poses[name]) throw new Error('Unknown thumbnail pose '+name);
  const [action,angle,p]=poses[name];
  let rig=tomhung(0,0,{scale:1,action,p,seconds:0.41,lift:0,flip});
  if(armTargets[name]) rig=articulated(rig,armTargets[name]);
  let crown='';
  if(crownFly||name==='losing-crown') {
    const original=rig.match(crownGroup)?.[0];
    if(!original) throw new Error('Locked crown geometry was not found');
    rig=rig.replace(original,'');
    crown=place(original,60,-82,.91,28);
  }
  const glass=helmet?oval(0,-18,111,112,'none','stroke="#B9F1FA" stroke-width="5"')+
    stroke('M-93 -62Q-77 -99-30 -117','#E5FAFF',5,'opacity=".82"')+
    stroke('M-105 52Q-91 95-23 94H44','#6799B3',8):'';
  return group(place(rig+crown+glass+(accents[name]?.()??''),x,y,scale,tilt??angle),
               'data-character="'+name+'"');
}
