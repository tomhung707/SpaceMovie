import {aqua, blue, gold, warm, clamp, lerp, seg, ss, rect, oval, path, stroke, label, title, header, brand, camera, background, split, arrow, plate} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {ball, human, cabin, plane} from './lib/props.mjs';

export const assets=['tomhung','practice-ball','demonstrator','airliner','cabin','flat-camera'];
export const events=[
  {shot:'hook',at:.19,kind:'interaction',reason:'Bóng rời tay trong khoang'},
  {shot:'hook',at:.81,kind:'landing',reason:'Bóng trở lại bàn tay'},
  {shot:'carry',at:.28,kind:'reveal',reason:'Ba vector vận tốc ngang hiện cùng nhau'},
  {shot:'cabin',at:.75,kind:'landing',reason:'Bóng trở lại vị trí ban đầu'},
  {shot:'ground',at:.18,kind:'zoom',reason:'Mở góc camera ngoài máy bay'},
  {shot:'accelerate',at:.40,kind:'science',reason:'Khoảng lệch bắt đầu tăng khi khoang tăng tốc'},
  {shot:'payoff',at:.73,kind:'interaction',reason:'TomHưng bắt lại bóng'},
];
const toss=p=>4*p*(1-p);
const sky=(t)=>background('air',t)+Array.from({length:5},(_,i)=>
  oval((535+i*101-t*(12+i*4))%665-55,295+47*i,41+i*3,9+i,'#B8E6EE','opacity=".21"')).join('');
const cabinY=626;
export const scenes={
  hook(p,t){
    const q=seg(p,.19,.81);
    const inside=cabin(cabinY,t)+tomhung(177,535,{scale:.71,action:q>0&&q<1?'observing':'holding',seconds:t,p})+
      ball(220,566-164*toss(q),22,t*85);
    return sky(t)+brand('TRONG KHOANG')+title('TRÊN MÁY BAY','BÓNG RƠI VỀ ĐÂU?')+
      camera(inside,{x:270,y:450,zoom:1+.055*ss(p)});
  },
  carry(p,t){
    const shown=p>.28;
    return sky(t)+brand('TRƯỚC KHI TUNG')+header('CÙNG TỐC ĐỘ NGANG','Khoang, bạn, quả bóng')+
      cabin(cabinY,t)+tomhung(159,534,{scale:.66,action:'holding',seconds:t,p})+ball(212,567,19)+
      (shown?arrow(351,285,438,285,aqua)+arrow(269,433,356,433,aqua)+arrow(241,564,328,564,aqua):'')+
      plate('Cùng hướng',266,680,{color:aqua});
  },
  cabin(p,t){
    const q=seg(p,.12,.75), h=toss(q);
    const scene=cabin(cabinY,t)+human(200,599,.90,q,q>0&&q<1?'throw':'standing')+
      stroke('M230 350V542','#334D6B',3,'stroke-dasharray="7 8"')+
      ball(230,529-158*h,22,t*60)+arrow(286,409,286,476,'#D05245');
    return sky(t)+brand('CAMERA TRONG KHOANG')+header('BAY THẲNG ĐỀU','Bóng lên rồi xuống')+
      camera(scene,{x:232,y:451,zoom:1+.055*h});
  },
  ground(p,t){
    const q=seg(p,.18,.88), h=toss(q);
    const x=328+145*q,y=555-147*h;
    return sky(t)+brand('CÙNG MỘT CÚ TUNG')+header('ĐỔI GÓC NHÌN','Hai quỹ đạo')+split(220,661)+
      label('Trong khoang',138,268,{size:24,color:aqua})+label('Dưới đất',402,268,{size:24,color:blue})+
      stroke('M138 382V566','#9DEADC',3,'stroke-dasharray="8 8"')+
      stroke('M328 555Q400.5 261 473 555','#97CFF7',3,'stroke-dasharray="7 8"')+
      ball(138,555-147*h,19,60*q)+ball(x,y,19,60*q)+
      plane(x,585,.24)+oval(138,609,54,8,'#5B91AC');
  },
  accelerate(p,t){
    const q=seg(p,.16,.84), drift=110*seg(p,.4,.84)**2;
    const inside=cabin(cabinY,t)+human(251,603,.85,q,q>0&&q<1?'throw':'standing')+
      ball(277-drift,541-159*toss(q),23,t*35)+stroke('M277 402V582','#799AB1',3,'stroke-dasharray="7 7"')+
      (drift>8?arrow(277,598,277-drift,598,warm):'');
    return sky(t)+brand('KHI KHOANG TĂNG TỐC')+header('MÁY BAY TIẾN THÊM','Bóng lệch về đuôi')+
      camera(inside,{x:270,y:454,zoom:1+.045*ss(q)})+arrow(384,270,472,270,aqua)+label('Mũi máy bay',397,242,{size:23,color:aqua});
  },
  payoff(p,t){
    const q=seg(p,.08,.73), inside=cabin(656,t)+tomhung(207,557,{action:q<1?'observing':'holding',p,seconds:t,scale:.86})+
      ball(259,598-141*toss(q),24,t*63);
    return sky(t)+brand('KẾT QUẢ')+header('BAY THẲNG ĐỀU','Bóng đi cùng bạn')+
      camera(inside,{x:240,y:490,zoom:1+.07*ss(p)});
  },
};
