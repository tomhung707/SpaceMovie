import {aqua, cream, gold, warm, clamp, seg, ss, group, place, path, oval, rect, stroke, label, arrow, camera} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {contactPulse} from './lib/world.mjs';
import {hash} from '/core/lib.js';

export const assets=['tomhung','contact-pulse','flat-camera'];
export const events=[
 {shot:'hook',at:.23,kind:'jump',reason:'TomHưng bật khỏi vạch chạy'},
 {shot:'slow',at:.27,kind:'science',reason:'Gợn tách ra và chạy vượt nguồn'},
 {shot:'exact',at:.37,kind:'reveal',reason:'Các mép vòng dồn tại đầu nguồn'},
 {shot:'over',at:.75,kind:'impact',reason:'Biên nón đến chỗ người quan sát'},
 {shot:'air',at:.46,kind:'zoom',reason:'Zoom vào lớp không khí bị nén'},
 {shot:'payoff',at:.56,kind:'interaction',reason:'Chỉ mốc phân chia Mach một'}
];
const dusk='#3A294A', night='#1E244C', heat='#FFA670', chalk='#F5E8CD';
function titleline(t, small, color=gold){
 return label(t,38,109,{align:'start',size:44,weight:900,hook:small})+
   (small?label('TỐC ĐỘ ÂM THANH?',38,164,{align:'start',size:43,weight:900,color,hook:true}):'');
}
function ribbon(s,y=217,col=cream){return label(s,44,y,{align:'start',size:25,weight:800,color:col});}
function track(t,s=1){
 const travel=t*130*s;
 return rect(0,0,540,960,night)+oval(416,282,74,74,'#EAA076')+
  path('M0 465L94 377L172 433L264 366L356 410L445 353L540 414V626H0Z','#654765')+
  path('M0 520L155 460L279 482L404 452L540 479V960H0Z','#4D3F65')+
  path('M0 589Q225 505 540 536V960H0Z','#65445E')+
  stroke('M0 590Q226 507 540 536','#BD8B86',6)+stroke('M0 652L540 612','#BD8B86',3)+
  Array.from({length:13},(_,i)=>{
   const x=(i*71+850-travel%850)%850-140;
   return stroke('M'+x+' '+(626-x*.065)+'l31 -3','#E2AA91',4);
  }).join('')+
  Array.from({length:8},(_,i)=>{
   const x=(hash(i+70)*645+645-travel*1.16%645)%645-64;
   return oval(x,631+hash(i+122)*27,2+i%4,1+i%3,'#B88B88');
  }).join('');
}
const marker=(x,y,t,action='running')=>tomhung(x,y,{scale:.77,action,p:seg(t,0,5),seconds:t});
function wavefield(x,y,t,mach){
 const phase=(t*1.45)%1;
 return Array.from({length:7},(_,i)=>{
   const r=(i+phase+.15)*29, x0=x-r*mach;
   return oval(x0,y,r,r,'none','stroke="'+(mach===1?'#FDCA80':'#93D8D9')+
     '" stroke-width="'+(i===1?3.0:1.7)+'" opacity="'+(.74-i*.062)+'"');
 }).join('');
}
const race=(t,spin)=>track(t,spin)+stroke('M0 653L540 608','#EFB08A',3);
export const scenes={
 hook(p,t){
  const go=ss(seg(p,.23,.63)), mx=150+137*go;
  return camera(race(t,go)+marker(mx,548,t,p<.23?'thinking':'running')+
   (go>0?wavefield(mx+98,511,t,.64):''),{x:265,y:507,zoom:1+.09*go,dx:-17*go})+
   titleline('CHẠY NHANH BẰNG',true)+ribbon('≈ 343 m/s ở 20 °C',235,gold);
 },
 slow(p,t){
  const mx=250+24*ss(p), yy=510;
  return race(t,1.1)+wavefield(mx+74,yy,t,.54)+marker(mx,555,t)+
   arrow(mx+91,458,427,458,aqua,4)+titleline('DƯỚI MACH 1',false)+
   ribbon('Gợn sóng chạy lên trước',169,aqua);
 },
 exact(p,t){
  const sx=330,sy=506;
  return race(t,1.36)+wavefield(sx,sy,t,1)+
   marker(sx-77,550,t)+(p>.37?stroke('M'+sx+' 391V613',gold,6,'opacity=".75"')+oval(sx,sy,8,8,gold):'')+
   titleline('ĐÚNG MACH 1',false)+ribbon('Các mép sóng dồn lại',169,gold);
 },
 over(p,t){
  const c=1.48, x=347+21*ss(p), y=443, dx=258, dy=dx/Math.sqrt(c*c-1);
  const k=seg(p,.75,.97);
  return rect(0,0,540,960,'#2B3053')+rect(0,409,540,71,'#65465F')+
   stroke('M0 446h540','#C8968A',3,'stroke-dasharray="14 12"')+
   wavefield(x,y,t,c)+path('M'+x+' '+y+'L'+(x-dx)+' '+(y-dy)+'L'+(x-dx)+' '+(y+dy)+'Z',
      '#FFBF79','opacity=".18"')+
   stroke('M'+(x-dx)+' '+(y-dy)+'L'+x+' '+y+'L'+(x-dx)+' '+(y+dy),gold,5)+
   oval(x,y,10,10,cream)+oval(167,625,12,12,aqua)+contactPulse(167,625,k,{radius:65,rx:1,ry:1,color:aqua})+
   titleline('VƯỢT MACH 1',false)+ribbon('Mặt sóng hình nón',167,gold)+
   label('Người nghe',167,676,{size:26,color:aqua});
 },
 air(p,t){
  const q=ss(seg(p,.04,.69)), lead=282+24*q;
  return rect(0,0,540,960,'#35264D')+oval(196,470,190,204,'#643D59')+
   path('M0 616Q135 322 217 360Q277 389 269 453Q247 513 301 558Q198 584 178 659H0Z','#DBAB90')+
   Array.from({length:9},(_,i)=>{
     const k=(i+t*1.3)%9,x=lead+k*(28-14*q);
     return stroke('M'+(x+22)+' '+(304+i%2*9)+'Q'+(x-40)+' 423 '+x+' 545T'+(x+36)+' 651',
       i%3?heat:gold,3,'opacity="'+(.39+i*.054)+'"');
   }).join('')+
   titleline('KHÔNG KHÍ BỊ NÉN',false)+ribbon('Vùng gần tốc độ âm thanh',169,heat);
 },
 payoff(p,t){
  const q=ss(seg(p,.16,.87));
  return track(t,0)+marker(150,559,t,p<.56?'observing':'pointing')+
   stroke('M277 346V610',gold,4,'stroke-dasharray="7 8"')+
   Array.from({length:3},(_,i)=>oval(264-i*24,473,13+i*23,13+i*23,'none','stroke="#F0B777" stroke-width="2"')).join('')+
   (q>.31?stroke('M489 465L322 352M489 465L322 578',aqua,4)+oval(489,465,8,8,aqua):'')+
   titleline('CÙNG TỐC ĐỘ?',false)+ribbon('Bắt kịp rồi mới vượt',170,gold);
 }
};
