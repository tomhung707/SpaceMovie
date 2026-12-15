import {arrow, camera, gold, group, label, oval, path, place, rect, stroke, title} from './lib/art.mjs';
import {planet, starfield} from './lib/world.mjs';
import {tomhung} from './lib/tomhung.mjs';

export const assets = ['tomhung','teaching-earth','flat-camera','comparison-meter'];
export const events = [
  {shot:'hook',at:.38,kind:'zoom',reason:'Reveal the marble next to the presenter'},
  {shot:'measure',at:.40,kind:'interaction',reason:'The ruler settles on the two-centimeter mark'},
  {shot:'volume',at:.56,kind:'science',reason:'One unit of volume remains from eight'},
  {shot:'reveal',at:.57,kind:'reveal',reason:'Surface gravity is half in the half-radius example'},
  {shot:'payoff',at:.46,kind:'zoom',reason:'Track from the marble to a dust grain'},
  {shot:'ending',at:.47,kind:'interaction',reason:'TomHung waits for the released grain'},
];

const teal = '#84ECE5';
const light = '#EAF2FA';
const smooth = (p, a=0, b=1) => {
  const f = Math.min(1, Math.max(0,(p-a)/(b-a)));
  return f*f*(3-2*f);
};
const line = (text,x,y,size=25,color=light) => label(text,x,y,{size,color,weight:800});
const host = (x,y,scale,action,p,t) => tomhung(x,y,{scale,action,p,seconds:t});

function lab(t) {
  const trim = Array.from({length:8},(_,i)=>stroke(`M${i*73-24} 330V535`,'#52648B',3,'opacity=".32"')).join('');
  return starfield('#202C4D',t*.16)+trim+
    path('M0 550L540 521V960H0Z','#2C3E60')+
    stroke('M0 550L540 521','#63769B',4)+stroke('M0 634L540 604','#293754',5);
}

function orb(x,y,r,p,id) {
  return oval(x,y+r*.86,r*1.20,r*.22,'#15243D','opacity=".7"')+planet(x,y,r,{pan:p,id});
}

function unit(x,y,s,highlight=false) {
  const a=highlight?'#649DCE':'#4E709F', b=highlight?'#81D4E6':'#6B9BC4';
  return place(path('M0 16L28 0 57 15 28 31Z',b)+path('M0 16L28 31V62L0 46Z',a)+
    path('M28 31L57 15V46L28 62Z','#304D75')+stroke('M0 16L28 31 57 15M28 31V62','#91B0D0',2),x,y,s);
}

export const scenes = {
  hook(p,t) {
    const q=smooth(p,.28,.82);
    const fixture=orb(326+28*q,386+96*q,164-112*q,p*.25,'marble-hook')+
      oval(416,431,8,7,gold,`opacity="${q}"`);
    return lab(t)+camera(fixture,{x:308,y:442,zoom:1.08-.13*q,dx:-6*q})+
      host(120,585,.95,p<.48?'surprised':'pointing',p,t)+title('TRÁI ĐẤT NHỎ','BẰNG VIÊN BI?!');
  },
  measure(p,t) {
    const q=smooth(p,.15,.57), y=518+15*(1-q);
    const ruler=rect(252,y,195,32,'#526C92',6)+
      Array.from({length:11},(_,i)=>stroke(`M${262+i*17} ${y+4}v${i%2?10:17}`,light,2)).join('');
    return lab(t)+orb(353,405,103,p*.22,'marble-measure')+ruler+
      stroke('M251 350V330H454V350',teal,4)+line('2 CM',353,302,37,gold)+
      line('CÙNG KHỐI LƯỢNG RIÊNG',270,118,30,teal)+host(112,590,.88,'measuring',p,t);
  },
  volume(p,t) {
    const q=smooth(p,.30,.78);
    const units=Array.from({length:8},(_,i)=>{
      const x=99+(i%2)*62+(i>=4?18:0), y=345+(Math.floor(i/2)%2)*77+(i>=4?20:0);
      return unit(x,y,.91,i===7);
    }).join('');
    return starfield('#1E274B',t*.19)+line('BÁN KÍNH CÒN MỘT NỬA',270,121,30,teal)+
      group(units,`opacity="${1-.28*q}"`)+arrow(250,437,340,437,gold,5)+
      group(unit(356,391,1.28,true),`opacity="${.32+.68*q}"`)+line('8 PHẦN',160,589,25)+line('1 PHẦN',390,589,25,gold);
  },
  reveal(p,t) {
    const q=smooth(p,.24,.78);
    return starfield('#192844',t*.13)+line('LỰC HÚT Ở BỀ MẶT',270,117,31,teal)+
      orb(134,379,94,p*.20,'marble-large')+orb(405,415,47,p*.20,'marble-small')+
      arrow(134,500,134,595,gold,5)+arrow(405,500,405,550+12*(1-q),teal,5)+
      line('MỘT NỬA',405,237,24,gold)+host(269,593,.67,'pointing',p,t);
  },
  payoff(p,t) {
    const q=smooth(p,.24,.81);
    const well=oval(354,410,123,123,'#25476B','stroke="#7BA6C2" stroke-width="5"')+
      orb(349,465,39,p*.15,'marble-payoff')+oval(354,362+q,7+5*q,7+5*q,gold)+
      stroke('M431 504L483 565','#7BA6C2',18);
    return lab(t)+camera(well,{x:352,y:448,zoom:1+.17*q,dx:-9*q})+
      line('HƠN 600 TRIỆU LẦN',270,114,34,gold)+line('YẾU HƠN',270,160,23,teal)+
      host(114,597,.84,'observing',p,t);
  },
  ending(p,t) {
    const q=smooth(p,.33,.98);
    return lab(t)+rect(259,275,209,325,'#334D71',26,'stroke="#8EBBD1" stroke-width="5"')+
      orb(365,515,45,.4,'marble-ending')+oval(363,377+.8*q*q,8,8,gold)+
      stroke('M421 326V482','#6388A5',3,'stroke-dasharray="6 9"')+
      line('VẪN ĐANG ĐỢI…',270,117,34,gold)+host(142,602,1,p<.43?'pointing':'thinking',p,t);
  },
};
