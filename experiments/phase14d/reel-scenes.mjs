import fs from 'node:fs/promises';
import path from 'node:path';

const entity=(id,asset,position,radius,extra={})=>({id,asset,position,radius,...extra});
const cam=(mode,offset,extra={})=>({mode,offset,...extra});
const title=(value,position=[270,168],type='keyword',extra={})=>({value,position,type,...extra});
const scene=(id,layout,duration,objective,camera,entities,annotations=[],extra={})=>({id,layout,duration,objective,composition:'mechanismDetail',camera,entities,annotations,...extra});
const cosmos=()=>[entity('earth','earth',[0,.02,0],1.32,{spin:-41,lightFrom:'sun'}),entity('moon','moon',[2.09,.28,-.34],.57,{lightFrom:'sun'}),entity('sun','sun',[-3.87,.55,-1.73],.78)];
const comet=()=>[entity('head','comet',[0,0,0],.88,{spin:28,lightFrom:'sun'}),entity('sun','sun',[-2.9,.72,-1.2],.56),
  entity('coma','coma-glow',[0,0,0],1.05,{parent:'head',layer:-3}),
  entity('gas','gas-jet',[.14,.05,.01],1.15,{parent:'head',aimAwayFrom:'sun',layer:-1})];
const scenes=[
  scene('r01_establish','wide',57,'Cho thấy nguồn sáng và hai vật thể ở ba khoảng cách.',cam('orbit',null,{target:'earth',distance:10.7,latitude:13,endLatitude:27,longitude:-16,endLongitude:9,center:[258,410]}),cosmos(),[title('QUỸ ĐẠO',[270,174],'mask')]),
  scene('r02_asymmetric','asymmetric',55,'Dùng cùng tâm Trái Đất để cắt vào vệt mép khí quyển.',cam('dolly',[.32,.64,5.5],{target:'earth',from:1.26,to:.93}),cosmos(),[title('MÉP KHÍ QUYỂN',[160,190],'anchor',{target:'earth',start:.23})],{bridge:{type:'match-anchor',anchor:'earth',frames:15}}),
  scene('r03_macro','macro',105,'Tiến từ hình toàn hạt nhân tới gờ và rãnh bề mặt bằng thay đổi khoảng cách máy.',cam('path',[0,0,8],{target:'head',center:[267,445],keys:[{t:0,position:[-.6,1.1,10.4]},{t:.58,position:[.9,.75,4.1]},{t:1,position:[.28,.26,2.07]}]}),
    comet(),[title('BỀ MẶT HẠT NHÂN',[270,166],'mask',{start:.36})],{grade:'plasma'}),
  scene('r04_vent','reveal',58,'Bám hạt nhân qua cửa chuyển cảnh và mở đường khí rời bề mặt.',cam('orbit',null,{target:'head',latitude:15,endLatitude:39,longitude:-24,endLongitude:41,distance:4.5,center:[207,450]}),
    comet(),[title('KHÍ THOÁT RA',[358,266],'anchor',{target:'gas',start:.30})],{grade:'plasma',bridge:{type:'object-portal',anchor:'head',frames:16}}),
  scene('r05_surface','pov',60,'Camera hạ gần bề mặt Mặt Trăng, đường chân trời mang lại cảm giác tầm mắt.',
    cam('surface-descent',null,{target:'moon',radius:1,from:2.3,to:.43,latitude:10,endLatitude:18,longitude:18,endLongitude:25,pitch:-49,azimuth:20,center:[271,429]}),
    [entity('moon','moon',[0,0,0],1,{spin:16}),entity('ridge','lunar-highlands',[.47,.49,.84],.55,{layer:2}),entity('earth','earth',[.76,.84,-3.8],1.2,{spin:-65})],
    [title('HẠ THẤP TẦM NHÌN',[270,155],'mask')]),
  scene('r06_foreground','foreground',59,'Vật thể gần đi ngang khung khi Trái Đất giữ vai trò điểm neo.',
    cam('foreground-occlusion',[-2.7,.7,6.9],{target:'earth',endOffset:[3.1,.55,6.65],center:[290,418]}),
    [...cosmos(),entity('rock','asteroid',[0,.30,3.88],.86,{layer:3,lightFrom:'sun'})],[title('TIỀN CẢNH',[270,188],'mask',{start:.23})],
    {bridge:{type:'foreground-wipe',anchor:'earth',frames:16}}),
  scene('r07_plane','negative',58,'Nhìn mặt phẳng vành từ trên xuống qua gần ngang để lộ thứ tự lớp trước sau.',
    cam('orbit',null,{target:'planet',latitude:45,endLatitude:-14,longitude:-24,endLongitude:20,distance:6.1,center:[275,430]}),
    [entity('planet','saturn',[0,0,0],1.19,{spin:32}),entity('moon','moon',[-2.35,.28,-1],.32)],
    [title('MẶT PHẲNG VÀNH',[266,159],'mask')]),
  scene('r08_cutaway','cutaway',56,'Đĩa sáng chiếu trước và sau bóng hố đen ở một góc nghiêng.',
    cam('orbit',null,{target:'hole',latitude:16,endLatitude:33,longitude:-19,endLongitude:32,distance:5.1}),
    [entity('hole','black-hole',[0,0,0],1.01,{spin:-18})],[title('ĐĨA BỒI TỤ',[275,164],'mask')],{grade:'plasma'}),
  scene('r09_split','split',59,'Hai panel nhìn cùng một cấu trúc thiên hà từ hai độ cao.',cam('hold',[0,2.8,8],{target:'galaxy'}),
    [entity('galaxy','spiral-galaxy',[0,0,0],1.35,{spin:31})],[title('CÙNG MỘT THIÊN HÀ',[266,162],'comparison')],
    {panels:[{label:'NHÌN NGHIÊNG',camera:cam('hold',[.2,1.2,9],{target:'galaxy'})},{label:'NHÌN TỪ TRÊN',camera:cam('hold',[.2,7.2,4.4],{target:'galaxy'})}]}),
  scene('r10_type','typography',57,'Giữ máy và dành phần trên cho con số đọc được ở kích cỡ điện thoại.',cam('hold',[0,1,8.3],{target:'earth',center:[270,521]}),
    cosmos(),[title('27,3 NGÀY',[267,236],'metric',{start:.04}),title('MỘT VÒNG QUỸ ĐẠO MẶT TRĂNG',[270,293],'comparison',{start:.25})]),
  scene('r11_anchored','anchored',58,'Nhãn đi theo đường mép vật thể khi đổi góc và dùng lớp sáng để tách vùng râm.',
    cam('orbit',null,{target:'earth',latitude:17,endLatitude:26,longitude:-13,endLongitude:21,distance:5.9,center:[278,440]}),
    cosmos(),[title('VIỀN KHÍ QUYỂN',[362,253],'anchor',{target:'earth.north',start:.20,size:24})],
    {bridge:{type:'spatial-continuity',anchor:'earth',frames:14}}),
  scene('r12_hero','hero',54,'TomHưng giữ vùng dưới bên trái, hình Mặt Trời đủ lớn ở giữa.',cam('macro',[.2,.4,5.3],{target:'sun',from:1.15,to:.78,center:[306,433]}),
    [entity('sun','sun',[0,0,0],1.24),entity('rock','asteroid',[-.88,-.42,1.46],.45,{layer:2})],
    [title('MẶT TRỜI',[273,186],'settle')],{grade:'plasma',host:{motion:'point-right',side:'left',target:'sun',y:669,scale:.67}}),
  scene('r13_section','cutaway',53,'Mở một tiết diện minh họa qua vỏ, manti và lõi của cùng một hình cầu.',cam('hold',[.6,.4,5.1],{target:'earth',center:[242,446]}),
    [entity('earth','earth',[0,0,0],1.70,{variant:'section',spin:-28})],
    [title('MẶT CẮT TRÁI ĐẤT',[269,181],'mask'),title('LÕI',[403,481],'anchor',{target:'earth',color:'gold',start:.27,size:25})],{grade:'diagram'})
];

export function reel(){
  let elapsed=0;
  const shots=scenes.map(({duration,id})=>({id,globalStartFrame:elapsed,globalEndFrame:elapsed+=duration}));
  return {spec:{version:'14c.1',title:'Cinematic test reel',scenes},timeline:{fps:30,captionMode:'off',totalFrames:elapsed,shots}};
}

if(process.argv[2]){
  const output=process.argv[2];await fs.mkdir(output,{recursive:true});
  for(const [key,value] of Object.entries(reel()))await fs.writeFile(path.join(output,`reel-${key}.json`),JSON.stringify(value,null,2)+'\n','utf8');
}
