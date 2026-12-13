import {esc,group,oval,path,place,rect,stroke} from './lib/art.mjs';
import {planet} from './lib/world.mjs';
import {portrait} from './premium-poses.mjs';

const ink='#101224';
const paper='#FFF8EA';
const cyan='#74EBFF';
const gold='#FFD767';
const outline='stroke="#17172B" stroke-width="4" stroke-linejoin="round"';
const fill=id=>'url(#'+id+')';
const gradient=(id,stops,radial=false)=>'<defs><'+(radial?'radialGradient':'linearGradient')+' id="'+id+'" '+
  (radial==='centered'?'cx=".5" cy=".5" r=".5"':radial?'cx=".38" cy=".34" r=".76"':'x2=".15" y2="1"')+'>'+
  stops.map(([at,color,alpha=1])=>`<stop offset="${at}" stop-color="${color}" stop-opacity="${alpha}"/>`).join('')+
  '</'+(radial?'radialGradient':'linearGradient')+'></defs>';
const disc=(x,y,r,color,extra='')=>oval(x,y,r,r,color,extra);
const halo=(id,x,y,r,color,alpha=.72)=>gradient(id,[[0,color,alpha],[.48,color,alpha*.50],[1,color,0]],'centered')+disc(x,y,r,fill(id));
const stars=(hue,count=45)=>Array.from({length:count},(_,i)=>{
  const x=(i*137.23+39)%540,y=(i*i*13.3+143)%960;
  return disc(x,y,i%13===0?2.2:.8,hue,'opacity="'+(.30+i%7*.072)+'"');
}).join('');
const bg=(id,top,bottom)=>gradient(id,[[0,top],[1,bottom]])+rect(0,0,540,960,fill(id));
const label=(text,x,y,size=26,color=paper)=>
  `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" data-type="science" fill="${color}">${esc(text)}</text>`;
const rim=(x,y,r,color,width=3)=>disc(x,y,r,'none','stroke="'+color+'" stroke-width="'+width+'"');
const hero=(content,role)=>group(content,'data-hero="'+role+'"');
const asset=(id,content)=>group(content,'data-asset="'+id+'"');
const join=(...parts)=>parts.join('');

export function sun(id,x,y,r,palette) {
  const [light,body,glow]=palette;
  return halo(id+'-halo',x+17,y+14,r*3.2,glow,.95)+
    gradient(id,[[0,'#FFFBD9'],[.48,light],[1,body]],true)+disc(x,y,r,fill(id))+
    rim(x,y,r,light,2)+stroke(`M${x-r*.55} ${y-r*.52}q${r*.56} ${-r*.40} ${r*1.08} ${-r*.1}`,'#FFFED4',3,'opacity=".7"');
}

export function globe(id,x,y,r,kind) {
  const palettes={
    venus:['#FFE5A1','#E99B52','#9C4A50','#FFBA62'],
    jupiter:['#FFDEAE','#CB774A','#673B49','#F4B07C'],
    moon:['#FFF0E9','#D5C2DD','#656693','#D8C2FF'],
    uranus:['#C9FBF1','#479CAA','#292C64','#8DE7ED'],
    abstract:['#A3C5FF','#585A95','#282E62','#91A5E0'],
  };
  const [white,mid,dark,edge]=palettes[kind];
  const moon=kind==='moon', jupiter=kind==='jupiter';
  const ground=kind==='abstract'?stroke('M-92 39Q0 85 91 17','#B1D0FF',2,'opacity=".58"'):
    moon?
    [[-53,-22,28,19],[41,28,38,24],[49,-51,22,17],[-26,55,18,12],[-61,76,13,9],[18,-17,18,12],[-10,-52,12,9]]
      .map(([a,b,c,d])=>oval(a,b,c,d,'#797DAB','opacity=".57"')+oval(a-1,b-2,c*.77,d*.64,'#4F557E','opacity=".33"')+
        stroke(`M${a-c*.60} ${b+d*.58}q${c*.74} ${d*.63} ${c*1.4} ${-d*.46}`,'#F2E4FC',2,'opacity=".47"')).join(''):
    Array.from({length:13},(_,i)=>{
      const v=-107+i*17.3;
      return stroke(`M-157 ${v-34}Q-82 ${v-7} -25 ${v+9}T109 ${v+8}q30 -1 70 -23`,
        [white,mid,'#F2B268',dark][i%4],i%3===0?12:4+(i%3)*2,'opacity="'+(.14+i%5*.11)+'"');
    }).join('');
  const spot=jupiter?place(oval(0,0,42,20,'#B83C40')+oval(7,-1,33,14,'#E36A4B')+
    stroke('M-31 0Q-4-20 25-7Q48 6 4 8Q-15 5-3-4','#FFB183',4),37,34,.94,-10):'';
  const local=gradient(id+'-fill',[[0,white],[.52,mid],[1,dark]],true)+
    '<defs><clipPath id="'+id+'-circle"><circle r="100"/></clipPath></defs>'+
    disc(0,0,100,fill(id+'-fill'))+group(ground+spot,'clip-path="url(#'+id+'-circle)"')+
    rim(0,0,100,edge,1.5)+stroke('M-88 -42Q-68-87 -18-98',white,2,'opacity=".85"');
  return place(local,x,y,r/100,moon?-14:kind==='uranus'?23:-12);
}

function cake(x,y,s,color,cream) {
  return place(oval(0,26,80,19,'#221631','opacity=".6"')+oval(0,20,79,17,'#DCC9CF',outline)+
    path('M-65 -24H65V13C57 39-58 39-65 13Z',color,outline)+
    path('M-65 -21C-57-5-54-1-47-3C-37-7-30 15-18 0C-11-14-8 10 5 9C16 8 18-5 25-6C39 18 42-3 52-4C60-4 64-10 65-21Z',cream)+
    oval(0,-25,65,24,cream,outline)+
    [-37,-19,7,27,44].map((x,i)=>oval(x,-24+(i%3-1)*8,3,2,color)).join('')+
    rect(-5,-72,10,44,'#60DBD7',2,outline)+stroke('M-3 -60l6 5m-6 7l6 5','#F9FAF0',2)+
    halo('flame'+x,1,-88,32,'#FFD972',.73)+path('M-4-78Q-21-89 4-108Q-1-95 10-89Q14-76-4-78Z','#FFF290'),x,y,s);
}

function calendar(x,y) {
  const body=rect(-48,-46,96,91,'#FFE3CB',10,outline)+rect(-48,-45,96,23,'#DF5364',8)+
    stroke('M-25-54v17m49-17v17',paper,7)+
    [-14,2,18].map((dy,i)=>[-26,-8,10,28].map((dx,j)=>rect(dx-4,dy+2,8,8,i+j===3?'#D84B63':'#D4A6AC',2)).join('')).join('')+
    rim(10,8,8,'#9C3759',1.8);
  return place(body,x,y,.98,13);
}

const venus=()=>join(
  bg('venue-sky','#412647','#4D2037'),halo('venue-bloom',435,455,420,'#F37A49',.8),stars('#FFE6AD',34),
  stroke('M152 503Q269 216 536 255','#F6A47B',2,'opacity=".56"'),
  hero(globe('ven-planet',395,479,260,'venus'),'venus'),
  path('M0 748Q147 689 288 726Q436 761 540 738V960H0Z','#392640'),
  path('M0 810Q148 744 267 792Q380 834 540 778V960H0Z','#281B31'),
  calendar(103,469),
  portrait('confused',249,677,1.73,{tilt:-11}),
  cake(99,775,1.02,'#B24F70','#FFB9B4'),cake(418,796,1.15,'#6B52A6','#D4B8F7'),
  stroke('M39 870l64-12m267 9l83-14','#874A63',3,'opacity=".48"'));

function sunsetBackdrop() {
  return bg('mars-sky','#2B244E','#B76062')+
    halo('earth-light',139,473,289,'#FF9051',.9)+halo('mars-light',443,451,281,'#48DFFF',.85)+
    hero(sun('earth-sunset',103,523,46,['#FFDC6E','#FDA249','#FF9049']),'earth-sunset')+
    hero(sun('mars-sunset',424,469,48,['#C7FAFF','#68DCFF','#40DCFC']),'mars-sunset')+
    path('M0 549L62 530 101 556 146 560 205 529 260 562 347 525 380 546 414 515 477 523 540 499V960H0Z','#58364C')+
    path('M0 647Q94 557 178 648T351 606T540 578V960H0Z','#9F5556')+
    path('M0 713Q96 633 169 683Q279 744 373 644Q452 592 540 650V960H0Z','#713C54')+
    path('M0 855Q109 746 299 739Q465 716 540 705V960H0Z','#3B2945')+
    stroke('M0 638Q96 574 178 643m213-1q77-63 148-9','#FE8C69',3,'opacity=".57"');
}
const mars=()=>join(sunsetBackdrop(),oval(276,840,155,39,'#30192F','opacity=".60"'),
  portrait('pointing',260,690,1.67,{tilt:-9}),
  stroke('M115 873l66-11m199 25l97-24','#AD5C70',4,'opacity=".49"'));

function windowView(id,x,dawn) {
  const far=dawn?'#3C6396':'#34335F';
  return place(gradient(id,[[0,far],[1,dawn?'#FC9869':'#181D41']])+
    rect(-116,-172,232,344,'#171B38',34,'stroke="#687EA8" stroke-width="6"')+
    rect(-103,-159,206,318,fill(id),23)+
    (dawn?sun(id+'-sun',30,61,31,['#FFF1AD','#FFB85A','#FBA169']):
      disc(-25,-41,23,'#CEDDFF')+disc(-14,-48,23,'#34325B')+disc(48,-107,4,paper)+disc(-65,-81,3,cyan))+
    path('M-104 91Q-50 43 -7 85Q49 102 104 73V158H-104Z','#231F46')+
    stroke('M-95 -122V93M-91 -141Q-85 -146 -77 -146','#CDEFFF',3,'opacity=".52"'),x,513);
}
const uranus=()=>join(
  bg('time-bg','#222244','#33244A'),stars('#D3D8FC',30),
  hero(globe('uranus-ring-disc',447,340,132,'uranus'),'uranus'),
  stroke('M324 334q120-84 210 2m-325 38q192-19 306-69','#6DC6D9',3,'opacity=".55"'),
  windowView('time-night',132,false),windowView('time-dawn',407,true),
  path('M0 727L540 696V960H0Z','#262444'),
  path('M0 799Q259 674 540 788V960H0Z','#312C54'),
  portrait('curious',133,638,1.05,{tilt:-10}),portrait('aging',406,651,1.04,{tilt:5}),
  rect(57,757,150,54,'#30416C',19,'stroke="#6693CE" stroke-width="2"')+
    rect(328,758,151,54,'#694050',19,'stroke="#FCBD81" stroke-width="2"')+
    label('18 TUỔI',132,794,31,'#C2EDFF')+label('60 TUỔI',404,795,31,'#FFD6A1'),
  stroke('M229 699h78m-15-15l17 15-17 15','#E6D4FF',5),
  label('GIẢ TƯỞNG Ở VÙNG CỰC',270,899,21,'#BCCEF2'));

function crystal(x,y,s,variation=0) {
  return place(path(variation?'M-32 38L-23-25 14-60 31-22 35 34Z':'M-30 46L-35-17 -9-54 19-73 42-19 33 40Z',
    '#77E7F6','stroke="#C7FBFF" stroke-width="3" stroke-linejoin="round"')+
    path('M-30 39L-10-20 19-65 9 24 33 39Z','#368EB7')+
    path('M-10-19l32-9 19 12-21 8-10 33Z','#C2FEFF','opacity=".74"'),x,y,s,variation?21:-9);
}
const mercury=()=>join(
  bg('crater-sky','#491B35','#1D3455'),halo('hot-air',111,446,294,'#FF7749',.82),
  halo('cold-air',458,647,251,'#56C9FF',.79),hero(sun('mercury-sun',91,428,64,['#FFE38B','#FF9D5B','#EF6941']),'sunlight'),
  path('M-10 548L45 513 117 533 181 510 251 549 287 616 332 635 377 550 446 524 550 559V960H-10Z','#563B4E'),
  path('M0 583L144 551 223 558 274 629 312 730 370 758 427 765 540 721V960H0Z','#26304A'),
  path('M0 575L88 555 118 566 197 544 245 562 273 620 217 668 132 689 0 706Z','#B55E4D',outline)+
    stroke('M0 577L86 555 117 566 198 545 247 562','#FFBD73',5),
  path('M224 591L280 687 311 773 431 812 540 753V960H255Z','#1C263F')+
    stroke('M263 623L307 756 410 797 540 754','#6380A7',3),
  hero(crystal(451,738,1.32)+crystal(502,770,.91,1)+crystal(401,773,.76,1),'ice-at-crater-bottom'),
  portrait('sweating',173,638,.98,{tilt:-7,helmet:true}),
  portrait('freezing',385,698,.99,{tilt:7,helmet:true}),
  path('M0 865Q122 821 220 859L294 916 480 882 540 844V960H0Z','#171F38'),
  label('VÙNG NẮNG',119,850,22,'#FFD192')+label('HỐ CỰC TỐI',404,896,24,'#B9F4FF'));

function tape(points) {
  const [a,b,c,d]=points;
  const curve=`M${a} ${b}L${c} ${d}`;
  const length=Math.hypot(c-a,d-b);
  const dx=(c-a)/length,dy=(d-b)/length;
  return stroke(curve,'#3F2758',17)+stroke(curve,'#FFD74E',11)+
    Array.from({length:Math.floor(length/16)},(_,i)=>{
      const y=b+(11+i*16)*dy,xx=a+(11+i*16)*dx;
      return stroke(`M${xx+3*dy} ${y-3*dx}l${-dy*(i%3===0?7:5)} ${dx*(i%3===0?7:5)}`,'#62412F',2);
    }).join('');
}
const moon=()=>join(
  bg('lunar-expanse','#242049','#293867'),stars('#BACFF7',57),
  halo('moon-glow',432,449,290,'#9B93F3',.88),hero(globe('tape-moon',424,456,151,'moon'),'moon'),
  hero(planet(34,869,204,{pan:.22,id:'tape-earth'}),'earth'),
  stroke('M16 755Q119 668 228 740m-180 27q104-65 179-12','#89D7FE',3,'opacity=".63"'),
  tape([115,788,378,511])+
    oval(122,778,39,32,'#824BA9',outline)+oval(125,777,19,16,'#F6D872',outline),
  stroke('M148 694l-76 52m74-34l-49 45M252 785l-67 52m123-21l-76 40','#9DDDFD',5,'opacity=".72"'),
  portrait('pulling-hard',245,681,1.47,{tilt:-28,crownFly:true}),
  label('3,8 cm/năm',402,849,29,'#BAF8FF'));

function ridge(color,y) {
  return path(`M0 ${y+34}Q98 ${y-45} 197 ${y+21}T356 ${y-5}Q438 ${y-43} 540 ${y+19}V960H0Z`,color);
}
const twin=()=>join(
  bg('binary-sky','#332547','#AA4C57'),stars('#FFE3AE',23),
  hero(sun('binary-one',173,461,115,['#FFE38B','#F4A260','#F77E4F']),'primary-star'),
  hero(sun('binary-two',428,495,69,['#FFD08A','#FF8064','#F25C58']),'companion-star'),
  ridge('#743A4E',616),ridge('#9F5556',693),ridge('#522D42',795),
  path('M266 765L111 940 326 899 296 765Z','#391F34','opacity=".70"')+
    path('M259 764L375 961 488 937 287 764Z','#572A42','opacity=".65"'),
  portrait('shocked',261,673,1.32,{tilt:-6}),
  stroke('M87 837l61-15m270 18l58-18','#F9A082',4,'opacity=".54"'));

const jupiter=()=>join(
  bg('descent-sky','#32213F','#753F50'),stars('#FFDFAF',43),
  halo('jovian-glow',330,671,427,'#EF8652',.88),
  hero(globe('jovian-clouds',322,804,365,'jupiter'),'jupiter-clouds'),
  stroke('M72 579Q128 533 203 515m-101 104q74-62 153-77m100 344q75-15 147-70','#FFD594',5,'opacity=".65"'),
  [0,1,2,3,4].map(i=>stroke(`M${88+i*70} ${330+i*13}l27 85`,'#FFE6B4',i%2?3:5,'opacity=".56"')).join(''),
  portrait('falling',241,589,1.45,{tilt:140,helmet:true}),
  stroke('M345 577l-15 75m44-82l-25 104','#FFF0BE',4,'opacity=".85"'));

const jump=()=>join(
  bg('jump-sky','#20234D','#403B78'),stars('#D9E7FF',54),
  hero(planet(437,434,102,{pan:.42,id:'jump-earth'}),'earth'),
  hero(globe('jump-ground',283,1031,340,'moon'),'moon-ground'),
  stroke('M69 790Q119 465 318 444Q373 446 398 481','#90EFFF',6,'stroke-dasharray="5 20" opacity=".85"')+
    path('M399 471l13 25-29-2Z','#90EFFF'),
  oval(147,816,73,19,'#9699CE','opacity=".32"')+
    stroke('M112 679l-32 104m70-62l-20 81m13-196l-35 61','#C7F7FF',5,'opacity=".69"'),
  portrait('celebrating',250,602,1.46,{tilt:-15}),
  path('M0 891Q90 879 182 889T362 883Q446 867 540 887V960H0Z','#48527C','opacity=".74"'));

const generic=({accent='#78DFFF',pose='shocked',world='abstract',arrangement='orbit'})=>{
  const [x,y,r,hx,hy,scale]={
    orbit:[384,543,236,213,688,1.56],
    close:[218,580,266,375,676,1.34],
    above:[320,401,188,248,719,1.52],
    ground:[402,659,249,149,628,1.45],
  }[arrangement]??[384,543,236,213,688,1.56];
  return join(bg('generic-bg','#1D2245','#35345C'),halo('generic-halo',x,y,r*1.5,accent,.76),
    stars('#DEE4FC',43),hero(globe('thumbnail-generic',x,y,r,world),'topic-object'),
    path('M0 847Q224 761 540 826V960H0Z','#1B243E'),portrait(pose,hx,hy,scale),
    stroke('M18 873Q248 805 536 849',accent,3,'opacity=".38"'));
};

export const artwork={
  'venus-birthday':venus, 'mars-sunset':mars, 'uranus-time-window':uranus,
  'mercury-shadow-crater':mercury, 'moon-tape':moon, 'binary-dusk':twin,
  'jupiter-descent':jupiter, 'lunar-jump':jump, generic,
};

export function design(concept) {
  if(!artwork[concept.art]) throw new Error('Unknown premium artwork '+concept.art);
  return artwork[concept.art](concept);
}
