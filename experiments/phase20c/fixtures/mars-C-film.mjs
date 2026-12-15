import {rect,oval,path,stroke,label,title,arrow,camera,ss,seg} from './lib/art.mjs';
import {starfield,contactPulse} from './lib/world.mjs';
import {tomhung} from './lib/tomhung.mjs';

export const assets=['tomhung','flat-camera','contact-pulse'];
export const events=[
  {shot:'hook',at:0.42,kind:'landing',reason:'TomHưng đặt chân lên mặt cân'},
  {shot:'hook',at:0.74,kind:'reveal',reason:'Số chỉ ổn định sau khi TomHưng đứng yên'},
  {shot:'earth',at:0.29,kind:'impact',reason:'Đế giày ép mặt cân xuống'},
  {shot:'mars',at:0.34,kind:'science',reason:'Thanh Sao Hỏa bắt đầu co theo tỉ số lực ép'},
  {shot:'ref',at:0.59,kind:'reveal',reason:'Hai mũi tên cùng ngắn đi khi đòn cân vẫn ngang'},
  {shot:'payoff',at:0.52,kind:'interaction',reason:'TomHưng bấm nút hiệu chuẩn Sao Hỏa'},
  {shot:'payoff',at:0.62,kind:'science',reason:'Màn hình hiện 60 kg theo hiệu chuẩn Sao Hỏa'},
  {shot:'ending',at:0.78,kind:'interaction',reason:'Chiếc cân vào hẳn trong tủ và cửa bắt đầu khép'}
];

const ink='#0c1728', white='#f8f5eb', cyan='#79e4ed', gold='#ffbe81', steel='#688da6', dark='#253c51';
const move=(p,a,b)=>ss(seg(p,a,b));
const type=(s,x,y,size=30,color=white)=>label(s,x,y,{size,color,weight:700});
const header=(s)=>rect(24,116,492,62,ink,16)+type(s,270,157,32);
const band=(s,n,color=cyan)=>rect(26,493,488,135,ink,18)+type(s,270,534,24)+type(n,270,610,44,color);
const host=(x,y,action,p,t,scale=.65)=>tomhung(x,y,{scale,action,p,seconds:t,lift:0});
const view=(svg,x,y,zoom,dx=0,dy=0)=>camera(svg,{x,y,zoom,dx,dy});
const floor=()=>path('M0 485H540V960H0Z','#172437')+stroke('M0 485H540','#506879',3)+path('M62 487H77L27 722H0ZM471 487H484L540 673V719Z','#28394a');
const room=(p,mars=true)=>rect(0,0,540,960,ink)+starfield('#637087',p*.12)+oval(475-12*p,252,mars?94:78,mars?94:78,mars?'#a65d50':'#325d7b')+path('M0 211H540V224H0ZM0 224H29V486H0ZM511 224H540V486H511Z',dark)+floor();
const deck=(x,y,w,d=0)=>rect(x+10,y+14,w-20,28,dark,8)+rect(x,y+d,w,15,steel,5)+rect(x+9,y+d,w-18,4,cyan,2);
const pan=(x,y)=>stroke(`M${x-44} ${y+1}H${x+44}`,steel,7,'stroke-linecap="round"');

export const scenes={
  hook:(p,t)=>{
    const step=move(p,.15,.42), settle=move(p,.42,.54), focus=move(p,.37,.83);
    const x=112+106*step, y=446-24*step-11*Math.sin(Math.PI*step)+3*settle;
    const rig=oval(213,473,122,13,'#101a27')+deck(146,422,141,3*settle)+host(x,y,p<.42?'walking':p<.54?'landing':'observing',p,t,.72);
    const pulse=p>=.42&&p<.58?contactPulse(218,426,seg(p,.42,.58),{color:cyan,radius:34}):'';
    return room(p)+view(rig+pulse,213,410,1+.09*focus,16*focus)+title('LÊN SAO HỎA','CÂN CÒN BAO NHIÊU?')+band('CÂN CHỈ · HIỆU CHUẨN TRÁI ĐẤT',p<.74?'—':'≈ 23 kg',gold);
  },
  earth:(p,t)=>{
    const press=move(p,.29,.48), y=408+10*press;
    const shoe=path(`M246 ${y-77}H304L318 ${y-37}L366 ${y-26}Q392 ${y-20} 392 ${y}H246Z`,white)+stroke(`M250 ${y-7}H388`,'#b3c4cd',5);
    const rig=oval(320,472,144,13,'#101a27')+deck(200,408,234,10*press)+shoe+arrow(327,246,327,281+37*press,gold,8)+host(115,458,'pointing',p,t,.59);
    return room(p,false)+view(rig,306,401,1+.12*press,-8*press,-40)+header('CÂN THỰC SỰ ĐO GÌ?')+band('BÀN CHÂN ÉP XUỐNG','LỰC ÉP');
  },
  mars:(p)=>{
    const shift=move(p,.34,.66), ratio=1-.62*shift;
    const bars=rect(62,255,416,207,'#111f31',18)+rect(86,289,340,29,dark,8)+rect(86,289,340,29,cyan,8)+rect(86,399,340,29,dark,8)+rect(86,399,340*ratio,29,gold,8)+stroke('M86 280V437','#e3edf0',3);
    return room(p)+view(bars,86,359,1+.035*shift,0,3*shift)+header('CÙNG MỘT NGƯỜI ĐỨNG YÊN')+type('Trái Đất · 100%',270,282,30)+type('Sao Hỏa',270,386,30)+band('LỰC ÉP TRÊN SAO HỎA',p<.66?'Đang so sánh':'≈ 38%',gold);
  },
  ref:(p,t)=>{
    const shift=move(p,.59,.82), len=83*(1-.62*shift);
    const person=oval(161,339,13,13,cyan)+stroke('M161 355V382M144 363L161 359L178 363M161 380L150 404M161 380L172 404',cyan,8,'stroke-linecap="round"');
    const weight=path('M354 365H404L414 405H344Z',gold)+oval(379,363,9,7,'none',`stroke="${gold}" stroke-width="5"`);
    const balance=path('M270 411L232 473H308Z',dark)+stroke('M161 413H379',white,8,'stroke-linecap="round"')+pan(161,407)+pan(379,407)+oval(270,413,8,8,cyan)+person+weight+arrow(161,231,161,231+len,cyan,7)+arrow(379,231,379,231+len,gold,7);
    return room(p)+view(balance,270,413,1+.06*shift)+host(71,432,'observing',p,t,.42)+header('HAI BÊN CÙNG GIẢM LỰC')+rect(26,524,488,102,ink,18)+type('Người',150,558,27)+type('Quả cân chuẩn',390,558,27)+type('60 kg',150,604,36,cyan)+type('60 kg',390,604,36,gold);
  },
  payoff:(p,t)=>{
    const reach=move(p,.27,.52), done=p>=.62;
    const pedestal=rect(293,333,83,109,dark,11)+rect(304,342,61,40,steel,8)+oval(334,362,13,13,done?cyan:gold)+stroke('M334 442V460H259',steel,4);
    const rig=oval(247,473,164,14,'#101a27')+deck(130,424,145,3)+pedestal+host(180+48*reach,427,p<.27?'thinking':p<.62?'pointing':'reaction',p,t,.73);
    const pulse=p>=.52&&p<.69?contactPulse(334,362,seg(p,.52,.69),{color:cyan,radius:24}):'';
    return room(p)+view(rig+pulse,270,393,1+.09*reach,-12*reach)+header('CHỈNH LẠI CHIẾC CÂN')+band(done?'HIỆU CHUẨN SAO HỎA':'HIỆU CHUẨN TRÁI ĐẤT',done?'60 kg':'≈ 23 kg',done?cyan:gold);
  },
  ending:(p,t)=>{
    const slide=move(p,.30,.78), shut=move(p,.78,.96), x=162+214*slide;
    const cabinet=rect(364,305,129,178,steel,11)+rect(374,316,109,157,ink,5)+rect(374,457,109,16,dark,3);
    const door=rect(483-109*shut,316,109*shut,157,dark,4)+(shut>.23?oval(471-88*shut,390,4,7,gold):'');
    const rig=cabinet+deck(x,435,100)+door+host(116+183*slide,459,p<.30?'reaction':p<.78?'walking':'observing',p,t,.68);
    return room(p)+view(rig,306,424,1+.035*slide,-13*slide,-45)+band('CHIẾC CÂN TRÁI ĐẤT',p<.78?'Cất vào tủ':'Khỏi cho mượn',gold);
  }
};
