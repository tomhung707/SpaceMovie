import {aqua, gold, cream, warm, clamp, lerp, seg, ss, group, place, rect, oval, path, stroke, label, arrow} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {hash} from '/core/lib.js';

export const assets=['tomhung'];
export const events=[
 {shot:'hook',at:.31,kind:'interaction',reason:'TomHưng chỉ vào kiến cạnh đế giày'},
 {shot:'dive',at:.41,kind:'zoom',reason:'Máy quay vượt đường khâu vào mép đất'},
 {shot:'forest',at:.43,kind:'reveal',reason:'Lá trước trượt để lộ giọt sương'},
 {shot:'drop',at:.37,kind:'interaction',reason:'Mép nước võng khi TomHưng chạm chân'},
 {shot:'ratio',at:.44,kind:'science',reason:'Mặt cắt mở để lộ lớp ô thể tích'},
 {shot:'payoff',at:.45,kind:'landing',reason:'TomHưng bước qua lá khô bên giọt'}
];
const soil='#254638', deep='#0C2433', mint='#81D987', leaf='#499368', sky='#194B50', ochre='#91734E';
const camera=(world,sx,sy,z)=>group(world,'transform="translate(270 478) scale('+z+') translate('+(-sx)+' '+(-sy)+')"');
const edge=(t)=>path('M0 542Q160 519 340 552T540 554V960H0Z',soil)+
 Array.from({length:31},(_,i)=>oval((hash(i+89)*610-t*8*(i%3+1)+610)%610-25,541+hash(i+179)*125,3+hash(i)*13,2+hash(i+4)*5,i%3?'#47654D':ochre)).join('');
const cue=(a,b)=>label(a,45,126,{size:46,align:'start',hook:true,weight:900})+
 label(b,45,180,{size:50,color:gold,align:'start',hook:true,weight:900});
const small=(s,x,y,color=cream)=>label(s,x,y,{size:25,color,weight:800});
const shoe=()=>path('M-292 381Q-93 340 34 447L117 482Q156 502 164 541Q173 568 140 575L-292 575Z','#ABC4A6')+
 path('M-292 541Q-70 526 155 539L164 550Q163 575 125 581H-292Z','#233B3A')+
 stroke('M-91 455Q-24 447 56 482','#EBE7C0',7,'stroke-dasharray="9 7"')+
 stroke('M-260 550H129','#697A60',4,'stroke-dasharray="13 8"');
function ant(x,y,s,t){
 const cycle=t*13;
 const legs=[[-8,-4],[-1,0],[9,2]].map(([a,b],i)=>{
  const step=Math.sin(cycle+i*2)*4;
  return stroke('M'+a+' 0l'+(-7+step)+' -13 -8 2M'+a+' 0l'+(-9-step)+' 14 7 5','#4C272C',2.9);
 }).join('');
 return place(legs+oval(-12,0,9,7,'#744536')+oval(0,0,7,5,'#A75D40')+
  oval(11,-1,7,6,'#B57049')+stroke('M15 -4l7 -7 4 2M15 2l9 6 4 -3','#5D3B36',2),x,y,s,-8);
}
function blade(x,y,s,bend,detail=true){
 const d='M-13 13Q-37 -111 '+(bend-15)+' -251Q'+(bend+8)+' -174 31 14Z';
 return place(path(d,leaf)+path('M3 12Q-6 -104 '+bend+' -245Q3 -105 20 13Z','#67B677')+
  (detail?stroke('M2 12Q-8 -97 '+bend+' -233','#ACE0A3',2)+
   [-52,-83,-113,-139,-165].map((y,i)=>stroke('M'+(i*1.2)+' '+y+'l'+(i%2?15:-17)+' -20','#74C782',2)).join(''):''),
  x,y,s,0);
}
const stems=[[7,640,2.4,-15],[89,588,1.9,17],[184,570,1.53,-39],[372,583,1.73,45],[479,621,2.34,-15],[543,662,2.2,14]];
function grove(t,travel=0,scale=1){
 return rect(0,0,540,960,deep)+oval(281,308,285,303,sky)+
 stems.map(([x,y,s,b],i)=>place(blade(0,0,s*scale,b,false),x-travel*(i%2?.16:.35),y-49,.79)).join('')+
 edge(t)+stems.map(([x,y,s,b],i)=>blade(x-travel*(i%2?1.05:.68),y,s*scale,b+Math.sin(t*2+i)*8)).join('')+
 Array.from({length:12},(_,i)=>oval((hash(i+407)*593+79-t*13)%593-42,290+hash(i+121)*290,2+i%2,2+i%2,'#DEE591','opacity=".74"')).join('');
}
function droplet(x,y,s=1,flex=0){
 const shape='M-104 25Q-110 -16 -66 -58Q-30 -97 3 -115Q49 -78 82 -48Q119 -16 103 29Q86 76 7 79Q-78 77 -104 25Z';
 return place(group(path(shape,'#79DDED')+path('M-91 24Q-35 72 35 56Q80 48 100 25Q87 71 14 78Q-73 78 -91 24Z','#39A5AE')+
  stroke('M-64 -19Q-47 -51 -22 -61','#EBFFF6',12)+oval(64,23,12,9,'#BDF3E7')+
  path('M-76 52Q-54 72 -29 74','#46B5B9'),'transform="scale('+(1+flex*.13)+' '+(1-flex*.14)+')"'),x,y,s);
}
function gridCube(x,y,n,k,col){
 const sx=23*k, tx=n*sx, d=14*k;
 let out=path('M0 0L'+d+' '+(-d)+'h'+tx+'L'+tx+' 0Z',col[0])+
 path('M'+tx+' 0l'+d+' '+(-d)+'v'+tx+'l'+(-d)+' '+d+'Z',col[1])+rect(0,0,tx,tx,col[2],0);
 for(let i=0;i<=n;i++){
  const v=i*sx;
  out+=stroke('M0 '+v+'H'+tx+'M'+v+' 0V'+tx,'#D4E8BE',1.4);
 }
 return place(out,x,y);
}
export const scenes={
 hook(p,t){
  const q=ss(seg(p,0,.65)), travel=26*q;
  return rect(0,0,540,960,deep)+oval(300,405,295,241,sky)+edge(t)+
   place(shoe(),74-travel,19)+blade(466,587,1.23,13)+blade(390,592,.66,-11)+
   ant(353-travel*.3,559,1.01,t)+stroke('M335 573h54',gold,3,'stroke-dasharray="4 6"')+
   tomhung(226-travel,500,{scale:.76,action:'pointing',p,seconds:t})+cue('NHỎ BẰNG','MỘT CON KIẾN?');
 },
 dive(p,t){
  const u=ss(seg(p,.01,.81)), z=Math.exp(Math.log(11)*u);
  const near=ss(seg(u,.24,.74));
  const sx=lerp(284,350,u),sy=lerp(543,560,u);
  const ax=270+(350-sx)*z,ay=478+(560-sy)*z;
  const lay=grove(t,36*(1-near),.91+.09*near);
  const far=rect(0,0,540,960,sky)+edge(t)+camera(place(shoe(),162,12)+
   stroke('M145 583q105 -39 231 -21','#B8A66E',5)+
   oval(333,557,9,4,'#BBA473')+oval(367,571,13,8,'#6E835D')+
   ant(350,560,1.16,t)+blade(406,583,.67,16,false),sx,sy,z);
  return lay+group(far,'opacity="'+(1-near)+'"')+
    group(ant(lerp(ax,293,near),lerp(ay,537,near),lerp(1.75,2.22,near),t),'opacity="'+near+'"')+
    oval(ax,ay,31+51*u,31+51*u,'none','stroke="'+gold+'" stroke-width="2" opacity="'+(1-near)*.65+'"')+
    small(near>.63?'Tầm nhìn 5 mm':'Bám theo con kiến',270,117,gold);
 },
 forest(p,t){
  const u=ss(seg(p,.04,.93)), shift=125*u;
  return grove(t,shift,1.03)+
   place(path('M335 422Q434 355 594 460Q477 506 335 445Z','#4C9163')+stroke('M356 440Q450 397 525 442','#9CD68C',3),-80*u,0)+
   droplet(425-82*u,419-8*u,.49+.13*u)+
   tomhung(124+52*u,571,{scale:.54,action:'walking',p:u,seconds:t})+
   small('Một cọng cỏ',266,115)+small('50 mm  /  bạn 5 mm',269,149,gold)+
   blade(560-117*u,693,1.97,40);
 },
 drop(p,t){
  const q=ss(seg(p,.06,.39)), recoil=Math.sin(seg(p,.38,.7)*Math.PI)**2;
  return grove(t,70,.88)+path('M0 594Q176 548 354 581T540 573L540 637Q320 662 0 651Z','#6E985E')+
   stroke('M0 615Q185 567 358 610t192 -16','#AAC778',5)+
   droplet(350,490,1.48,.7*recoil)+
   tomhung(131+36*q-11*recoil,550,{scale:.70,action:p<.37?'inspecting':'reaction',p,seconds:t})+
   stroke('M205 591Q229 578 246 560',gold,3,'stroke-dasharray="7 6"')+
   small('Sức căng bề mặt',270,138,gold);
 },
 ratio(p,t){
  const q=ss(seg(p,.10,.75)), count=p>.44?'Diện tích ∝ L²':'Cùng một hình';
  return rect(0,0,540,960,'#103845')+oval(270,428,223,239,'#1E5E59')+
   gridCube(80,363,5,1.3,['#96C893','#307961','#5EAC78'])+
   gridCube(345+25*q,434+22*q,5,lerp(.86,.35,q),['#F0BA7A','#9F6255','#BF865F'])+
   arrow(250,452,341,452,gold,4)+small(count,270,154)+
   small(p>.60?'Khối lượng ∝ L³':'Thu nhỏ đồng dạng',269,600,gold);
 },
 payoff(p,t){
  const q=ss(seg(p,.12,.76)), b=seg(p,.54,.96);
  const bridge=path('M35 596Q178 456 444 545Q474 574 477 606Q208 530 35 623Z','#B09759')+
    stroke('M52 599Q202 490 457 586','#E5C574',4);
  const world=grove(t,49,.85)+droplet(388,463,1.2)+bridge+
   tomhung(113+214*q,564-64*Math.sin(q*Math.PI),{scale:.63,action:q<1?'walking':'observing',p:q,seconds:t});
  return world+group(rect(0,0,540,960,deep)+oval(303,403,280,221,sky)+edge(t)+place(shoe(),74,19)+
    blade(395,581,.75,14)+oval(438,574,7,8,'#ACE9E2')+ant(351,568,.91,t),'opacity="'+b*.86+'"')+
    small('Khu vườn vẫn vậy',268,121)+small('Đổi tỷ lệ, đổi đường đi',268,161,gold);
 }
};
