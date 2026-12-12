import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {cameraRecords} from './cinematography/camera.mjs';
import {compositionRecords,transitionRecords} from './cinematography/staging.mjs';
import {compatible} from './factory.mjs';
import {newRecords,heritage} from './registry.mjs';
import {addedMotion} from './motion.mjs';
import {acting} from './acting.mjs';
import {cameras} from '../phase14c/camera.mjs';
import {tracks,typeStyles,transitions} from '../phase14c/motion.mjs';
import {layouts,transitions as bridges} from '../phase14d/director.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const put=(dest,name,value)=>fs.writeFile(path.join(dest,name),JSON.stringify(value,null,2)+'\n');
const newIds=new Set(newRecords.map(r=>r.id));
const strip=({parts,testEvidence,views,...r})=>r;
const match=(a,wanted)=>new Set(a.tags.map(x=>x.toLowerCase())).intersection(new Set(wanted)).size;

export async function exportRegistry(dest){
  await fs.mkdir(dest,{recursive:true});
  const files=(await fs.readdir(dest)).filter(f=>f.endsWith('-registry.json'));
  const galleries=[];
  for(const f of files){
    const data=JSON.parse(await fs.readFile(path.join(dest,f),'utf8'));
    galleries.push(...data.filter?.(r=>newIds.has(r.id))??[]);
  }
  const asset=[...heritage,...newRecords.map(r=>{
    const evidence=galleries.find(x=>x.id===r.id);
    if(!evidence)throw new Error('Missing rendered certification for '+r.id);
    return {...r,...evidence,quality:['projected-hero','volume','globe'].includes(r.model)?'spatial':'illustration'};
  })];
  if(asset.length!==new Set(asset.map(r=>r.id)).size)throw new Error('Duplicate stable IDs');
  const cap=(items,kind,source)=>Object.keys(items).map(id=>({id,kind,source}));
  const camera=[...cameraRecords,...Object.keys(cameras).filter(id=>!cameraRecords.some(r=>r.id===id)).map(id=>({id,kind:'inherited-camera-mode',intent:cameras[id]}))];
  const motion=[...cap(tracks,'object-motion','14C'),...cap(typeStyles,'typography','14C'),
    ...cap(addedMotion,'object-motion','15').map(r=>({...r,deterministic:true,preview:'motion-motion-reel.mp4',
      applicableTo:'World-space entities. Rotation, scale and positional effects depend on asset anchors and camera clearance.'})),
    ...Object.entries(acting).map(([id,[intent,rigMotion,prop]])=>({id,kind:'character-action',intent,rigMotion,prop,
      supported:['tomhung-cosmic-v1'],deterministic:true,preview:'character-motion-reel.mp4'}))];
  const composition=[...compositionRecords,...Object.entries(layouts).map(([id,center])=>({id,kind:'screen-layout',center,source:'14D'}))];
  const transition=[...transitionRecords,...bridges.map(id=>({id,kind:'shared-anchor-bridge',source:'14D'})),{id:'cut',kind:'direct edit',source:'14C'},{id:'fade',kind:'luma fade',source:'14C'},{id:'aperture',kind:'radial reveal',source:'14C'}];
  const indexes=[['ASSET',asset],['CAMERA',camera],['MOTION',motion],['COMPOSITION',composition],['TRANSITION',transition]];
  for(const [name,index] of indexes){
    await put(dest,name+'_REGISTRY.json',index);
    const compact=name==='ASSET'?index.map(strip):name==='CAMERA'?index.map(r=>({id:r.id,group:r.group,intent:r.visualIntent??r.intent,technique:r.technique})):index.map(r=>({id:r.id,kind:r.kind,intent:r.intent}));
    await put(dest,name+'_INDEX_COMPACT.json',compact);
  }
  const schema=JSON.parse(await fs.readFile(path.join(here,'../phase14c/SCENE_SPEC.schema.json'),'utf8'));
  schema.title='Phase 15 Cinematic Scene Spec';
  schema.$defs.scene.properties.camera.properties.recipe={enum:cameraRecords.map(r=>r.id)};
  schema.$defs.scene.properties.camera.properties.stops={type:'array',items:{$ref:'#/$defs/ref'}};
  schema.$defs.scene.properties.host.properties.action={enum:Object.keys(acting)};
  schema.$defs.track.properties.type.enum.push(...Object.keys(addedMotion));
  schema.$defs.entity.properties.request={type:'object',required:['id'],properties:{id:{pattern:'^[a-z0-9-]{2,75}$'}}};
  schema.$defs.scene.properties.bridge={type:'object',required:['type','frames','anchor'],properties:{
    type:{enum:[...bridges,...transitionRecords.map(r=>r.id)]},frames:{type:'integer',minimum:2},anchor:{$ref:'#/$defs/ref'}}};
  await put(dest,'SCENE_SPEC.schema.json',schema);
  const stats={newAssets:newRecords.length,heritageAssets:heritage.length,certifiedViews:galleries.reduce((sum,g)=>sum+g.views.length,0),
    uniqueVariantViews:new Set(galleries.flatMap(g=>g.testEvidence.map(x=>x.geometryHash))).size,
    newCameraRecipes:cameraRecords.length,newObjectMotions:Object.keys(addedMotion).length,characterActions:Object.keys(acting).length,camera:camera.length,motion:motion.length,
    composition:composition.length,transition:transition.length};
  await put(dest,'registry-stats.json',stats);
  console.log(stats);
}
const [action,value]=process.argv.slice(2);
if(action==='export')await exportRegistry(value);
else if(action==='find'){
  const req=JSON.parse(value),tags=req.tags.map(x=>x.toLowerCase());
  const found=[...heritage,...newRecords].filter(r=>compatible(r,req)).map(r=>({...strip(r),score:match(r,tags)}))
    .filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,req.max??12);
  console.log(JSON.stringify(found,null,2));
}

