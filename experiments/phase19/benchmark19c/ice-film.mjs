import {hash} from '/core/lib.js';
import {arrow,camera,group,label,oval,path,place,rect,seg,ss,stroke} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';

export const assets=['tomhung','flat-camera','comparison-meter'];
export const events=[
  {shot:'hook',at:.30,kind:'impact',reason:'The pebble drops past the waterline'},
  {shot:'compare',at:.37,kind:'interaction',reason:'The scale tilts toward liquid water'},
  {shot:'lattice',at:.47,kind:'reveal',reason:'The molecules settle into the open structure'},
  {shot:'float',at:.31,kind:'science',reason:'The waterline marks the submerged volume'},
  {shot:'ending',at:.70,kind:'interaction',reason:'The floating ice taps the rim'},
];
const aqua='#77E7F6', white='#F4FBFF', deep='#183353', warm='#FFD399';
const grad=(id,a,b)=>`<defs><linearGradient id="${id}" x2=".18" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;
function sceneBack(id,t,cold=false) {
  return grad(id,cold?'#1A3153':'#233154',cold?'#1B5268':'#366782')+
    rect(0,0,540,960,'url(#'+id+')')+
    Array.from({length:24},(_,i)=>oval((hash(i+24)*580+t*(i%4+.3))%560,178+hash(i+161)*505,1.2+i%3*.5,1+i%2,
      '#A5EFFF','opacity="'+(.13+hash(i+121)*.34)+'"')).join('');
}
function desk(){
  return path('M0 653Q192 619 540 652V960H0Z','#234461')+
    stroke('M0 656Q240 627 540 655','#6492AB',4);
}
function ice(x,y,s,tilt=0) {
  return place(path('M-68-24L-35-66 40-61 71-25 61 46 13 68-62 37Z','#7BD8EF','stroke="#E9FCFF" stroke-width="5" stroke-linejoin="round"')+
    path('M-68-24L1-7 71-25 61 46 13 68 1 31-62 37Z','#4A9ABE','opacity=".68"')+
    stroke('M-68-24L1-7 71-25M1-7L13 68M-43-40l22-11M39 22l15-14','#D5FAFF',4),
    x,y,s,tilt);
}
function pebble(x,y,s){
  return place(path('M-31 13L-24-12 0-26 27-10 36 12 18 29-20 28Z','#937782',
    'stroke="#D4A3A0" stroke-width="4"'),x,y,s,18);
}
function glass(x,y,s,id,inside=''){
  return place(grad(id,'#79D9EF','#2D5E9D')+
    path('M-117-178L-79 132Q0 177 79 132L117-178Z','#547BA2','stroke="#CCF5FB" stroke-width="6"')+
    path('M-105-25L-78 127Q0 161 78 127L105-25Z','url(#'+id+')')+
    inside+oval(0,-25,105,24,'none','stroke="#CBC7FB" stroke-width="4"')+
    oval(0,-178,117,27,'none','stroke="#DAF6FF" stroke-width="6"')+
    stroke('M-85-159L-56 92m117 4l20-148','#E8FBFF',5,'opacity=".6"'),
    x,y,s);
}
function waterDots(x,y,r,t,p){
  return Array.from({length:9},(_,i)=>{
    const a=t*2+i*6.28/9,k=(r+i*2)*p;
    return oval(x+Math.cos(a)*k,y+Math.sin(a)*k*.46,3+i%3,3,aqua,'opacity=".7"');
  }).join('');
}
function scalePan(x,y,kind){
  return stroke(`M${x} 0V${y-62}M${x-48} ${y}l48 -62 48 62`,'#E8D4A1',4)+oval(x,y,56,11,'#CABDA8')+
    (kind==='ice'?ice(x,y-37,.52):rect(x-40,y-72,80,61,'#65A9DB',9,'stroke="#DCF5FF" stroke-width="4"'));
}
function fish(x,y,c,flip){
  return place(oval(0,0,21,11,c)+path('M-13 0L-36-15V14Z',c)+oval(12,-1,2.5,2.5,deep),x,y,1,0)
    .replace('scale(1)','scale('+(flip?-1:1)+' 1)');
}
const heading=(text,size=38)=>label(text,270,102,{color:white,size,weight:900});
const host=(x,y,t,p,action='pointing',s=.68)=>tomhung(x,y,{scale:s,action,p,seconds:t});

export const scenes={
  hook(p,t){
    const drop=ss(seg(p,.05,.68)), bob=7*Math.sin(t*2.2);
    return sceneBack('i-hook',t)+desk()+
      camera(glass(339,428,1.24,'hook-glass',ice(24,-33+bob,.63,-10)+pebble(-40,13+88*drop,.62)+
        waterDots(-38,-16,56,t,1-drop)),{x:339,y:428,zoom:1+.05*ss(p)})+
      host(111,585,t,p,p>.42?'surprised':'observing',.78)+
      label('VÌ SAO',270,99,{size:47,color:white,weight:900,hook:true})+
      label('BĂNG NỔI?!',270,169,{size:63,color:aqua,weight:900,hook:true});
  },
  compare(p,t){
    const tilt=-1+9*ss(seg(p,.15,.78));
    return sceneBack('i-compare',t)+desk()+
      path('M270 391L210 628H330Z','#4D6980','stroke="#91BBC8" stroke-width="4"')+
      place(stroke('M-161 0H161','#F8CA8D',10)+scalePan(-144,105,'ice')+scalePan(147,105,'water'),270,382,1,tilt)+
      host(97,612,t,p,'pointing',.61)+heading('CÙNG THỂ TÍCH')+
      label('BĂNG',124,312,{size:25,color:aqua,weight:850})+
      label('NƯỚC LỎNG',412,312,{size:25,color:warm,weight:850});
  },
  lattice(p,t){
    const q=ss(seg(p,.14,.78)),targets=[[104,302],[227,270],[352,284],[435,368],
      [104,463],[225,433],[348,449],[435,539],[145,605],[272,602],[389,613]];
    const points=targets.map(([x,y],i)=>[x+(1-q)*((270-x)*.36+Math.sin(t*2+i)*26),
      y+(1-q)*((440-y)*.33+Math.cos(t*2+i)*23)]);
    const connectors=[[0,1],[1,2],[2,3],[0,4],[1,5],[2,6],[3,7],[4,5],[5,6],[6,7],[4,8],[5,9],[7,10],[8,9],[9,10]];
    return sceneBack('i-lattice',t,true)+heading('MẠNG BĂNG THƯA HƠN',35)+
      connectors.map(([a,b])=>stroke(`M${points[a][0]} ${points[a][1]}L${points[b][0]} ${points[b][1]}`,
        '#D8F6FF',3,'opacity="'+(.18+.59*q)+'"')).join('')+
      points.map(([x,y],i)=>oval(x,y,17+i%2*4,17+i%2*4,i%4===0?warm:'#64C7E3',
        'stroke="#CEF4FD" stroke-width="3"')).join('');
  },
  float(p,t){
    const q=ss(p),bob=9*(1-q)*Math.sin(t*4);
    return sceneBack('i-float',t)+desk()+
      glass(343,429,1.20,'float-glass',ice(31,1+bob,.95,8))+
      stroke('M169 400H494',aqua,3,'stroke-dasharray="5 8" opacity=".69"')+
      arrow(174,493,344,474,warm,4)+host(102,599,t,p,'pointing',.73)+
      heading('PHẦN LỚN NẰM DƯỚI',35);
  },
  lake(p,t){
    const phase=ss(p);
    return sceneBack('i-lake',t,true)+
      path('M0 373L119 251 188 330 263 282 331 343 451 252 540 354V960H0Z','#567CA2')+
      path('M0 432Q117 389 207 424T396 424L540 392V960H0Z','#24476D')+
      path('M0 439Q117 412 210 433T406 431L540 406V466Q418 478 310 486T0 475Z','#93E6F5','stroke="#CEF8FF" stroke-width="4"')+
      path('M0 642Q116 619 243 659T540 643V960H0Z','#223750')+
      fish(122+175*phase,542,'#FFD29F',false)+fish(419-183*phase,594,'#B3D2FF',true)+
      stroke('M48 502Q170 468 238 509T494 501','#8FD1E4',2,'opacity=".45"')+
      heading('DƯỚI LỚP BĂNG',37);
  },
  ending(p,t){
    const q=ss(p);
    const cup=glass(0,0,.81,'end-glass',ice(35+13*Math.sin(t*3.2),4,.71,11));
    return sceneBack('i-end',t)+desk()+
      host(137,602-14*q,t,p,'holding',.83)+
      place(cup,320-42*q,426-23*q,1,4-11*q)+
      (q>.56?waterDots(389,420,39,t,q):'')+
      heading('TỪ CHIẾC CỐC NHỎ',37)+
      label('ĐẾN CẢ MẶT HỒ',270,170,{size:43,color:aqua,weight:900});
  },
};
