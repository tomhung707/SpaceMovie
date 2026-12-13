import {aqua, blue, cream, gold, warm, clamp, seg, ss, lerp, group, place, path, oval, rect, stroke, label, arrow, camera, ground} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {starfield,planet,contactPulse,target} from './lib/world.mjs';
import {hash} from '/core/lib.js';

export const assets=['tomhung','teaching-earth','contact-pulse','flat-camera'];
export const events=[
 {shot:'hook',at:.43,kind:'jump',reason:'Cả sân bật sau nhịp đếm'},
 {shot:'spread',at:.40,kind:'zoom',reason:'Toàn bộ đường chân trời lộ ra'},
 {shot:'gather',at:.33,kind:'jump',reason:'TomHưng bật trong cùng nhóm người'},
 {shot:'mass',at:.51,kind:'science',reason:'Thước lũy thừa cho thấy độ lùi cực nhỏ'},
 {shot:'land',at:.44,kind:'impact',reason:'Mọi người chạm đất và xung lan'},
 {shot:'payoff',at:.58,kind:'reveal',reason:'Quỹ đạo hiện ra sau cú kéo rộng'}
];
const ink='#132743', gold2='#FFC16D', teal='#67CBBD';
const words=(a,b,y=105)=>label(a,270,y,{size:24,color:aqua})+label(b,270,y+55,{size:41,weight:900});
const arcQ=(p,a,b)=>{const q=seg(p,a,b);return 4*q*(1-q);};
function person(x,y,s,i,up,bend=0){
 const coats=['#E5A76F','#71B8C3','#81C5AA','#D37B72','#92A9E3'];
 const b=9*bend;
 return place(oval(0,8,21,5,'#282E45','opacity=".45"')+
  stroke('M-6 -17l-7 20M8 -17l9 20','#1D304B',8)+
  place(stroke('M-5 -49l-19 '+(13-25*up)+'M9 -49l22 '+(9-32*up),coats[i%5],7)+
  rect(-13,-54,29,37,coats[i%5],8)+oval(1,-66,11,13,'#EDBD91')+
  path('M-11 -69Q-13 -85 4 -80Q14 -79 15 -68','#2F3B51'),0,-46*up+b),x,y,s);
}
function plaza(p,t,up,bend=0){
 return rect(0,0,540,960,'#253B64')+
  oval(416,249,69,69,'#D8A485')+path('M0 476L65 407L126 433L247 343L330 424L422 363L540 451V643H0Z','#3C5476')+
  path('M0 532L190 470L540 508V960H0Z','#685E76')+
  Array.from({length:8},(_,i)=>stroke('M270 482L'+(-300+i*158)+' 840','#8B7890',2)).join('')+
  [514,546,586,631,686].map(y=>stroke('M0 '+y+'H540','#8C7690',2)).join('')+
  Array.from({length:38},(_,i)=>{
   const row=Math.floor(i/8),col=i%8;
   return person(30+col*69+hash(i+143)*25+(row%2?-21:0),486+row*33, .40+row*.13,i,up,bend);
  }).join('');
}
function vectors(cx,cy,r,s=1){
 return [0,45,90,135,180,225,270,315].map((a,i)=>{
  const x=Math.cos(a*Math.PI/180),y=Math.sin(a*Math.PI/180);
  return arrow(cx+x*(r+19),cy+y*(r+19),cx+x*(r+53*s),cy+y*(r+53*s),i%2?aqua:gold,4);
 }).join('');
}
export const scenes={
 hook(p,t){
  const q=arcQ(p,.43,.83),anticipate=arcQ(p,.15,.43);
  return camera(plaza(p,t,q,anticipate)+tomhung(277,584,{scale:.86,action:p<.43?'thinking':p<.83?'jumping':'landing',
    p:seg(p,.43,.83),seconds:t,lift:106*q}),{x:272,y:484,zoom:1+.04*q,dy:18*q})+
   label('CẢ THẾ GIỚI',270,116,{hook:true,size:46,weight:900})+
   label('CÙNG NHẢY?',270,178,{hook:true,size:54,color:gold,weight:900})+
   (p<.43&&p>.10?label(p<.22?'3':p<.32?'2':'1',270,311,{size:62,color:aqua}):'');
 },
 spread(p,t){
  const q=ss(seg(p,.05,.81)),r=lerp(500,151,q);
  return starfield('#111E43',t)+planet(270,455+169*(1-q),r,{pan:t*.033})+
   (q>.50?vectors(270,455+169*(1-q),r,seg(q,.50,.9)):'')+
   words('Ở KHẮP HÀNH TINH','Mỗi nơi một hướng')+
   label('Các hướng triệt bớt nhau',270,693,{size:24,color:aqua});
 },
 gather(p,t){
  const q=arcQ(p,.33,.83), z=ss(seg(p,.16,.53));
  return starfield('#19335B',t)+oval(270,752+2*q,440,302,'#568BAE')+
   path('M0 568Q254 479 540 546V960H0Z','#58736F')+
   stroke('M0 568Q254 479 540 546','#9FD0A8',5)+
   camera(Array.from({length:16},(_,i)=>person(44+i*29,557-32*Math.sin(i/16*Math.PI),.57,i,q)).join('')+
     tomhung(252,499,{scale:.66,action:p<.33?'explaining':p<.83?'jumping':'landing',seconds:t,p:seg(p,.33,.83),lift:92*q}),
     {x:272,y:526,zoom:1+.12*z})+
   arrow(417,326,417,257,aqua,5)+arrow(421,562,421,600,gold2,5)+
   words('CÙNG MỘT VÙNG','Đẩy cùng một hướng');
 },
 mass(p,t){
  const q=ss(seg(p,.07,.86));
  return starfield('#111D3F',t)+planet(360,458,lerp(70,123,q),{pan:t*.027})+
   Array.from({length:10},(_,i)=>person(66+i%4*22,425+Math.floor(i/4)*27,.27,i,0)).join('')+
   stroke('M69 602H479','#A2BBD2',3)+Array.from({length:15},(_,i)=>stroke('M'+(70+i*29)+' 592v22','#9FB8D1',2)).join('')+
   oval(68,602,8,8,teal)+oval(lerp(69,477,q),602,8,8,gold)+
   words('KHỐI LƯỢNG CHÊNH LỆCH','Hơn 10 nghìn tỷ lần')+
   label(p>.51?'Độ lùi ≈ 2,4 × 10⁻¹⁴ m':'8 tỷ × 60 kg mỗi người',270,674,{size:26,color:gold});
 },
 land(p,t){
  const q=p<.44?1-seg(p,.03,.44)**2:0,k=seg(p,.44,.94);
  return camera(plaza(p,t,q,p>.44?1-seg(p,.44,.6):0),{x:270,y:526,zoom:1+.055*q})+
   contactPulse(270,603,k,{radius:338,ry:.32})+contactPulse(270,606,clamp(k*1.31-.16),{radius:310,color:aqua,ry:.32})+
   words('VỀ LẠI MẶT ĐẤT','Cú đáp trả xung lực');
 },
 payoff(p,t){
  const q=ss(seg(p,.42,.98)),world=planet(270,442,lerp(256,133,q),{pan:t*.024})+
    oval(270,453,237,148,'none','stroke="#8AAFC8" stroke-width="2" opacity="'+q+'" transform="rotate(-15 270 453)"');
  return starfield('#14234D',t)+world+
   group(plaza(p,t,0)+tomhung(277,586,{scale:.87,action:'observing',seconds:t,p}),'opacity="'+(1-q)+'"')+
   words('RUNG NGAY DƯỚI CHÂN','Quỹ đạo gần như cũ');
 }
};
