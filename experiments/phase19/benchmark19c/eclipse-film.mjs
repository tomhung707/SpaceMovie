import {hash} from '/core/lib.js';
import {arrow,camera,group,label,oval,path,place,rect,seg,ss,stroke} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {planet} from './lib/world.mjs';

export const assets=['tomhung','teaching-earth','flat-camera'];
export const events=[
  {shot:'hook',at:.23,kind:'reveal',reason:'The uncovered bright ring settles into alignment'},
  {shot:'coin',at:.46,kind:'interaction',reason:'The reference coin moves away from the viewer'},
  {shot:'annular',at:.42,kind:'reveal',reason:'The solar rim becomes continuous'},
  {shot:'ending',at:.53,kind:'interaction',reason:'The viewing filter moves into place'},
];
const warm='#FFAA55', pale='#FFDE93', deep='#221A37', blue='#ACC9F4', paper='#FFF3E4';
const grad=(id,a,b,op=1)=>`<defs><radialGradient id="${id}"><stop stop-color="${a}" stop-opacity="${op}"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient></defs>`;
const disk=(x,y,r,f,extra='')=>oval(x,y,r,r,f,extra);
function atmosphere(id,t) {
  return '<defs><linearGradient id="'+id+'" x2=".12" y2="1"><stop stop-color="#1F1837"/><stop offset="1" stop-color="#503152"/></linearGradient></defs>'+
    rect(0,0,540,960,'url(#'+id+')')+
    Array.from({length:37},(_,i)=>disk((hash(i+71)*560+t*(i%4+.5))%556,102+hash(i+25)*623,i%9===0?2:1,
      i%5===0?pale:blue,'opacity="'+(.24+hash(i+82)*.47)+'"')).join('');
}
function landscape() {
  return path('M0 620Q52 561 121 599L206 638 328 580Q431 604 540 557V960H0Z','#30233E')+
    path('M0 714Q83 656 152 686Q285 734 416 650L540 693V960H0Z','#241D35')+
    stroke('M0 718Q85 655 156 688T373 674L540 698','#775072',3,'opacity=".7"');
}
function sun(x,y,r,id) {
  return grad(id,warm,'#B04A59',.88)+disk(x,y,r*1.75,'url(#'+id+')')+
    disk(x,y,r,'#FFC15E','stroke="#FFF1B3" stroke-width="3"')+
    disk(x-12,y-16,r*.84,'#FFD785','opacity=".68"');
}
function occulted(x,y,r,mr,offset,id,t,total=false) {
  const core=total?grad(id,'#B5D7F5','#685187',.86)+disk(x,y,r*1.56,'url(#'+id+')')+
    disk(x,y,r,'#0E1025','stroke="#ACC9F4" stroke-width="2"'):
    sun(x,y,r,id);
  return core+disk(x+offset,y,mr,'#1B1730')+
    (total?'':stroke('M'+(x-r*.83)+' '+(y-r*.58)+'q'+r*.65+' '+(-r*.59)+' '+r*1.21+' '+(-r*.35),
      pale,2,'opacity="'+(.66+.18*Math.sin(t*1.2))+'"'));
}
function text(a,b='',color=pale){
  return label(a,270,96,{size:37,color:paper,weight:900,hook:true})+
    (b?label(b,270,161,{size:53,color,weight:900,hook:true}):'');
}
function coin(x,y,r,c='#FFBF65') {
  return disk(x,y,r,'#6B3D55','stroke="#B77063" stroke-width="5"')+
    disk(x-4,y-2,r*.92,c,'stroke="#FFDF91" stroke-width="2"')+
    disk(x-4,y-2,r*.68,'none','stroke="#A56C5E" stroke-width="3"')+
    stroke(`M${x-r*.32} ${y+2}h${r*.56}`,'#B17764',4);
}
function support(p,t){
  const x=96+16*ss(p);
  return tomhung(x,625,{scale:.68,action:p<.42?'reaction':'pointing',p,seconds:t});
}

export const scenes={
  hook(p,t){
    const q=ss(seg(p,0,.46));
    return atmosphere('e-hook',t)+camera(occulted(317,386,139,116,(-24+24*q),'first-sun',t),
      {x:317,y:386,zoom:1+.13*q,dx:-16*q,dy:5*q})+
      landscape()+support(p,t)+text('NHẬT THỰC','VÒNG LỬA?!');
  },
  align(p,t){
    const q=ss(p), moon=445-95*q;
    return atmosphere('e-align',t)+
      stroke('M98 472H470','#D2ADC8',3,'stroke-dasharray="6 12" opacity=".7"')+
      place(planet(0,0,92,{pan:t*.013,id:'alignment-earth'}),136,472,.63)+
      sun(441,471,70,'align-sun')+disk(moon,472,28,'#736788','stroke="#DCC4D7" stroke-width="3"')+
      label('TRÁI ĐẤT',138,593,{size:24,color:blue,weight:800})+
      label('MẶT TRĂNG',317,585,{size:23,color:paper,weight:850})+
      label('MẶT TRỜI',445,367,{size:24,color:pale,weight:850})+
      label('CÙNG MỘT HƯỚNG NHÌN',270,107,{size:35,color:paper,weight:900});
  },
  coin(p,t){
    const q=ss(seg(p,.07,.84)),r=91-49*q;
    return atmosphere('e-coin',t)+
      path('M28 604L483 288 532 472Z','#8B5989','opacity=".29"')+
      stroke('M115 577L486 357','#CF8FAF',3,'stroke-dasharray="7 8"')+
      coin(299+121*q,429-73*q,r)+
      tomhung(154,578,{scale:.78,action:'pointing',p,seconds:t})+
      label('CÙNG MỘT ĐỒNG XU',270,106,{size:38,color:paper,weight:900})+
      label('RA XA, TRÔNG NHỎ ĐI',294,693,{size:25,color:pale,weight:800});
  },
  annular(p,t){
    const q=ss(seg(p,0,.78));
    return atmosphere('e-annular',t)+
      camera(occulted(334,405,135,108,42*(1-q),'second-sun',t),{x:334,y:405,zoom:.90+.14*q,dx:-23*q})+
      arrow(99,460,190+18*q,425,warm,4)+
      tomhung(103,615,{scale:.72,action:'pointing',p,seconds:t})+
      label('VIỀN SÁNG CÒN LỘ',270,102,{size:37,color:paper,weight:900})+
      label('NHẬT THỰC HÌNH KHUYÊN',270,159,{size:25,color:pale,weight:850});
  },
  compare(p,t){
    const q=ss(p);
    return atmosphere('e-compare',t)+
      rect(34,235,472,167,'#30213D',26,'stroke="#92556B" stroke-width="2"')+
      rect(34,432,472,167,'#25253F',26,'stroke="#675D8D" stroke-width="2"')+
      occulted(136,318,54+6*q,42+5*q,0,'e-a',t)+
      occulted(136,515,52+4*q,49+4*q,0,'e-b',t,true)+
      label('HÌNH KHUYÊN',347,328,{size:32,color:pale,weight:900})+
      label('TOÀN PHẦN',347,525,{size:32,color:blue,weight:900})+
      label('KHÁC NHAU Ở VIỀN SÁNG',270,107,{size:33,color:paper,weight:900});
  },
  ending(p,t){
    const q=ss(seg(p,.25,.77));
    const filter=rect(-115,-63,230,126,'#292439',17,'stroke="#E9B586" stroke-width="8"')+
      rect(-93,-44,186,88,'#121427',11,'stroke="#5A5570" stroke-width="3"');
    return atmosphere('e-end',t)+occulted(339,383,109,84,0,'end-sun',t)+landscape()+
      tomhung(158,604,{scale:.76,action:'holding',p,seconds:t})+
      place(filter,150+104*q,512-16*q,.70,9-13*q)+
      (q>.58?label('KÍNH QUAN SÁT MẶT TRỜI',346,694,{size:23,color:pale,weight:850}):'')+
      label('BẢO VỆ MẮT',270,105,{size:40,color:paper,weight:900});
  },
};
