import {rect, oval, path, stroke, group, place, label, title, camera, ss, seg} from './lib/art.mjs';
import {starfield, planet, contactPulse} from './lib/world.mjs';
import {tomhung} from './lib/tomhung.mjs';

export const assets = ['tomhung', 'contact-pulse', 'teaching-earth', 'flat-camera'];
export const events = [
  {shot:'hook',at:0,kind:'reveal',reason:'Câu hỏi hai dòng hiện ngay khung đầu'},
  {shot:'hook',at:.18,kind:'jump',reason:'Chân rời mặt đá cạnh mốc'},
  {shot:'world',at:.12,kind:'zoom',reason:'Lùi từ cận mặt đá để thấy toàn Bennu'},
  {shot:'world',at:.34,kind:'science',reason:'Nhãn chiều rộng hiện khi đường viền Bennu đã vào khung'},
  {shot:'return',at:.10,kind:'jump',reason:'Bật nhẹ ở ô Trái Đất'},
  {shot:'return',at:.25,kind:'landing',reason:'Chạm sàn Trái Đất'},
  {shot:'return',at:.43,kind:'jump',reason:'Bắt đầu cú bật nhẹ ở ô Bennu'},
  {shot:'return',at:.94,kind:'landing',reason:'Chạm sàn Bennu sau khoảng bay dài hơn'},
  {shot:'branch',at:.64,kind:'reveal',reason:'Đường thoát mở ra từ cùng điểm bật'},
  {shot:'evidence',at:.42,kind:'science',reason:'Hạt đầu tiên bắt đầu đường rơi về mặt đá'},
  {shot:'evidence',at:.59,kind:'science',reason:'Hạt thứ hai đi vòng qua Bennu'},
  {shot:'evidence',at:.76,kind:'science',reason:'Hạt thứ ba đi ra xa Bennu'},
  {shot:'ending',at:.19,kind:'landing',reason:'TomHưng đáp cạnh mốc trong câu mở cảnh'},
  {shot:'ending',at:.52,kind:'interaction',reason:'TomHưng thử bước về phía mốc'}
];

const ice = '#8DF1EA', gold = '#FFD485', lilac = '#C8AEFF', white = '#F2F6FF';
const ease = (p,a,b) => ss(seg(p,a,b));
const text = (s,x,y,size=24,color=white) => label(s,x,y,{size,color,weight:700});
const space = (p) => rect(0,0,540,960,'#101326') + starfield('#A8BCE3',p*.16);
const dim = (svg,o) => group(svg,`opacity='${o}'`);
const dot = (x,y,r,c) => oval(x,y,r,r,c);

function bennu(x,y,s=1) {
  return place(
    path('M0 -80L32 -65L65 -37L79 -4L54 37L21 58L-13 70L-47 48L-74 8L-62 -24L-34 -53Z','#48475F') +
    path('M0 -80L32 -65L65 -37L35 -30L5 -42L-34 -53Z','#9B8C93') +
    path('M-34 -53L5 -42L-10 -8L-45 5L-62 -24Z','#716979') +
    path('M5 -42L35 -30L55 -3L13 14L-10 -8Z','#646075') +
    path('M65 -37L79 -4L54 37L55 -3L35 -30Z','#524D67') +
    path('M-74 8L-45 5L-10 -8L13 14L-14 36L-47 48Z','#57556B') +
    path('M13 14L55 -3L54 37L21 58L-13 70L-14 36Z','#37374F') +
    path('M-46 -18L-39 -27L-28 -25L-23 -18L-34 -12Z','#534C62') +
    path('M18 -10L28 -17L39 -13L40 -6L28 0Z','#4B465D') +
    path('M-41 22L-30 17L-23 22L-30 27Z M18 39L27 30L38 33L29 40Z','#292B43') +
    stroke('M-34 -53L0 -80L32 -65L57 -43 M-62 -24L-74 8','#B4A2A6',1.35),x,y,s);
}

function ground(p) {
  const drift = 6*p;
  return group(path('M-20 506L48 474L91 483L149 454L202 476L274 461L327 486L410 456L489 469L560 449V630H-20Z','#272A44'),`transform='translate(${-drift} 0)'`) +
    path('M0 540L57 526L114 533L170 526L229 529L294 526L350 528L414 526L472 530L540 516V960H0Z','#48465D') +
    path('M0 567L110 547L167 551L230 541L303 545L398 541L482 553L540 539V960H0Z','#31324A') +
    path('M0 633L93 598L153 618L222 601L315 624L407 605L477 620L540 601V960H0Z','#20243A') +
    path('M28 568L51 547L66 549L79 565L57 574Z M122 600L150 573L170 577L184 597L163 605Z M446 584L460 566L476 568L485 580Z','#605A71') +
    path('M28 568L57 559L79 565L57 574Z M122 600L159 588L184 597L163 605Z M446 584L470 575L485 580Z','#454359') +
    stroke('M202 551L236 546L257 549 M326 565L349 559L368 560 M400 593L427 583','#757087',2);
}

function marker(p) {
  return oval(417,529,36,7,'#26253B') + oval(417,526,25,5,'#5A524D') +
    rect(413,427,8,98,'#C8BDBD',3) + path('M396 444L417 422L438 444L417 466Z','#614A55') +
    path('M397 440L417 420L437 440L417 460Z',gold) + rect(413,434,8,13,'#503C4F',2) +
    dim(oval(417,423,13,4,'#FFF1C9'),.28+.22*Math.sin(6.28*p)**2);
}

function host(x,y,scale,action,p,t) {
  return tomhung(x,y,{scale,action,p,seconds:t,lift:0});
}

function hook(p,t,duration) {
  const rise = ease(p,.18,.91), x = 163 + 66*rise;
  return space(p) + ground(p) + marker(p) + oval(x,531,28-11*rise,5,'#29283E') +
    host(x,526-124*rise,.88,p<.18?'thinking':p<.36?'jumping':'floating',p,t) +
    title('Nếu bạn nhảy trên','một tiểu hành tinh?');
}

function world(p,t,duration) {
  const pull = ease(p,.08,.40);
  return space(p) + camera(bennu(270,422,2.48),{x:270,y:422,zoom:2.3-1.3*pull,dx:0,dy:36*(1-pull)}) +
    dim(text('Bennu',270,155,42),ease(p,.27,.43)) +
    dim(stroke('M78 606V620 M78 613H462 M462 606V620','#9188A8',2) + text('≈ 500 m',270,592,28,white),ease(p,.34,.50));
}

function comparison(p,t,x,earth) {
  const start = earth?.10:.43, end = earth?.25:.94;
  const hop = seg(p,start,end), height = (earth?71:138)*4*hop*(1-hop);
  const actorX = x-23+46*hop;
  const action = p<start?'idle':p<end?(earth||hop<.20?'jumping':'floating'):p<end+.05?'landing':'idle';
  const hue = earth?ice:gold;
  return rect(x-115,231,230,343,earth?'#1C3750':'#282740',27) +
    dim(earth?planet(x,456,71,{pan:p*.3,id:'bennu-earth-reference'}):bennu(x,459,.89),.62) +
    path(`M${x-105} 518Q${x} 502 ${x+105} 518V553H${x-105}Z`,earth?'#31596C':'#4C475E') +
    stroke(`M${x-105} 525H${x+105}`,hue,2) + oval(actorX,528,19-height*.055,4,'#20253A') +
    (p>=end && p<end+.07?contactPulse(actorX,526,seg(p,end,end+.07),{color:hue,radius:37}):'') +
    host(actorX,523-height,.60,action,hop,t) + text(earth?'Trái Đất':'Bennu',x,199,28,hue);
}

function returnShot(p,t,duration) {
  return space(p) + comparison(p,t,144,true) + comparison(p,t,396,false);
}

const curve = (a,b,c,d) => `M${a.join(' ')}C${b.join(' ')} ${c.join(' ')} ${d.join(' ')}`;
function point([a,b,c,d],q) {
  const k = 1-q;
  return a.map((v,i)=>k*k*k*v+3*k*k*q*b[i]+3*k*q*q*c[i]+q*q*q*d[i]);
}
function track(points,q,color,opacity=1,moving=true) {
  const [x,y] = point(points,q);
  return dim(stroke(curve(...points),color,3,`stroke-dasharray='8 9' stroke-linecap='round'`),opacity*.72) +
    (moving?dim(dot(x,y,12,color),opacity*.18)+dim(dot(x,y,5.5,color),opacity):'');
}

function branch(p,t,duration) {
  const back = [[217,423],[246,292],[335,310],[371,448]];
  const out = [[217,423],[266,262],[384,248],[509,224]];
  const q = ease(p,.13,.58), r = ease(p,.64,.99);
  return space(p) + bennu(270,505,1.55) +
    track(back,q,ice,ease(p,.08,.18)) + track(out,r,gold,ease(p,.64,.72)) +
    dot(217,423,5,white) +
    (p>=.58 && p<.69?contactPulse(371,448,seg(p,.58,.69),{color:ice,radius:26}):'') +
    dim(text('Rơi lại',128,189,28,ice),ease(p,.08,.18)) + dim(text('Thoát ra',410,189,28,gold),ease(p,.64,.72));
}

function evidence(p,t,duration) {
  const back = [[214,342],[124,268],[79,370],[155,432]];
  const orbitA = [[312,325],[470,345],[447,522],[289,545]];
  const orbitB = [[289,545],[153,559],[73,465],[122,374]];
  const out = [[360,366],[392,306],[442,255],[511,224]];
  const q = ease(p,.42,.72), r = seg(p,.59,1), s = ease(p,.76,.99);
  const orbitAlpha = ease(p,.59,.66);
  return space(p) + dim(text('Hạt đá từ Bennu',270,130,36),ease(p,.01,.13)) +
    track(orbitA,Math.min(1,r*2),lilac,orbitAlpha,r<.5) + track(orbitB,Math.max(0,r*2-1),lilac,orbitAlpha,r>=.5) +
    bennu(264,420,1.47) + track(back,q,ice,ease(p,.42,.50)) + track(out,s,gold,ease(p,.76,.83)) +
    (p>=.72 && p<.82?contactPulse(155,432,seg(p,.72,.82),{color:ice,radius:21}):'') +
    dim(text('Rơi về',100,188,23,ice),ease(p,.42,.50)) +
    dim(text('Tạm bay vòng',270,188,23,lilac),orbitAlpha) +
    dim(text('Thoát hẳn',443,188,23,gold),ease(p,.76,.83));
}

function ending(p,t,duration) {
  const descent = seg(p,0,.19), steps = ease(p,.52,.87);
  const x = 229+53*descent+63*steps, y = 526-124*(1-descent*descent);
  const action = p<.19?'floating':p<.36?'landing':p<.52?'reaction':p<.87?'walking':'idle';
  return space(p) + ground(p) + marker(p) + oval(x,531,18+9*descent,5,'#29283E') +
    (p>=.19 && p<.33?contactPulse(282,528,seg(p,.19,.33),{color:ice,radius:44}):'') +
    host(x,y,.88,action,action==='walking'?seg(p,.52,.87):p,t);
}

const returnBeat = {return(p,t,duration) { return returnShot(p,t,duration); }};
export const scenes = {hook,world,return:returnBeat.return,branch,evidence,ending};
