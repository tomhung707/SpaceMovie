import {rect,oval,path,stroke,group,label,title,arrow,camera,seg} from './lib/art.mjs';
import {starfield,planet,contactPulse} from './lib/world.mjs';
import {tomhung} from './lib/tomhung.mjs';

export const assets=['tomhung','contact-pulse','teaching-earth','flat-camera'];
const ink='#F6F8FF', pale='#C7DAEC', teal='#83F3E3', gold='#FFD493', edge='#6388A8', shadow='#0D1829';
const mix=(a,b,k)=>a+(b-a)*k;
const opacity=(svg,k)=>group(svg,`opacity='${k}'`);
const shot=(draw)=> (input,seconds=0)=>typeof input==='number'?draw(input,seconds):draw(input.p,input.t ?? 0);
const move=(svg,zoom,dx=0,dy=0)=>camera(svg,{x:270,y:480,zoom,dx,dy});
const host=(x,y,scale,action,p,t)=>tomhung(x,y,{scale,action,p,seconds:t,lift:0});
const top=(text)=>rect(26,77,488,100,shadow,22)+label(text,270,139,{size:34,color:ink,weight:800});
const band=(main,caption,color=teal)=>rect(36,557,468,137,shadow,18)+rect(54,577,4,95,color,2)+label(main,270,611,{size:caption?38:34,color,weight:800})+(caption?label(caption,270,679,{size:22,color:ink,weight:700}):'');

function room(p,mars){
  const sky=mars?'#401F2F':'#102B4A';
  const ridge=mars?'#673643':'#214666';
  return rect(0,0,540,960,'#101A2C')+rect(0,183,540,269,sky)+opacity(starfield(ink,p*.16),.23)+(mars?oval(436-12*p,254,29,29,'#D88A68'):planet(433-12*p,267,57,{pan:p*.12,id:'teaching-earth'}))+path(`M0 395 Q120 ${335+12*p} 238 378 T540 360 V452 H0 Z`,ridge)+rect(0,412,540,26,'#1B3045')+rect(0,438,540,522,'#1A2B40')+path('M0 484 H540 V548 H0 Z','#253B50')+stroke(`M0 532 H540 M${96-16*p} 484 L${34-24*p} 548 M${443-16*p} 484 L${504-24*p} 548`, '#3C5670',2);
}
const crossfade=(p,k)=>room(p,false)+opacity(room(p,true),k);
const padTop=(load)=>460+10*load;
function scale(x,load,color){
  const y=padTop(load);
  const spring=(s)=>stroke(`M${s} ${y+8} l5 3 -10 3 10 3 -5 3 V490`,color,2.6);
  return oval(x,499,115,11,'#101D2E')+rect(x-105,487,210,10,'#46617B',5)+spring(x-59)+spring(x+59)+rect(x-107,y,214,9,color,4)+rect(x-94,y+9,188,4,'#31506B',2);
}
const force=(x,foot,length,color)=>arrow(x,foot-length-7,x,foot-7,color,7);
const reading=(onMars)=>onMars?band('60 kg','CHUẨN SAO HỎA'):band('≈ 23 kg','CHUẨN TRÁI ĐẤT',gold);

export const events=[
  {shot:'hook',at:.35,kind:'landing',reason:'Bước chân chạm bàn cân.'},
  {shot:'hook',at:.56,kind:'reveal',reason:'Số chỉ xuất hiện sau khi bàn cân ổn định.'},
  {shot:'earth',at:.32,kind:'science',reason:'Lực ép xuống làm lò xo nén.'},
  {shot:'mars',at:.46,kind:'science',reason:'Lực ép và độ nén cùng giảm khi chuyển sang Sao Hỏa.'},
  {shot:'ref',at:.54,kind:'science',reason:'Hai lực cùng giảm, hai cánh tay đòn vẫn cân bằng.'},
  {shot:'payoff',at:.57,kind:'interaction',reason:'Bấm nút để đổi hiệu chuẩn sang Sao Hỏa.'},
  {shot:'ending',at:.61,kind:'interaction',reason:'TomHưng đẩy chiếc cân vào hộc.'}
];

export const scenes={
  hook:shot((p,t)=>{
    const step=seg(p,.03,.35), load=.38*seg(p,.35,.48), y=padTop(load);
    const x=mix(128,270,step), pose=p<.35?'walking':p<.49?'landing':'observing';
    const pulse=p>.35&&p<.53?contactPulse(270,y,seg(p,.35,.53),{color:gold,radius:42}):'';
    const set=scale(270,load,gold)+pulse+host(x,y-7*Math.sin(Math.PI*step),.79,pose,p,t);
    return move(room(p,true)+set,1+.065*seg(p,.35,1),8*(1-step))+rect(19,43,502,145,shadow,23)+title('LÊN SAO HỎA','CÂN CÒN BAO NHIÊU?')+(p<.56?band('—','CHUẨN TRÁI ĐẤT',gold):reading(false));
  }),
  earth:shot((p,t)=>{
    const step=seg(p,0,.28), load=seg(p,.28,.46), y=padTop(load);
    const push=opacity(force(331,y,102*load,teal),seg(p,.28,.38));
    const set=scale(270,load,teal)+host(mix(147,235,step),y-6*Math.sin(Math.PI*step),.78,p<.28?'walking':'observing',p,t)+push;
    return move(room(p,false)+set,1+.09*seg(p,.28,1),0,-7*seg(p,.28,1))+top('CÂN ĐO LỰC ÉP')+band('60 kg','CHUẨN TRÁI ĐẤT');
  }),
  mars:shot((p,t)=>{
    const k=seg(p,.19,.68), load=mix(1,.38,k), y=padTop(load);
    const old=opacity(stroke('M349 361 H372 M370 361 V463 M349 463 H372',pale,2,`stroke-dasharray='4 5'`),.58*k);
    const set=scale(270,load,gold)+host(235,y,.78,'idle',p,t)+old+force(331,y,102*load,gold);
    return move(crossfade(p,k)+set,1+.075*k,-8*k)+top('LỰC ÉP TRÊN SAO HỎA')+band(`${Math.round(load*100)}%`,'SO VỚI TRÁI ĐẤT',gold);
  }),
  ref:shot((p,t)=>{
    const k=seg(p,.32,.69), length=mix(46,46*.38,k);
    const stand=path('M270 463 L240 533 H300 Z','#6D8DAA')+rect(139,479,252,7,edge,3)+oval(270,482,8,8,ink);
    const pans=rect(92,454,125,8,teal,4)+rect(325,454,125,8,teal,4)+stroke('M149 462 V482 M390 462 V482',edge,4);
    const standard=path('M354 454 L362 412 H413 L421 454 Z',gold)+oval(387,412,14,10,gold)+oval(387,410,8,4,'#415063');
    const forces=arrow(154,489,154,489+length,teal,5)+arrow(388,489,388,489+length,teal,5);
    const set=stand+pans+standard+forces+host(154,454,.70,p<.47?'observing':'pointing',p,t);
    return move(crossfade(p,k)+set,mix(1.08,1,seg(p,0,.4)))+top('HAI BÊN CÂN BẰNG')+band('60 kg','KHỐI LƯỢNG');
  }),
  payoff:shot((p,t)=>{
    const calibrated=p>=.57, y=padTop(.38), reach=seg(p,.25,.56), glow=seg(p,.57,.72);
    const control=stroke('M320 464 V389 Q320 370 304 370',edge,6)+rect(281,357,31,26,'#344D65',8)+oval(291,369,8,8,calibrated?teal:gold);
    const feedback=calibrated?opacity(oval(291,369,9+18*glow,9+18*glow,'none',`stroke='${teal}' stroke-width='2'`),1-glow):'';
    const set=scale(270,.38,gold)+control+host(218+20*reach,y,.79,p<.28?'observing':p<.79?'pointing':'reaction',p,t)+feedback;
    return move(room(p,true)+set,1+.08*seg(p,.25,.65),-4*reach)+top('CHỈNH CÂN CHO SAO HỎA')+reading(calibrated);
  }),
  ending:shot((p,t)=>{
    const push=seg(p,.32,.86), x=mix(259,400,push);
    const cubby=rect(354,379,170,126,'#56718A',14)+rect(365,389,150,105,'#101C2B',10);
    const stored=`<defs><clipPath id='ending-cubby'><rect x='0' y='387' width='512' height='110'/></clipPath></defs>`+group(scale(x,0,gold),`clip-path='url(#ending-cubby)'`);
    const lip=rect(354,493,170,14,'#718CA4',6);
    const actor=host(mix(131,185,seg(p,.18,.32))+105*push,484,.73,p<.18?'reaction':p<.32?'walking':p<.86?'pointing':'idle',p,t);
    return move(room(p,true)+cubby+stored+lip+actor,1,-12*push)+top('CẤT CÂN THÔI!')+band('60 kg','KHỐI LƯỢNG VẪN VẬY');
  })
};
