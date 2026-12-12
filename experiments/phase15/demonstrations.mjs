import fs from 'node:fs/promises';
import path from 'node:path';
import {acting} from './acting.mjs';
import {addedMotion} from './motion.mjs';

const scene=(i,hero,title)=>({id:'demo-'+(i+1),objective:title,layout:'hero',composition:'mechanismDetail',grade:'diagram',
 camera:{mode:'orbit',target:'subject',latitude:17,endLatitude:23,longitude:-8,endLongitude:12,distance:5.3,center:[313,405]},
 entities:[{id:'subject',asset:hero,position:[0,0,0],radius:1.02}],
 annotations:[{type:'mask',position:[270,188],value:title,size:29}]});
const actionAssets=['martian-escarpment','surface-marker','moon','crew-capsule','spiral-galaxy','oxide-coated-grain','solar-satellite','earth','crater','observation-window','saturn','asteroid','modular-station','sampling-probe','binary-system','moon','stellar-nursery-knot','mars-globe'];
const motionTitles=['Đường bay ném xiên','Nhanh hơn ở cận điểm','Vật chất xoáy vào','Dòng bụi cuốn đi','Cung từ trường','Khí nóng dâng lên','Phản lực sau chạm','Mở bản lề','Đảo hướng trục','Giảm chấn','Xung nén','Rơi tự do','Tách tầng','Vào quỹ đạo','Dao động con lắc','Tịnh tiến và quay','Biến dạng minh họa','Dòng xoắn ốc'];
const motionAssets=['asteroid','moon','comet','oxide-coated-grain','light-probe','coma-glow','asteroid','solar-satellite','saturn','sampling-probe','shell-remnant','oxide-coated-grain','crew-capsule','moon','pendulum-clock','mars-rover','tidal-tail','bipolar-outflow'];
const dest=process.argv[2];
for(const kind of ['character','motion']){
  const scenes=kind==='character'?Object.entries(acting).map(([id,[title]],i)=>{
    const s=scene(i,actionAssets[i]==='crater'?'impact-basin':actionAssets[i],title);
    s.host={action:id,motion:'explain',target:'subject',side:'left',scale:.91,y:606};
    return s;
  }):Object.keys(addedMotion).map((id,i)=>{
    const s=scene(i,motionAssets[i],motionTitles[i]);
    s.entities[0].motion=[{type:id,delta:[1.25,.16,.18]}];
    s.entities.push({id:'reference',asset:'observer-marker',radius:.18,position:[-1.36,-.55,0]});
    s.camera={mode:'hold',offset:[.75,1.64,5.8],center:[260,423],look:[0,0,0]};
    return s;
  });
  const duration=kind==='character'?54:48;
  const shots=scenes.map((s,i)=>({id:s.id,globalStartFrame:i*duration,globalEndFrame:(i+1)*duration}));
  const name=kind+'-motion-reel';
  await fs.mkdir(dest,{recursive:true});
  for(const [suffix,data] of Object.entries({spec:{version:'14c.1',title:name,scenes},timeline:{fps:30,captionMode:'off',totalFrames:duration*shots.length,shots}}))
    await fs.writeFile(path.join(dest,name+'-'+suffix+'.json'),JSON.stringify(data,null,2));
}

