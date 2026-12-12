import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {records} from './registry.mjs';
import {compatible,fulfill,resolve} from './factory.mjs';
import {record} from './fabrication.mjs';
import {cameraRecords} from './cinematography/camera.mjs';
import {tracks} from '../phase14c/motion.mjs';
import {addedMotion} from './motion.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const read=async p=>JSON.parse((await fs.readFile(p,'utf8')).replace(/^\uFEFF/,''));
const write=(p,v)=>fs.writeFile(p,JSON.stringify(v,null,2)+'\n');
export async function plan(source,destination,options={}){
  const spec=await read(source);const rows=[...records],events=[],compositions=[],failures=[];
  const motion=new Set([...Object.keys(tracks),...Object.keys(addedMotion),'keys']);
  for(const scene of spec.scenes){
    const camera=scene.camera;
    if(camera.recipe&&!cameraRecords.some(c=>c.id===camera.recipe))throw new Error('Unknown camera recipe '+camera.recipe);
    for(const e of scene.entities){
      for(const m of e.motion??[])if(!motion.has(m.type))throw new Error('Unregistered motion '+m.type);
      if(!e.asset&&!e.request)continue;
      const req=e.request??{id:e.asset},site={scene:scene.id,entity:e.id};
      if(!/^[a-z0-9-]{2,75}$/.test(req.id))throw new Error('Invalid registered asset id '+req.id);
      let decision=resolve(req,rows);
      if(decision.kind==='gap'){
        await fs.mkdir(destination,{recursive:true});
        await write(path.join(destination,'gap-'+req.id+'.json'),decision);
        const pathToRecipe=options.recipes&&path.join(options.recipes,req.id+'.json');
        const recipe=pathToRecipe&&await fs.readFile(pathToRecipe,'utf8').then(JSON.parse,err=>{if(err.code==='ENOENT')return null;throw err});
        if(recipe){
          decision=await fulfill({...recipe,...req});const saved=await read(path.join(here,'factory/catalog.json'));
          for(const b of saved)if(!rows.some(r=>r.id===b.id))rows.push(record(b));
        }
      }
      if(decision.kind==='gap'){failures.push({...site,...decision});continue;}
      if(decision.kind==='composed-reuse'){
        if(!req.components.every(p=>p.offset&&p.scale>0))throw new Error('Component placement required for '+req.id);
        e.childrenResolved=req.components.map((p,i)=>({id:e.id+'-component-'+i,parent:e.id,position:p.offset,radius:p.scale,asset:p.id}));
        delete e.asset;
      }else{e.asset=decision.ids[0];if(req.variant)e.variant=req.variant;if(decision.parameters)Object.assign(e,decision.parameters);}
      if(e.variant&&decision.kind==='exact-reuse')decision={...decision,kind:'variant-reuse',variant:e.variant};
      const row=rows.find(r=>r.id===e.asset);
      events.push({...site,...decision,requirements:req,assetModel:row?.model??'composition',verifiedCapabilities:row?compatible(row,req):true});
    }
    scene.entities=scene.entities.flatMap(e=>{const children=e.childrenResolved??[];delete e.childrenResolved;return [e,...children]});
    const ids=[...new Set(scene.entities.map(e=>e.asset).filter(Boolean))];
    if(ids.length>1)compositions.push({scene:scene.id,assets:ids,objective:scene.objective});
  }
  await fs.mkdir(destination,{recursive:true});
  await write(path.join(destination,'asset-resolution.json'),{title:spec.title,events,compositions,failures,camera:spec.scenes.map(s=>s.camera.recipe??s.camera.mode),
    motion:[...new Set(spec.scenes.flatMap(s=>s.entities.flatMap(e=>(e.motion??[]).map(m=>m.type))))],status:failures.length?'BLOCKED':'READY'});
  if(failures.length)throw new Error('Unresolved asset requirements: '+failures.map(f=>f.id).join(', '));
  await write(path.join(destination,'resolved-spec.json'),spec);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await plan(process.argv[2],process.argv[3],{recipes:process.argv[4]});

