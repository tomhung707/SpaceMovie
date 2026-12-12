import {aqua, gold, warm, background, brand, header, label, arrow, ground, ruler, meter, camera} from './lib/art.mjs';
import {tomhung,actions} from './lib/tomhung.mjs';
import {ball, backpack, court, human, building, plane, cabin} from './lib/props.mjs';

const names=['Đứng yên','Bay nhẹ','Suy nghĩ','Bất ngờ','Chỉ tay','Giải thích','Đi bộ','Chạy','Bật nhảy',
  'Tiếp đất','Cầm đạo cụ','Đo khoảng cách','Soi vật mẫu','Nhìn kính thiên văn','Bấm nút','Quan sát','Phản ứng','Làm thí nghiệm'];
export const assets=['tomhung','backpack','practice-ball','court','demonstrator','ruler','tower','airliner','cabin','flat-camera','comparison-meter'];
export const events=[];
const showcase=(visual,title)=>background('mass',0)+brand('THƯ VIỆN HÌNH ẢNH')+header('MODULE TÁI SỬ DỤNG',title)+visual;
export const scenes=Object.fromEntries(actions.map((action,i)=>[action,(p,t)=>{
  const x=action==='walking'||action==='running'?120+280*p:270;
  const y=action==='landing'?480+92*Math.min(1,p*3):570;
  return background('lab',t)+brand('MASCOT TOMHƯNG')+header('CHUYỂN ĐỘNG',names[i])+ground(652)+
    tomhung(x,y,{action,p,seconds:t,scale:1,held:action==='holding'||action==='demonstrating'?ball(0,0,23):''});
}]));
Object.assign(scenes,{
  backpack:()=>showcase(backpack(270,489,2.5),'Ba lô'),
  ball:()=>showcase(ball(270,478,85,17),'Quả bóng'),
  court:()=>showcase(court(575)+human(260,470,1.3,.6,'air'),'Sân thể nghiệm'),
  scale:()=>showcase(building(363,662,10,.88)+ruler(158,278,660,10)+human(132,657,.55),'Thước chiều cao'),
  flight:()=>showcase(plane(266,431,1.25)+arrow(199,565,359,565,gold),'Máy bay'),
  cabin:()=>showcase(cabin(667,0)+ball(270,447,38),'Khoang hành khách'),
  diagrams:()=>showcase(meter(69,404,.37,warm)+meter(69,500,.9,aqua)+arrow(384,431,384,525,gold),'Thanh thời gian'),
  camera:(p)=>showcase(camera(backpack(270,492,.9),{x:270,y:492,zoom:1+1.8*p}),'Camera và zoom'),
});
