import {aqua, cream, gold, warm, clamp, seg, ss, lerp, group, place, path, oval, rect, stroke, label, arrow, camera} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {planet,starfield,contactPulse} from './lib/world.mjs';
import {hash} from '/core/lib.js';

export const assets=['tomhung','teaching-earth','contact-pulse','flat-camera'];
export const events=[
 {shot:'hook',at:.58,kind:'reveal',reason:'Mực biển mất và bồn trũng hiện ra'},
 {shot:'basin',at:.42,kind:'zoom',reason:'Đi qua mép thềm ra toàn sống núi'},
 {shot:'habitat',at:.50,kind:'science',reason:'Môi trường biển mất còn nước sông tiếp tục'},
 {shot:'rain',at:.42,kind:'interaction',reason:'Các mũi tên bay hơi từ biển mất dần'},
 {shot:'heat',at:.51,kind:'reveal',reason:'Dải truyền nhiệt co lại'},
 {shot:'payoff',at:.56,kind:'zoom',reason:'Từ phao rút ra bồn đại dương'}
];
const rusty='#C2815B',light='#F1C28B';
const text=(a,b)=>label(a,270,101,{size:25,color:'#AEE8EC',weight:850})+label(b,270,170,{size:41,weight:900});
const buoy=(x,y,s,r)=>place(stroke('M0 13V-43','#744B53',8)+path('M0 -56L21 -66L20 -45L0 -36Z','#F3C471')+
  path('M-20 -4Q4 -11 22 1L26 20Q4 31 -21 19Z','#E78769','stroke="#683A47" stroke-width="4"')+
  rect(-22,9,47,8,'#FFF0C0',3)+oval(1,20,24,7,'#BC5F53'),x,y,s,r);
function basin(q=0,t=0,waterline=0){
 const fold=34*q;
 return rect(0,0,540,960,'#373B5A')+oval(428,260,61,61,'#E9AD7D')+
  path('M0 368L77 291L184 354L295 300L433 335L540 284V606H0Z','#624C63')+
  path('M0 433L98 360L199 516L278 572L333 491L445 519L540 385V960H0Z','#845362')+
  path('M0 433L98 360L199 516L278 572L333 491L445 519L540 385L540 523L437 602L331 579L275 647L176 586L88 417L0 506Z','#C48B67')+
  path('M0 523L83 450L176 628L272 675L338 601L442 637L540 529V960H0Z','#A76F62')+
  stroke('M100 392L185 544Q217 580 275 596L332 518L441 546L540 414','#EFBE8B',6)+
  stroke('M178 655Q239 714 274 697Q327 637 380 636T540 572','#774A59',5)+
  Array.from({length:19},(_,i)=>oval(22+hash(i+76)*510,600+hash(i+146)*260,3+i%4,2+i%3,'#614858')).join('')+
  (waterline>0?path('M0 '+waterline+'H540V960H0Z','#276B9D','opacity=".86"')+
    stroke('M0 '+waterline+'q110 -12 248 0t292 0','#96E4E3',4):'');
}
const fish=(x,y,s,t)=>place(oval(-1,0,34,14,'#9CC9CA','stroke="#204D70" stroke-width="3"')+
 path('M-30 -1l-24 '+(-21+Math.sin(t*5)*4)+' 3 21 -3 20Z','#75A9C4')+oval(16,-4,3,3,'#163553'),x,y,s);
export const scenes={
 hook(p,t){
  const q=ss(seg(p,.34,.92));
  return starfield('#262746',t)+planet(270,442,190+67*q,{pan:t*.036,water:1-q})+
   tomhung(106,605,{scale:.64,action:q<.65?'pointing':'reaction',p,seconds:t})+
   (q>.58?buoy(387,543+38*q,.62,17*q):'')+
   label('ĐẠI DƯƠNG',270,113,{hook:true,size:51,weight:900})+
   label('BIẾN MẤT?',270,177,{hook:true,size:59,color:gold,weight:900});
 },
 basin(p,t){
  const q=ss(seg(p,.06,.88));
  const terrain=basin(q,t)+buoy(112+13*q,371+38*q,.52,25)+
   [272,295,321,347,385].map((x,i)=>stroke('M'+(x-27)+' '+(603-i%2*14)+'L'+x+' '+(557-i%2*11)+'l31 17','#DFAA79',3)).join('');
  return camera(terrain,{x:315,y:534,zoom:1+.19*q,dx:-59*q,dy:29*q})+
   tomhung(126,553,{scale:.57,action:'telescope',seconds:t,p})+
   text('ĐÁY ĐẠI DƯƠNG LỘ RA','Có cả núi và rãnh');
 },
 habitat(p,t){
  const q=ss(seg(p,.24,.66));
  const wet=basin(0,t,365);
  const animals=Array.from({length:9},(_,i)=>fish(50+hash(i+8)*450+19*Math.sin(t+i),396+hash(i+14)*202,.47+(i%3)*.17,t+i)).join('');
  const river=stroke('M0 378Q52 389 71 423Q89 453 119 454Q146 456 183 522','#70C4DD',9)+
   stroke('M0 377Q53 386 71 420Q92 454 136 457','#D1F3DE',2);
  return basin(1,t)+group(wet+animals,'opacity="'+(1-q)+'"')+group(river,'opacity="'+q+'"')+
   text(q<.61?'MÔI TRƯỜNG BIỂN':'NƯỚC NGỌT CÒN LẠI',q<.61?'Cá mất nơi sống':'Sông vẫn chảy');
 },
 rain(p,t){
  const q=ss(seg(p,.23,.74));
  const cloud=(x,y,s)=>place(oval(-35,3,42,16,'#BED8D4')+oval(0,-13,47,25,'#D4E8DE')+oval(46,3,31,15,'#BFD9D2'),x,y,s);
  return rect(0,0,540,960,'#385777')+oval(413,273,56,56,'#F3BC8B')+
   path('M0 539Q115 520 204 563L309 554L383 414L540 534V960H0Z','#AB846E')+
   path('M0 563Q171 544 288 573L252 638H0Z','#4A9CC3','opacity="'+(1-q*.9)+'"')+
   cloud(133+25*p,354,.94)+cloud(358+28*p,327,1.1)+
   [83,143,199].map((x,i)=>arrow(x,555,x,457+q*57,aqua,4)).join('')+
   [330,369,408].map((x,i)=>stroke('M'+x+' '+(383+18*i)+'l-14 40','#B9EEF3',3,'stroke-dasharray="7 12"')).join('')+
   text('CHU TRÌNH NƯỚC ĐỔI','Thiếu nguồn bay hơi');
 },
 heat(p,t){
  const q=ss(seg(p,.21,.82));
  return starfield('#322947',t)+planet(279,461,171,{pan:.24+t*.022,water:1-q})+
   group(stroke('M173 416Q236 332 360 421T377 546Q232 621 166 515','#FFA671',6)+
    arrow(289,572,244,582,light,5),'opacity="'+(1-q)+'"')+
   [0,1,2].map((i)=>arrow(32+i*4,265+i*25,86+i*7,314+i*21,'#FDB87F',4)).join('')+
   text('NƯỚC GIỮ VÀ CHUYỂN NHIỆT','Mất bể đệm nhiệt');
 },
 payoff(p,t){
  const q=ss(seg(p,.27,.94)), terrain=basin(1,t)+buoy(333,546,1.08,28)+
    tomhung(123,578,{scale:.80,action:'observing',p,seconds:t});
  return starfield('#252644',t)+planet(270,447,174,{pan:.32+t*.023,water:0})+
   group(camera(terrain,{x:270,y:460,zoom:1-.09*q}),'opacity="'+(1-q)+'"')+
   text('TRÁI ĐẤT SAU GIẢ ĐỊNH','Mất nước, mất bể đệm');
 }
};
