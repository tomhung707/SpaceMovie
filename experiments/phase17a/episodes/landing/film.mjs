import {aqua, blue, gold, warm, clamp, seg, ss, lerp, rect, oval, stroke, label, title, header, brand, camera, background, ground, split, ruler, meter, arrow, plate} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {building, court, ball, human} from './lib/props.mjs';

export const assets=['tomhung','court','practice-ball','demonstrator','tower','ruler','flat-camera','comparison-meter'];
export const events=[
  {shot:'hook',at:.19,kind:'jump',reason:'Cú bật từ vạch sân'},
  {shot:'rise',at:.60,kind:'zoom',reason:'Camera bắt kịp nhân vật ở ngang mái'},
  {shot:'fall',at:.78,kind:'impact',reason:'Nhân vật chạm vùng nền'},
  {shot:'brake',at:.48,kind:'impact',reason:'Hai quả bóng chạm hai bệ'},
  {shot:'force',at:.38,kind:'interaction',reason:'TomHưng dùng thước so vùng hãm'},
  {shot:'payoff',at:.32,kind:'reveal',reason:'Toàn cảnh cho thấy điểm đáp cùng mặt sân'},
];
function district(t){
  return background('outdoor',t)+ground()+
    building(75,648,5,.75)+building(417,648,10,.84)+building(511,648,4,.64);
}
function bumpers(p){
  const first=seg(p,.16,.48), soft=seg(p,.48,.84), hard=seg(p,.48,.56);
  const bx=138, cx=402;
  const at=(q)=>313+194*first**2+q;
  return split()+label('Bệ cứng',bx,265,{size:27,color:blue})+label('Bệ mềm',cx,265,{size:27,color:aqua})+
    rect(bx-76,535-4*hard,152,39+4*hard,'#7598BA',6)+rect(cx-76,535+36*soft,152,39-36*soft,'#61AEA7',8)+
    ball(bx,at(4*hard),27)+ball(cx,at(36*soft),27)+meter(47,604,hard,blue)+meter(309,604,soft,aqua);
}
export const scenes={
  hook(p,t){
    const jump=seg(p,.19,.93);
    return district(t)+brand('CHUYỆN GÌ XẢY RA?')+title('NHẢY CAO','BẰNG TÒA NHÀ?')+
      court(651)+stroke('M292 590V261','#FFD75D',3,'stroke-dasharray="7 9"')+
      tomhung(247,548,{action:p<.19?'thinking':'jumping',seconds:t,p:jump,lift:298*(1-(1-jump)**2),scale:.70});
  },
  rise(p,t){
    const jump=seg(p,.06,.58), x=288;
    return district(t)+brand('ĐO ĐỘ CAO')+header('ĐIỂM CAO NHẤT','Vận tốc đứng = 0')+
      camera(ruler(232,280,644,10)+stroke('M246 280H405','#FFD75D',3,'stroke-dasharray="7 9"')+
        human(x,635-350*(1-(1-jump)**2),.77,jump,'air'),{x:295,y:390,zoom:1+.08*jump})+
      plate('≈ 30 m',126,318,{color:gold});
  },
  fall(p,t){
    const q=seg(p,.06,.78), landed=p>=.78, y=278+358*q*q;
    const scen=court(646)+ruler(230,278,638,10)+human(283,y,.81,q,landed?'land':'air')+
      (landed?oval(283,637,59*(1-ss(seg(p,.78,1))),13,'#F0B285','opacity=".55"'):
        arrow(333,y-90,333,Math.min(611,y-86+90*q+19),warm,5));
    return district(t)+brand('RƠI VỀ MẶT SÂN')+header('TỐC ĐỘ TRƯỚC KHI ĐÁP','Gần 90 km/h')+
      camera(scen,{x:282,y:438,zoom:1+.06*q,dy:-13*q});
  },
  brake(p,t){
    return background('lab',t)+brand('THÍ NGHIỆM SO SÁNH')+header('CÙNG TỐC ĐỘ LÚC CHẠM','Hãm nhanh hay chậm?')+bumpers(p);
  },
  force(p,t){
    const q=seg(p,.06,.72);
    return background('lab',t)+brand('ĐO THỜI GIAN HÃM')+header('CÙNG MỨC ĐỔI VẬN TỐC','Dừng lâu, lực giảm')+
      rect(31,233,478,413,'#1D3756',24)+meter(274,325,ss(seg(p,.13,.32)),blue)+meter(274,431,ss(seg(p,.24,.77)),aqua)+
      label('Bệ cứng',367,308,{color:blue})+label('Bệ mềm',367,413,{color:aqua})+
      camera(tomhung(143,522,{scale:.77,action:'measuring',p:q,seconds:t}),{x:145,y:465,zoom:1+.08*q})+
      plate('Lực trung bình',369,565,{size:23});
  },
  payoff(p,t){
    const q=ss(seg(p,.06,.76));
    return district(t)+brand('KẾT QUẢ')+header('HAI VIỆC KHÁC NHAU','Bật lên  /  Hãm lại')+
      court(653)+camera(tomhung(124+92*q,562,{scale:.77,action:p<.72?'walking':'reaction',p,seconds:t})+
        stroke('M321 600V319','#89D7C8',3,'stroke-dasharray="7 9"')+
        arrow(340,380,340,588,warm,5),{x:250,y:480,zoom:1+.05*q});
  },
};
