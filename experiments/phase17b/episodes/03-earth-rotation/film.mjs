import {aqua, blue, cream, gold, warm, seg, ss, lerp, group, place, path, oval, rect, stroke, label, arrow, camera} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {human,building} from './lib/props.mjs';
import {planet,starfield,target} from './lib/world.mjs';

export const assets=['tomhung','teaching-earth','demonstrator','tower','flat-camera'];
export const events=[
 {shot:'hook',at:.17,kind:'text',reason:'Chủ thể và tốc độ quay gợi câu hỏi'},
 {shot:'ride',at:.62,kind:'impact',reason:'Xe phanh và người chúi'},
 {shot:'ground',at:.46,kind:'zoom',reason:'Đường chân trời cong lộ ra'},
 {shot:'curve',at:.46,kind:'science',reason:'Vectơ hướng tâm sáng lên'},
 {shot:'measure',at:.52,kind:'interaction',reason:'Con lắc đi qua tâm'},
 {shot:'payoff',at:.52,kind:'reveal',reason:'Máy quay trở về ly nước'}
];
const top=(a,b)=>label(a,270,107,{size:26,color:aqua})+label(b,270,157,{size:40,weight:900});
function glass(x,y,tilt=0,flux=0){
 return place(path('M-35 -82L-25 19Q0 27 25 19L35 -82Z','#96CCDD','stroke="#D9EFF0" stroke-width="3"')+
  path('M-29 -40L28 '+(-40+flux)+'L24 17Q0 24 -24 17Z','#3A91C2')+
  stroke('M-28 -40L28 '+(-40+flux),'#D4F6E5',4)+oval(0,-82,35,6,'none','stroke="#D9EFF0" stroke-width="3"'),x,y,1,tilt);
}
function street(t){
 return rect(0,0,540,960,'#203C65')+oval(437,314,46,46,'#F2BB79')+
  path('M0 509L108 389L173 458L288 378L399 434L540 376V591H0Z','#3F5274')+
  building(68,580,5,.73)+building(150,580,8,.53)+building(424,584,6,.73)+building(520,587,4,.65)+
  path('M0 583H540V960H0Z','#546786')+stroke('M0 583H540','#BBC4CD',4)+stroke('M0 648H540','#BBA89C',5,'stroke-dasharray="24 19"')+
  rect(320,546,138,89,'#705A63',9)+rect(315,537,147,15,'#C1A693',6)+glass(387,528,0,Math.sin(t*2)*.6);
}
function bus(t,brake){
 const speed=(t*92-64*brake)%590;
 return rect(0,0,540,960,'#292E56')+rect(35,228,470,389,'#375D90',32)+
  path('M34 451Q166 379 248 427T505 414V586H34Z','#6890AB')+
  group(place(building(100,524,4,.44)+building(300,528,5,.47)+building(540,524,3,.52),-speed,0)+
    place(building(100,524,4,.44)+building(300,528,5,.47)+building(540,524,3,.52),590-speed,0),
    'clip-path="inset(0 35px)"')+
  rect(0,529,540,431,'#554761')+rect(20,525,500,18,'#A195A6',7)+
  rect(136,536,104,112,'#98778E',18)+place(human(0,0,1.03,0,'standing'),200+29*brake,635,1,brake*16)+
  rect(335,552,140,61,'#8B646F',12)+glass(392+14*brake,530,15*brake,-27*brake);
}
export const scenes={
 hook(p,t){
  return camera(street(t)+tomhung(205,520,{scale:.80,action:'observing',p,seconds:t}),{x:287,y:473,zoom:1+.065*ss(p)})+
   label('TRÁI ĐẤT QUAY',270,108,{hook:true,size:47,weight:900})+label('SAO TA KHÔNG CẢM THẤY?',270,164,{hook:true,size:34,color:gold,weight:900})+
   label('Xích đạo ≈ 1.670 km/h',270,242,{size:25,color:aqua});
 },
 ride(p,t){
  const j=seg(p,.62,.69),rec=(1-ss(seg(p,.70,.92))),brake=j*rec;
  return bus(t,brake)+top(p<.62?'XE ĐI THẲNG ĐỀU':'XE PHANH','Lúc nào bạn cảm thấy?')+
   (p>.62?arrow(213,404,278,404,warm,5):'');
 },
 ground(p,t){
  const q=ss(seg(p,.11,.91)),z=seg(q,.24,.79);
  return starfield('#172642',t)+planet(270,500,lerp(402,168,q),{pan:lerp(.18,.29,q)})+
    group(camera(street(t)+tomhung(205,520,{scale:.79,action:'pointing',p,seconds:t}),{x:271,y:555,zoom:1-.20*q}),
    'opacity="'+(1-z)+'"')+
    (z>.32?target(270,500-lerp(402,168,q)*.69,20):'')+
    top('CÙNG CHUYỂN ĐỘNG','Người, phố và mặt đất');
 },
 curve(p,t){
  const angle=-.9+t*.43, radians=1.45, x=270+145*Math.cos(angle),y=441+145*Math.sin(angle);
  const ax=x-Math.sin(angle)*65,ay=y+Math.cos(angle)*65;
  return starfield('#162443',t)+planet(270,441,119,{tilt:t*8,pan:.19})+
   oval(270,441,145,145,'none','stroke="#749FC4" stroke-width="3" stroke-dasharray="8 8"')+oval(x,y,12,12,gold)+
   arrow(x,y,ax,ay,aqua,4)+(p>.46?arrow(x,y,lerp(x,270,.45),lerp(y,441,.45),warm,5):'')+
   top('ĐỔI HƯỚNG CHUYỂN ĐỘNG','Vẫn có gia tốc')+
   label('≈ 0,034 m/s² ở xích đạo',270,678,{size:26,color:gold});
 },
 measure(p,t){
  const a=Math.sin(t*2.6), f=ss(seg(p,.15,.84)),x=270+91*a;
  return rect(0,0,540,960,'#25375D')+oval(270,461,205,186,'#334B71')+
   oval(270,582,168,42,'#556B83')+stroke('M270 286L'+x+' '+(555-13*a*a),'#E0E4D3',4)+
   oval(x,555-13*a*a,20,20,gold)+oval(270,582,134,29,'none','stroke="#7CCCD2" stroke-width="3"')+
   group(stroke('M141 581H398','#BCE3E2',4),'transform="rotate('+(15*f)+' 270 582)"')+
   top('MỘT DẤU HIỆU ĐO ĐƯỢC','Con lắc và mặt đất');
 },
 payoff(p,t){
  const q=ss(seg(p,.06,.82));
  return starfield('#15284B',t)+planet(270,451,276-118*q,{pan:t*.023})+
   group(camera(street(t)+tomhung(208,525,{scale:.86,action:p<.52?'thinking':'holding',p,seconds:t}),{x:275,y:502,zoom:1+.10*q}),
    'opacity="'+q+'"')+top('QUAY ĐỀU, GIA TỐC NHỎ','Ly nước vẫn yên');
 }
};
