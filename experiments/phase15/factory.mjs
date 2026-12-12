import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {records} from './registry.mjs';
import {drawAssembly,record,oxideBlueprint} from './fabrication.mjs';
import {certifyBatch} from './gallery.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const out=process.env.TOMHUNG_FACTORY_REVIEW??path.resolve(here,'../../../../out/phase15-review');
const catalog=path.join(here,'factory/catalog.json');
const hash=x=>createHash('sha256').update(x).digest('hex');
const matches=(values,needs)=>(needs??[]).every(key=>values?.includes(key));
export function compatible(r,req){return matches(r.camera,req.camera)&&matches(r.motion,req.motion)&&matches(r.lod,req.lod)&&
  (!req.quality||req.quality===r.quality||req.quality==='spatial'&&['volume','relief','assembly','projected-hero','globe','mesh'].includes(r.model))&&
  (!req.variant||r.variants?.includes(req.variant));}
export function resolve(req,rows=records){
  const exact=rows.find(r=>r.id===req.id);
  if(exact&&compatible(exact,req))return {kind:req.variant?'variant-reuse':'exact-reuse',ids:[req.id]};
  const variant=rows.find(r=>(r.identity===req.id||req.acceptedIds?.includes(r.id))&&compatible(r,req));
  if(variant)return {kind:'variant-reuse',ids:[variant.id]};
  if(req.components?.length&&req.components.every(part=>rows.some(r=>r.id===part.id&&compatible(r,part))))
    return {kind:'composed-reuse',ids:req.components.map(p=>p.id)};
  if(exact&&req.parameters&&compatible(exact,{...req,variant:null})&&Object.keys(req.parameters).every(k=>exact.parameters?.includes(k)))
    return {kind:'parameterized-adaptation',ids:[exact.id],parameters:req.parameters};
  return {kind:'gap',id:req.id,nearest:rows.map(r=>[r.id,(req.tags??[]).filter(tag=>r.tags?.includes(tag)).length])
    .filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,4).map(x=>x[0]),requirements:req};
}
const finiteVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
export function validateDesign(b){
  assert.match(b.id,/^[a-z0-9-]{2,75}$/);assert.ok(b.intent&&b.tags?.length&&b.limits&&b.wave&&b.model==='assembly');
  assert.ok(b.parts?.length&&b.parts.length<=120);
  if(['A','B','C','E','F','H'].includes(b.wave))assert.match(b.scienceSource,/^https:\/\//);
  for(const p of b.parts){
    assert.ok(['grain','box','rod','lathe','orb'].includes(p.shape)&&finiteVec(p.at)&&finiteVec(p.size)&&p.size.every(v=>v>0&&v<=15));
    assert.ok(finiteVec(p.color)&&p.color.every(x=>x>=0&&x<=255));
    if(p.shape==='rod')assert.ok(finiteVec(p.end)&&p.end.some((v,i)=>v!==p.at[i]));
    if(p.shape==='lathe')assert.ok(p.profile?.length>=2&&p.profile.every(v=>v.length===2&&v.every(Number.isFinite)&&v[1]>0));
  }
}
export async function fulfill(req){
  assert.match(req.id,/^[a-z0-9-]{2,75}$/);
  await fs.mkdir(out,{recursive:true});
  const guard=catalog+'.lock',lock=await fs.open(guard,'wx');
  try{
    const saved=JSON.parse(await fs.readFile(catalog,'utf8')), rows=[...records.filter(r=>!saved.some(b=>b.id===r.id)),...saved.map(record)];
    const result=resolve(req,rows);
    if(result.kind!=='gap')return result;
    await fs.writeFile(path.join(out,'gap-'+req.id+'.json'),JSON.stringify(result,null,2));
    const base=rows.find(r=>r.id===req.extend),design=req.blueprint;
    if(!design)return result;
    if(req.extend&&!base?.parts)throw new Error('No compatible editable assembly for extension');
    const id=design.id;
    assert.equal(id,req.id);assert.ok(!rows.some(r=>r.id===id),'stable id conflict');
    const b={...design,parts:[...(base?.parts??[]),...design.parts],...(base?{derivedFrom:base.id}:{})};
    validateDesign(b);assert.ok(compatible(record(b),req),'candidate cannot meet requested capabilities');
    const signature=hash(JSON.stringify(b.parts));assert.ok(!rows.some(r=>r.parts&&hash(JSON.stringify(r.parts))===signature),'duplicate implementation');
    const batch='factory-'+id;
    await certifyBatch(batch,[record(b)],(e,c)=>drawAssembly(b,e,c));
    const [proof]=JSON.parse(await fs.readFile(path.join(out,batch+'-registry.json'),'utf8'));
    assert.equal(proof.license,'ORIGINAL-INTERNAL');assert.equal(proof.testEvidence.length,4);
    assert.ok(proof.testEvidence.every(v=>v.stable&&v.framed&&v.poseChanges));
    for(const v of proof.views)assert.equal(hash(await fs.readFile(path.join(out,v.file))),v.sha256);
    const output={...b,version:'15.1',license:proof.license,provenance:'Original Studio procedural assembly',
      geometrySha256:signature,evidence:batch+'-registry.json'};
    await fs.writeFile(catalog+'.tmp',JSON.stringify([...saved,output],null,2)+'\n');
    await fs.rename(catalog+'.tmp',catalog);
    return {kind:base?'asset-extension':'new-asset',ids:[id],evidence:output.evidence};
  }finally{await lock.close();await fs.unlink(guard);}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const input=process.argv[2];const req=input==='oxide'?{id:oxideBlueprint.id,tags:oxideBlueprint.tags,variant:'section',camera:['macro'],blueprint:oxideBlueprint}:JSON.parse(await fs.readFile(input,'utf8'));
  assert.match(req.id,/^[a-z0-9-]{2,75}$/);console.log(JSON.stringify(await fulfill(req),null,2));
}

