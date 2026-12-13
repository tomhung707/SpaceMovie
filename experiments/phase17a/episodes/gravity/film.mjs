import {aqua, blue, gold, warm, clamp, seg, ss, rect, oval, path, stroke, label, title, header, brand, camera, background, ground, split, ruler, meter, plate, arrow} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {backpack, ball, court, human} from './lib/props.mjs';

export const assets=['tomhung','backpack','practice-ball','court','demonstrator','ruler','flat-camera','comparison-meter'];
export const events=[
  {shot:'hook',at:.18,kind:'jump',reason:'TomHưng rời mặt sân'},
  {shot:'hook',at:.76,kind:'landing',reason:'TomHưng chạm mặt sân ở đúng mốc cũ'},
  {shot:'weight',at:.32,kind:'interaction',reason:'Hai đĩa cân kịp ổn định'},
  {shot:'launch',at:.19,kind:'science',reason:'Hai người rời vạch với vận tốc đầu giống nhau'},
  {shot:'height',at:.30,kind:'reveal',reason:'Thước ba mét và nửa mét xuất hiện cùng lúc'},
  {shot:'drop',at:.16,kind:'interaction',reason:'Hai bóng được thả đồng thời'},
  {shot:'drop',at:.42,kind:'impact',reason:'Bóng bên trọng lực hiện tại chạm đất'},
  {shot:'drop',at:.80,kind:'landing',reason:'Bóng bên trọng lực yếu chạm đất'},
  {shot:'payoff',at:.43,kind:'reveal',reason:'TomHưng nâng cùng một ba lô'},
];
const grass=(t)=>background('outdoor',t)+camera(
  path('M-20 611L91 462L157 514L212 448L274 513L373 406L520 507L560 496V672H-20Z','#345678')+
  path('M-15 647L54 572L132 536L208 589L315 504L449 570L546 498V671H-15Z','#263F60')+
  oval(421,235,45,45,'#E4C091')+oval(435,219,13,11,'#BC896D','opacity=".48"')+
  oval(407,246,19,14,'#BE977A','opacity=".50"')+oval(445,255,10,7,'#BF9173','opacity=".4"'),
  {x:270,y:421,zoom:1+.035*ss(t/6),dx:-8*ss(t/6)})+ground();
const lx=138,rx=402;
function pair(a,b){return split()+label(a,lx,270,{size:26,color:blue})+label(b,rx,270,{size:26,color:aqua});}
function scale(x,y,p){
  const h=14*p;
  return rect(x-61,y+20,122,28,'#5C7EA3',8)+rect(x-49,y+h-9,98,12,'#B9D4E8',4)+
    stroke('M'+x+' '+(y+h+3)+'V'+(y+20),'#DFEBEF',6);
}
export const scenes={
  hook(p,t){
    const launch=seg(p,.18,.76), rise=4*launch*(1-launch), action=p<.18?'thinking':p<.76?'jumping':'landing';
    const landscape=court(650)+tomhung(250+86*launch,530,{scale:.9,action,p:p>.76?seg(p,.76,.99):launch,seconds:t,lift:127*rise})+
      backpack(118,571,.59,-7)+stroke('M160 569Q238 260 370 555','#79DEC9',3,'stroke-dasharray="10 13" opacity=".47"');
    return grass(t)+brand()+title('TRỌNG LỰC YẾU','NHƯ MẶT TRĂNG?')+
      camera(landscape,{x:270,y:510,zoom:1+.07*rise,dx:-10*rise,dy:10*rise});
  },
  weight(p,t){
    const a=ss(seg(p,0,.32));
    return background('mass',t)+brand('ĐO TRỌNG LƯỢNG')+header('CÙNG MỘT BA LÔ','Lực kéo thay đổi')+pair('Hiện tại','Trọng lực yếu')+
      [lx,rx].map((x,i)=>{
        const v=i?1/6:1, y=438-70*(1-a)+14*a*v;
        return scale(x,491,a*v)+backpack(x,y,.92,(i?-9:8)*(1-a))+
          arrow(x+75,393,x+75,393+74*v,i?aqua:warm,4);
      }).join('')+plate('100%',lx,596,{color:blue})+plate('≈ 1/6',rx,596,{color:aqua})+
      tomhung(270,661,{scale:.39,action:'button',p,seconds:t});
  },
  launch(p,t){
    const k=seg(p,.19,.9);
    const up=(a,g)=>clamp(79*a-g*a*a,0,170);
    const u1=up(k*2,35),u2=up(k*2,35/6);
    return background('lab',t)+brand('CÙNG VẬN TỐC BẬT')+header('GIA TỐC','Bên nào chậm hơn?')+pair('Hiện tại','Trọng lực yếu')+
      stroke('M41 581H239M301 581H499','#8AACBE',3)+
      human(lx,570-u1,.88,k,k>0?'air':'standing')+human(rx,570-u2,.88,k,k>0?'air':'standing')+
      arrow(190,550-u1,190,550-u1+81,warm)+arrow(454,550-u2,454,550-u2+18,aqua)+
      label('Kéo xuống mạnh',lx,634,{size:22,color:blue})+label('Kéo xuống yếu',rx,634,{size:22,color:aqua});
  },
  height(p,t){
    const pop=ss(seg(p,.17,.30)), short=seg(p,.34,.45), long=seg(p,.34,1);
    const h1=4*short*(1-short), h2=4*long*(1-long);
    const peak1=570-227/6, peak2=343;
    return background('lab',t)+brand('CÙNG MỐC BẬT VÀ ĐÁP')+header('ĐỘ CAO CỰC ĐẠI','0,5 m   →   ≈ 3 m')+
      split(217,672)+ruler(43,peak2,570,6)+ruler(304,peak2,570,6)+
      stroke('M56 570H238M317 570H503','#91ADC9',3)+
      (pop>.75?stroke('M66 '+peak1+'H226M327 '+peak2+'H490','#7DF6D8',3,'stroke-dasharray="6 9"')
        +label('0,5 m',171,peak1-13,{color:blue})+label('≈ 3 m',435,peak2-15,{color:aqua}):'')+
      human(110,565-(570-peak1)*h1,.72,short,h1>0?'air':'standing')+human(375,565-(570-peak2)*h2,.72,long,h2>0?'air':'standing')+
      meter(49,615,short/6,blue)+meter(309,615,long,aqua)+
      label('Thời gian bay',270,702,{size:25});
  },
  drop(p,t){
    const now=seg(p,.16,.42), moon=seg(p,.16,.80), y=324, fall=211;
    return background('mass',t)+brand('CÙNG ĐỘ CAO THẢ')+header('THỜI GIAN RƠI','Muộn hơn ≈ 2,45 lần')+pair('Hiện tại','Trọng lực yếu')+
      stroke('M54 '+y+'H219M321 '+y+'H484','#78A3BC',2,'stroke-dasharray="7 7"')+
      stroke('M53 560H226M319 560H493','#9BC4CC',3)+
      ball(lx,y+fall*now**2,25,t*40)+ball(rx,y+fall*moon**2,25,t*19)+
      meter(47,598,now/2.45,blue)+meter(308,598,moon,aqua);
  },
  payoff(p,t){
    const lift=ss(seg(p,.18,.43));
    return grass(t)+brand('KẾT QUẢ')+header('KHỐI LƯỢNG GIỮ NGUYÊN','Lực kéo giảm')+
      plate('Cùng một ba lô',270,281,{color:aqua})+
      camera(court(650)+tomhung(182+44*lift,533,{action:lift>.8?'holding':'demonstrating',p,seconds:t,scale:.94})+
        backpack(327,554-56*lift,.81,10-13*lift)+arrow(406,451,406,511-35*lift,blue),
        {x:254,y:530,zoom:1+.07*lift});
  },
};
