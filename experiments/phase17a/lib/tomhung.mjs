/** Vector port of the original TomHưng front silhouette. No face is added. */
import {aqua, path, oval, rect, stroke, label, group, place, seg, clamp, ss} from './art.mjs';

const ink='#101219', white='#FFFFFF', crown='#FFD42A', sleeve='#263D5F';
const body='M-81 -13C-79 -45 -66 -62 -43 -65C-18 -68 18 -60 40 -51C68 -40 82 -22 86 4C92 26 77 48 53 59C27 72 -5 72 -33 65C-66 57 -85 29 -81 -13Z';
const gold='M-52 -53C-48 -79 -39 -111 -26 -136C-15 -121 -1 -101 16 -96C30 -90 43 -109 77 -139C64 -111 59 -76 56 -39Q12 -35 -52 -53Z';
const mitten='M-10 -3C-15 -7 -14 -14 -9 -14C-6 -14 -4 -11 -3 -8C4 -12 14 -9 15 -3C17 5 8 12 0 12C-8 12 -14 6 -10 -3Z';
const outline='stroke="'+ink+'" stroke-width="4" stroke-linejoin="round"';

// Target hand positions in the canonical drawing coordinates.
const poseTable={
  idle:[-78,48,84,43,0], floating:[-86,34,88,35,-3], thinking:[-72,48,24,33,7],
  surprised:[-103,-30,105,-26,-7], pointing:[-75,43,133,-17,3], explaining:[-112,16,111,14,0],
  walking:[-77,47,95,32,3], running:[-84,26,97,9,12], jumping:[-105,-17,110,-23,-4],
  landing:[-99,44,95,51,7], holding:[-71,42,43,48,1], measuring:[-110,15,113,26,5],
  inspecting:[-66,34,49,-9,11], telescope:[-53,-9,61,-30,8], button:[-84,46,120,42,5],
  observing:[-77,51,76,18,-6], reaction:[-105,-5,105,21,-7], demonstrating:[-94,15,108,25,2],
};
export const actions=Object.keys(poseTable);

function arm(side,x,y){
  const d='M'+(side*58)+' 32 Q'+(side*84)+' '+(42+(y-35)*.43)+' '+x+' '+y;
  return stroke(d,ink,13)+stroke(d,sleeve,7)+place(path(mitten,white,outline),x,y,1,side*10);
}
function tool(action,x,y,p){
  if(action==='telescope')return place(stroke('M-18 5l72 -27','#101219',24)+stroke('M-17 5l70 -28','#6EADD3',16)
     +oval(53,-22,7,12,'#A9F3FF',outline),x,y);
  if(action==='inspecting')return place(stroke('M0 2l13 -19',ink,9)+oval(24,-27,17,17,'#A7E9FA',outline),x,y);
  if(action==='measuring')return place(rect(-132,-7,138,13,crown,3,outline)+
     Array.from({length:8},(_,i)=>stroke('M'+(-118+i*15)+' -6v7',ink,2)).join(''),x,y);
  if(action==='button')return place(rect(-4,7,43,21,'#3F587F',4,outline)+oval(17,7-p*2,13,6,crown,outline),x,y);
  return '';
}

export function tomhung(x,y,{scale=.7,action='idle',p=0,seconds=p*3,flip=false,lift,held=''}={}){
  if(!poseTable[action])throw new Error('Unknown TomHưng action '+action);
  const [lx,ly,rx,ry,tilt]=poseTable[action], walk=action==='running'||action==='walking';
  const wave=Math.sin(seconds*(action==='running'?16:8)), foot=walk?wave*(action==='running'?29:21):0;
  const altitude=lift??(action==='jumping'?90*4*p*(1-p):action==='floating'?7+5*Math.sin(seconds*4):0);
  const compress=action==='landing'?.18*(1-ss(p)):action==='jumping'?.07*Math.cos(p*2*Math.PI):0;
  const patch=action==='button'?38*ss(seg(p,.2,.48)):action==='pointing'?7*Math.sin(seconds*4):0;
  const drawing=stroke('M-35 52l'+(-8+foot)+' '+(27-Math.abs(foot)*.16),ink,12)+
    stroke('M37 52l'+(9-foot)+' '+(27-Math.abs(foot)*.16),ink,12)+
    arm(-1,lx-foot*.34,ly)+path(body,white,outline)+
    stroke('M-48 33Q-22 55 17 52',aqua,7,'opacity=".53"')+
    stroke('M-19 -17Q-2 -22 20 -20M0 -18Q-2 2 -2 22',ink,8)+
    group(path(gold,crown,outline)+stroke('M-44 -69l11 -31', '#FFF1A3',5), 'transform="rotate('+(-4*Math.sin(seconds*4)-6*compress)+')"')+
    arm(1,rx+patch+foot*.34,ry)+tool(action,rx+patch,ry,p)+
    (held?place(held,rx+patch+9,ry+3,.65):'');
  return place(oval(0,82,72,12,aqua,'opacity="'+clamp(.28-altitude*.0015,.07,.28)+'"')+
    group(place(drawing,0,-altitude,1,tilt),'data-tomhung="'+action+'" transform="scale('+(flip?-1:1)+' '+(1-compress)+')"'),
    x,y,scale);
}
