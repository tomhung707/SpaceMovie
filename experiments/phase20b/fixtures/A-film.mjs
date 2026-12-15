import { rect, oval, path, stroke, group, place, label, title, arrow, camera, ss, seg } from './lib/art.mjs';
import { starfield, planet, contactPulse } from './lib/world.mjs';
import { tomhung } from './lib/tomhung.mjs';

export const assets = ['tomhung', 'contact-pulse', 'teaching-earth', 'flat-camera'];
export const events = [
  {shot:'hook',at:.23,kind:'jump',reason:'Chân rời mặt đá, mốc vẫn trong khung'},
  {shot:'world',at:.27,kind:'zoom',reason:'Hiện trọn đường viền Bennu'},
  {shot:'world',at:.39,kind:'reveal',reason:'Mở vạch bề rộng khoảng nửa cây số'},
  {shot:'return',at:.12,kind:'jump',reason:'Hai cú bật nhẹ bắt đầu cùng lúc'},
  {shot:'return',at:.36,kind:'landing',reason:'Chạm đất ở khung Trái Đất'},
  {shot:'return',at:.91,kind:'landing',reason:'Chạm đất muộn hơn ở khung Bennu'},
  {shot:'branch',at:.20,kind:'science',reason:'Đường cong quay về bề mặt'},
  {shot:'branch',at:.63,kind:'reveal',reason:'Tách đường thoát khỏi đường rơi lại'},
  {shot:'evidence',at:.30,kind:'science',reason:'Hạt đầu tiên rơi về'},
  {shot:'evidence',at:.52,kind:'science',reason:'Hạt thứ hai tạm quay quanh Bennu'},
  {shot:'evidence',at:.75,kind:'science',reason:'Hạt thứ ba bay ra xa'},
  {shot:'ending',at:.20,kind:'landing',reason:'TomHưng chạm đá cạnh mốc'},
  {shot:'ending',at:.51,kind:'interaction',reason:'TomHưng bước thử về phía mốc'},
  {shot:'ending',at:.84,kind:'interaction',reason:'Đèn mốc sáng theo câu cuối'}
];

const ink='#080e1c', pale='#edf6ff', gold='#ffd482', cyan='#7ef1d8', lilac='#c4b0ff';
const mix=(a,b,p)=>a+(b-a)*p;
const ease=(p,a,b)=>ss(seg(p,a,b));
const text=(s,x,y,color=pale,size=25)=>label(s,x,y,{color,size,weight:700});
const sky=(p,id)=>`<defs><clipPath id='sky-${id}'><rect width='540' height='710'/></clipPath></defs>`
  +rect(0,0,540,960,ink)+group(starfield('#a8c5ed',p*.24),`clip-path='url(#sky-${id})' opacity='.56'`);

function rock(x,y,r,turn=0){
  const silhouette='M -104,-8 L -80,-34 -59,-61 -22,-80 1,-101 38,-77 63,-59 87,-31 104,5 80,34 55,54 30,71 6,94 -26,75 -53,59 -73,32 -94,19 Z';
  const facets=[
    ['M -104,-8 L -59,-61 1,-101 -9,-50 -45,-3 Z','#8c8e99'],
    ['M 1,-101 L 63,-59 104,5 53,-4 24,-25 -9,-50 Z','#666a7d'],
    ['M -104,-8 L -45,-3 -8,20 -26,75 -73,32 -94,19 Z','#4b5268'],
    ['M -45,-3 L -9,-50 24,-25 53,-4 -8,20 Z','#777888'],
    ['M -8,20 L 53,-4 104,5 55,54 6,94 -26,75 Z','#363e55'],
    ['M -8,20 L 53,-4 43,25 14,48 -26,75 Z','#555a70'],
    ['M 14,48 L 43,25 80,34 55,54 6,94 Z','#424960']
  ];
  const chips=[[-61,-14,11,4],[-40,-45,6,3],[-22,-23,9,4],[14,-64,6,3],[45,-34,12,4],[73,-4,8,3],[-26,16,9,4],[4,34,10,4],[-57,29,5,3],[39,44,7,3],[4,64,5,2]];
  return place(path(silhouette,'#555c70')+facets.map(([d,c])=>path(d,c)).join('')
    +chips.map(([a,b,w,h])=>oval(a+1,b-1,w,h,'#adb0bb',"opacity='.44'")+oval(a,b,w,h,'#222a40',"opacity='.68'")).join('')
    +stroke('M -104,-8 L -80,-34 -59,-61 -22,-80 1,-101 38,-77 63,-59','#afb7c8',2,"opacity='.7'"),x,y,r/100,turn);
}

function ledge(){
  return path('M 0,609 L 37,595 79,600 115,589 151,599 198,588 242,601 318,596 390,604 472,583 540,601 V 657 L 488,674 410,661 333,679 235,664 120,687 0,666 Z','#202a40')
    +path('M 0,622 L 46,611 78,621 115,613 151,620 391,620 437,616 474,607 540,622 V 649 L 477,646 408,664 334,651 219,667 128,655 44,670 0,654 Z','#55586a')
    +path('M 0,637 L 86,626 135,647 190,631 261,639 330,628 408,641 469,620 540,636 V 663 L 487,680 405,668 327,690 233,674 145,696 57,681 0,690 Z','#333d54')
    +stroke('M 0,622 L 46,611 78,621 115,613 151,620 H 391 L 437,616 474,607 540,622','#9596a4',3)
    +path('M 25,643 L 43,628 62,631 71,641 48,648 Z M 264,660 L 285,644 309,650 297,661 Z M 472,653 L 493,636 518,645 510,658 Z','#777888');
}

function beacon(glow){
  return oval(436,617,32,5,'#161d2b')+rect(429,550,8,62,'#a2aec0',2)
    +rect(420,610,27,6,'#cad7e9',2)+path('M 417,543 H 450 L 443,568 H 417 Z','#b77733')
    +path('M 417,543 H 450 L 444,551 H 417 Z',gold)+oval(430,554,22,19,gold,`opacity='${.06+.18*glow}'`)
    +oval(430,554,5+2*glow,5+2*glow,gold);
}

const actor=(x,y,scale,action,p,t)=>tomhung(x,y,{scale,action,p,seconds:t,lift:0});
const pulse=(x,y,p,a,b,color)=>p>=a&&p<=b?contactPulse(x,y,seg(p,a,b),{color,radius:30}):'';
const cubic=(a,b,c,d)=>[a,b,c,d];
function point([a,b,c,d],q){
  const u=1-q;
  return a.map((v,i)=>u*u*u*v+3*u*u*q*b[i]+3*u*q*q*c[i]+q*q*q*d[i]);
}
function trail(curve,q,color){
  if(q<=0)return '';
  const [a,b,c,d]=curve;
  const [x,y]=point(curve,q);
  const line=`M ${a.join(' ')} C ${b.join(' ')} ${c.join(' ')} ${d.join(' ')}`;
  return stroke(line,color,3,`pathLength='1' stroke-dasharray='${q} 2' stroke-linecap='round'`)
    +oval(x,y,10,10,color,"opacity='.16'")+oval(x,y,4.5,4.5,color);
}

function hook(p,t,duration){
  const rise=ease(p,.23,.88), x=mix(156,227,rise), y=620-124*rise;
  const pose=p<.18?'idle':p<.40?'jumping':'floating';
  const foreground=ledge()+beacon(.36+.18*Math.sin(p*9))+oval(x,620,25-10*rise,4,'#121a29',`opacity='${.58-.35*rise}'`)
    +pulse(156,620,p,.23,.44,gold)+actor(x,y,.96,pose,p,t);
  return sky(p,'hook')+rock(453,303,37,-18)+camera(foreground,{x:270,y:571,zoom:mix(1.04,.985,p),dx:0,dy:0})
    +group(title('Nhảy trên một','tiểu hành tinh?'),`opacity='${1-ease(p,.55,.84)}'`);
}

function world(p,t,duration){
  const pull=ease(p,0,.56), measure=ease(p,.39,.64), left=mix(270,84,measure), right=mix(270,456,measure);
  return sky(p,'world')+text('Bennu',270,151,pale,43)+rock(270,mix(402,386,pull),mix(247,172,pull),mix(-16,1,pull))
    +group(stroke(`M ${left},547 V 569 M ${left},558 H ${right} M ${right},547 V 569`,gold,2)
    +text('Khoảng nửa cây số',270,611,gold,26),`opacity='${measure}'`);
}

function returnShot(p,t,duration){
  const earth=seg(p,.12,.36), bennu=seg(p,.12,.91);
  const hop=(x,q,h)=>actor(x+20*q,600-4*h*q*(1-q),.76,q===0?'idle':q<.25?'jumping':q<1?'floating':p<.96?'landing':'idle',q,t);
  return sky(p,'return')+text('Cùng một cú bật nhẹ',270,145,pale,31)
    +rect(23,202,238,451,'#132840',18)+rect(279,202,238,451,'#20243a',18)
    +text('Trái Đất',142,255,'#aaddff',25)+text('Bennu',398,255,gold,25)
    +group(planet(142,348,47,{pan:p*.18,id:'return-earth'}),"opacity='.72'")+rock(398,348,49,-11+p*7)
    +path('M 36,600 H 248 V 627 H 36 Z','#3c6177')+path('M 292,600 H 504 V 627 H 292 Z','#4b4d65')
    +stroke('M 36,600 H 248','#9fd1eb',3)+stroke('M 292,600 H 504','#aaa7bb',3)
    +oval(151,600,22,4,'#12263a')+oval(407,600,22,4,'#171c2e')
    +pulse(151,600,p,.36,.52,cyan)+pulse(407,600,p,.91,1,gold)
    +hop(131,earth,29)+hop(387,bennu,95)
    +(p>=.36?rect(137,636,28,4,cyan,2):'')+(p>=.91?rect(393,636,28,4,gold,2):'');
}

function branch(p,t,duration){
  const back=cubic([168,442],[237,290],[355,346],[377,462]);
  const escape=cubic([168,442],[251,246],[368,322],[499,222]);
  return sky(p,'branch')+text('Nhảy mạnh hơn thì sao?',270,135,pale,32)
    +rock(263,571,153,12-p*4)+oval(168,442,7,7,pale)
    +trail(back,seg(p,.20,.60),gold)+trail(escape,seg(p,.57,.96),cyan)
    +group(text('Rơi lại',392,409,gold),`opacity='${ease(p,.32,.47)}'`)
    +group(text('Có thể thoát',367,219,cyan)+arrow(468,245,499,222,cyan,3),`opacity='${ease(p,.72,.96)}'`);
}

function evidence(p,t,duration){
  const fall=cubic([214,365],[62,246],[66,445],[178,470]);
  const orbit=cubic([313,357],[530,309],[524,571],[343,576]);
  const orbitTail=cubic([343,576],[238,593],[149,560],[114,504]);
  const exit=cubic([331,362],[386,305],[447,239],[498,170]);
  return sky(p,'evidence')+text('Hạt đá bật khỏi Bennu',270,119,pale,32)+rock(272,448,100,5+p*3)
    +trail(fall,seg(p,.24,.48),gold)+trail(orbit,seg(p,.45,.65),lilac)+trail(orbitTail,seg(p,.65,.78),lilac)
    +trail(exit,seg(p,.72,.97),cyan)
    +group(text('Rơi về',97,476,gold,23),`opacity='${ease(p,.33,.43)}'`)
    +group(text('Tạm quay quanh',282,621,lilac,29),`opacity='${ease(p,.51,.62)}'`)
    +group(text('Thoát ra',356,223,cyan,23),`opacity='${ease(p,.76,.86)}'`);
}

function ending(p,t,duration){
  const descend=seg(p,0,.20), step=ease(p,.51,.79), x=304+47*descend+31*step;
  const pose=p<.15?'floating':p<.36?'landing':p<.51?'idle':p<.79?'walking':'reaction';
  const foreground=ledge()+beacon(.22+.78*ease(p,.81,.93))+oval(x,620,24,4,'#121a29',`opacity='${.22+.36*descend}'`)
    +pulse(351,620,p,.20,.39,gold)+actor(x,620-87*(1-descend*descend),.96,pose,p<.79?seg(p,.51,.79):seg(p,.79,1),t);
  return sky(p,'ending')+rock(453,303,37,-18)+camera(foreground,{x:382,y:574,zoom:mix(.985,1.04,ease(p,.22,1)),dx:0,dy:-45});
}

export const scenes = {hook,world,return:returnShot,branch,evidence,ending};
