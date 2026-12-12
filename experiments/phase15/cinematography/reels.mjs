import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {cameraRecords,semanticLayers} from './camera.mjs';
import {stageComposition,compositionRecords,transitionRecords} from './staging.mjs';

const names={
  'slow-push-in':'Tiến gần', 'fast-push-in':'Áp sát', 'dramatic-push-in':'Nhấn vào chủ thể', 'crash-zoom':'Thu hẹp góc nhìn', 'snap-zoom':'Bắt lấy chi tiết',
  'smooth-pull-back':'Lùi khỏi chủ thể','reveal-pull-back':'Mở rộng khung hình','focus-transfer':'Chuyển điểm nhìn','wide-lens-establish':'Mở góc nhìn',
  'orbital-zoom':'Vòng theo quỹ đạo','spiral-approach':'Đường xoắn tiến gần','tracking-zoom':'Bám vật đang bay','dolly-zoom':'Giữ kích thước chủ thể',
  'over-the-object':'Vòng qua phía trên','foreground-fly-by':'Lướt qua tiền cảnh','parallax-reveal':'Tách lớp không gian','fly-through':'Bay giữa các lớp',
  'horizon-reveal':'Mở đường chân trời','surface-descent':'Đến gần bề mặt','atmospheric-descent':'Hạ qua lớp khí','pedestal-inspection':'Đổi góc với mặt vành',
  'macro-dive':'Tiến vào mặt đá','nested-semantic-zoom':'Từ vật thể đến vật liệu','continuous-semantic-zoom':'Theo dấu bề mặt','infinite-zoom':'Lồng ba thang cảnh',
  'object-to-object':'Từ hành tinh đến vệ tinh','cross-section-reveal':'Mở mặt cắt','surface-to-macro':'Từ mặt đá đến chi tiết','planet-to-structure':'Từ hành tinh đến lõi',
  'solar-system-to-planet':'Từ quỹ đạo đến hành tinh','galaxy-to-star-system':'Từ thiên hà đến hệ sao','universe-to-galaxy':'Chọn một thiên hà','microscope-style-zoom':'Quan sát mẫu vật',
  'match-anchor-zoom':'Nối điểm neo','perspective-match':'Khớp phối cảnh','object-portal':'Qua cửa sổ vật thể','occlusion-transition':'Qua sau tiền cảnh',
  'zoom-through':'Qua khe mở','layer-transition':'Tách lớp kế tiếp','pov-transition':'Đổi điểm quan sát','rack-and-retreat':'Mở cảnh khi đổi tiêu điểm'
};
const body=(id,asset,position,radius,extra={})=>({id,asset,position,radius,...extra});
const timed=(id,property,start,end)=>({type:'keys',property,keys:[{t:0,value:start},{t:1,value:end}]});
const basic=(id,i,hero='saturn')=>{
  const d=cameraRecords.find(row=>row.id===id);
  const focus=body('hero',hero,[0,0,0],.92,{spin:24});
  const other=body('secondary',i%2?'earth':'moon',[1.59,.34,-1.4],.52);
  const far=body('distance','sun',[-2.1,.65,-3.5],.48);
  return {id:'cam_'+id.replaceAll('-','_'),layout:'wide',composition:'mechanismDetail',objective:d.visualIntent,
    camera:{mode:'path',recipe:id,target:'hero',center:[272,442]},
    entities:[focus,other,far],annotations:[{value:names[id],position:[270,175],type:'mask',size:28}],
    duration:Math.max(47,Math.round(d.durationFrames*.72))};
};
function semantic(row,index){
  const id=row.id;
  const base=basic(id,index,['moon','comet','asteroid'][index%3]);
  const obj=base.entities[0];
  if(['cross-section-reveal','planet-to-structure'].includes(id)){
    obj.asset='earth';
    base.entities=[obj,body('layers','earth',[0,0,0],.92,{variant:'section',spin:24})];
    base.camera.stops=['layers'];base.camera.center=[238,449];
    return semanticLayers(base,[{id:'hero',at:0,leave:.31,span:.20},{id:'layers',at:.28,span:.22}]);
  }
  if(id==='object-to-object'||id==='solar-system-to-planet'){
    obj.asset=id==='object-to-object'?'earth':'sun';
    base.entities[1].asset=id==='object-to-object'?'moon':'earth';base.entities[1].radius=.74;
    base.camera.stops=['secondary'];return base;
  }
  if(id==='galaxy-to-star-system'||id==='universe-to-galaxy'||id==='infinite-zoom'){
    const wide=id==='universe-to-galaxy';
    base.entities=[body('hero','spiral-galaxy',[-.16,.0,-.29],1.43,{spin:30}),
      body('middle',wide?'elliptical-galaxy':'sun',[.54,.08,.19],wide?.71:.36),
      body('close',wide?'spiral-galaxy':'earth',[.88,.13,.42],wide?.77:.39)];
    if(wide)base.entities.push(body('neighbour','elliptical-galaxy',[-1.55,.48,-1],.57));
    base.camera.stops=['middle','close'];
    return semanticLayers(base,[{id:'hero',at:0,leave:.35,span:.17},{id:'middle',at:.22,span:.14,leave:.61},{id:'close',at:.55,span:.16}]);
  }
  // Rotate around actual 14D surface relief, then expose the material/flow local to the chosen hero.
  const kind=obj.asset;
  if(kind==='moon'||kind==='asteroid'){
    // Keep the same curved/fragmented surface under the camera as the real material LOD emerges.
    obj.anchors={detail:[.26,.12,.87]};
    base.entities=[obj];
    base.camera.stops=['hero.detail'];
    return base;
  }
  const sample='gas-jet';
  base.entities=[obj,body('sample',sample,[.21,.03,.79],kind==='comet'?.31:.39,{seed:419,spin:-37,layer:2}),
    body('grain',kind==='comet'?'coma-glow':'asteroid',[.33,.09,.99],.16,{seed:813,spin:56,layer:3})];
  base.camera.stops=['sample','grain'];
  return semanticLayers(base,[{id:'sample',at:.35,span:.20},{id:'grain',at:.64,span:.16}]);
}
function demonstration(row,i){
  if(row.group==='semantic')return semantic(row,i);
  const s=basic(row.id,i,['saturn','earth','comet','moon','asteroid'][i%5]);
  if(['pan','handoff','levels'].includes(row.technique))s.camera.endTarget='secondary';
  if(['truck','corridor','compensated'].includes(row.technique))s.entities.push(body('occluder','asteroid',[-.77,-.26,2.45],.47,{layer:2,spin:-35}));
  if(row.id==='tracking-zoom')s.entities[0].motion=[timed('hero','position',[-1.2,-.36,-.3],[1.12,.48,.35])];
  if(row.technique==='descent'){
    s.entities[0].asset=row.id==='atmospheric-descent'?'earth':'moon';
    s.camera.rangeFactor=1.3;
    s.camera.surfaceAim=.67;
  }
  if(row.id==='horizon-reveal'){
    s.entities[0].asset='earth';s.entities[0].radius=1.76;
    s.camera.surfaceAim=1.44;s.camera.rangeFactor=.71;
  }
  if(row.id==='pedestal-inspection')s.entities[0].asset='saturn';
  return s;
}
const build=(id,scenes)=>{
  let elapsed=0;
  // A repeated specimen receives an independent scene key; subsequent edits can be cached individually.
  const items=scenes.map((s,i)=>({...s,id:'r'+String(i+1).padStart(2,'0')+'_'+s.id}));
  return {spec:{version:'14c.1',title:id,scenes:items},timeline:{fps:30,captionMode:'off',totalFrames:items.reduce((v,s)=>v+s.duration,0),
    shots:items.map(s=>({id:s.id,globalStartFrame:elapsed,globalEndFrame:elapsed+=s.duration}))}};
};
export function reels(){
  const result={};
  for(const group of ['focus','spatial','semantic','transition']){
    const scenes=cameraRecords.filter(r=>r.group===group).map(demonstration);
    if(group==='transition')for(let i=1;i<scenes.length;i++){
      scenes[i].bridge={type:['match-anchor','object-portal','foreground-wipe','spatial-continuity'][(i-1)%4],anchor:'hero',frames:15};
    }
    result['zoom-'+group]=build('zoom-'+group,scenes);
  }
  const by=id=>demonstration(cameraRecords.find(r=>r.id===id),2);
  const zoom=['reveal-pull-back','dolly-zoom','macro-dive','galaxy-to-star-system','cross-section-reveal','orbital-zoom'].map(by);
  result['advanced-zoom-reel']=build('advanced-zoom-reel',zoom);
  const layouts=['orbital-pair','depth-ladder','horizon-witness','diagonal-process','specimen-tray','three-depth-triangle','transit-silhouette'];
  const shots=['orbital-zoom','parallax-reveal','horizon-reveal','focus-transfer','pedestal-inspection','fly-through','smooth-pull-back'].map((id,i)=>{
    const s=by(id),form=layouts[i];
    const center=compositionRecords.find(r=>r.id===form).slots[0];
    s.staging={recipe:form,members:['hero','secondary','distance'],origin:center.map(v=>-v)};
    s.annotations[0].value=names[id];
    if(i)s.bridge={type:transitionRecords[(i-1)*2].id,anchor:'hero',frames:19};
    return stageComposition(s);
  });
  result['cinematic-camera-reel']=build('cinematic-camera-reel',shots);
  return result;
}
export async function writeReels(folder){
  await fs.mkdir(folder,{recursive:true});
  for(const [id,data] of Object.entries(reels()))for(const [key,obj] of Object.entries(data))
    await fs.writeFile(path.join(folder,id+'-'+key+'.json'),JSON.stringify(obj,null,2)+'\n');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(!process.argv[2])throw new Error('Specify output directory');
  await writeReels(process.argv[2]);
}
