import {aqua, blue, cream, gold, navy, warm, path, oval, rect, stroke, place, group, lerp} from './art.mjs';
const ink='stroke="#142844" stroke-width="4" stroke-linejoin="round"';
export function backpack(x,y,scale=1,angle=0){
  return place(stroke('M-21 -31Q-33 -66 -46 -37L-49 25M15 -31Q29 -67 38 -38L43 26','#79A8C9',8)+
    path('M-36 37Q-48 22 -42 -22Q-40 -53 -10 -56L21 -52Q42 -44 45 -16L46 36Q42 47 28 48H-15Q-31 48 -36 37Z',warm,ink)+
    path('M-34 -25Q-23 -55 12 -49Q32 -45 38 -24L36 -8H-34Z','#FFC078',ink)+rect(-23,3,53,35,'#E76B61',11,ink)+
    stroke('M-15 11Q3 7 20 12M9 11v12','#FBD491',3)+rect(-11,-36,22,12,'#F9E4AE',4,ink),x,y,scale,angle);
}
export function ball(x=0,y=0,r=21,spin=0){
  return place(oval(0,0,22,22,gold,ink)+stroke('M-19 -8Q0 8 17 -12M-12 17Q-2 2 0 -21','#C87545',3)+
    stroke('M-11 -10q4 -5 9 -5','#FFF7CC',3), x,y,r/22,spin);
}
export function human(x,y,scale=1,phase=0,action='standing',flip=false){
  const lean=action==='air'?Math.sin(phase*Math.PI)*-15:action==='land'?12:0;
  const knee=action==='land'?16:action==='air'?12*Math.sin(phase*Math.PI):0;
  const l=action==='throw'?-13-55*Math.sin(phase*Math.PI):action==='air'?-49:-13;
  const hand=action==='throw'?28+7*Math.sin(phase*Math.PI):action==='air'?34:28;
  return place(group(
    stroke('M-10 -24L-16 -8l-10 13M9 -24L15 '+(-8-knee)+'l18 '+(13+knee), '#142844',15)+
    stroke('M-10 -24L-16 -8l-10 13M9 -24L15 '+(-8-knee)+'l18 '+(13+knee),'#70A2C1',8)+
    stroke('M-23 6h-12M31 6h7','#F5CD69',8)+
    path('M-18 -83Q4 -91 20 -80L18 -27Q1 -17 -18 -26Z','#59DCCB',ink)+
    stroke('M15 -75L25 -56L'+hand+' '+(-60+l),'#142844',14)+
    stroke('M15 -75L25 -56L'+hand+' '+(-60+l),'#64BEB8',8)+
    oval(hand,-60+l,6,6,'#EFB98B',ink)+
    oval(0,-108,19,23,'#EDB58E',ink)+
    path('M-18 -116q0 -21 22 -18q17 1 17 18q-7 4 -16 1l-5 -9q-6 11 -18 14Z','#22394F')+
    oval(8,-108,2,2,'#142844'),'transform="scale('+(flip?-1:1)+' 1)"'),x,y,scale,lean);
}
export function court(y=648){
  return rect(24,y-61,492,61,'#6C677B',11)+rect(24,y-56,492,43,'#B7786A',10)+
    stroke('M38 '+(y-49)+'H502M39 '+(y-20)+'H501M269 '+(y-48)+'v28','#F4C5A1',3)+
    oval(269,y-34,63,14,'none','stroke="#F4C5A1" stroke-width="3"');
}
export function building(x,y,levels=10,scale=1){
  return place(rect(-60,-44*levels,120,44*levels,'#446782',4,ink)+
    rect(25,-44*levels,38,44*levels,'#2D4C6B',1,ink)+
    Array.from({length:levels},(_,i)=>[-42,3,38].map(z=>rect(z,-(i+1)*44+13,17,22,
      i%3===0?'#D5BA85':'#87ACC5',3)).join('')).join('')+
    rect(-68,-44*levels-5,133,10,'#B9CCDB',4,ink),x,y,scale);
}
export function plane(x,y,scale=1){
  return place(path('M-160 4Q-123 -8 -90 -13L94 -16Q125 -17 150 -1Q167 10 148 23L102 30L-119 25Q-147 22 -160 4Z',cream,ink)+
    path('M-122 0L-145 -55L-121 -61L-88 -11M-18 10L46 11L-14 79L-61 80Z',blue,ink)+
    path('M110 -9Q127 -7 140 3L113 4Z','#244666')+
    Array.from({length:8},(_,i)=>rect(-75+i*19,-5,9,14,'#376592',4)).join(''),x,y,scale);
}
export function cabin(y,t=0){
  return rect(29,y-318,482,348,'#E4E5DC',37,ink)+path('M29 '+(y-24)+'H511V'+(y+30)+'H29Z','#6985A0')+
    [115,270,423].map((x,i)=>rect(x-45,y-265,90,112,'#819CB7',38,ink)+rect(x-38,y-258,76,98,blue,33)+
      oval(x-14+lerp(15,-17,(t*.4+i*.14)%1),y-218,14,8,cream)+oval(x+4,y-213,17,6,cream)).join('')+
    stroke('M38 '+(y-27)+'H502','#B4CBD6',3)+rect(413,y-93,55,75,'#536B8D',13,ink)+rect(403,y-42,74,21,'#678CAD',5,ink);
}
