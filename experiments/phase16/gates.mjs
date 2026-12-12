import {resolve} from '../phase15/factory.mjs';
import {records} from '../phase15/registry.mjs';
import {lookupCamera} from '../phase15/cinematography/camera.mjs';
import {sceneSignature} from './story.mjs';
const canon=x=>String(x??'').normalize('NFC').toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const variantNames=['distant','silhouette','faces','close','macro','surface-detail','fine-grains','surface-grain','banded-limb','distribution','detail'];

export function commercialReadiness({voice,music}){
  const verified=v=>v?.commercial==='VERIFIED_COMMERCIAL'&&Boolean(v.evidence?.length)&&/^[a-f0-9]{64}$/.test(v.sha256??'');
  const flags=[];
  if(!verified(voice))flags.push('VOICE_RIGHTS_UNVERIFIED');
  if(!verified(music))flags.push('MUSIC_RIGHTS_UNVERIFIED');
  return {commercialEvidenceFlags:flags,gate:flags.length?'BLOCKED':'LICENSE_EVIDENCE_RECORDED',
    stage:'HUMAN_REVIEW_PENDING',master:'NOT_RUN',autoPublishAllowed:false};
}
export function sceneGates(spec,{hook,script,rows=records}={}){
  const notes=[],seen=new Map();
  const tagged=(code,scene,detail,severity='review')=>notes.push({code,scene,detail,severity});
  if(hook&&(!canon(script?.[0]).startsWith(canon(hook))||
     canon(spec.title)!==canon(hook)))tagged('HOOK_MISMATCH',spec.scenes[0]?.id,'Title, spoken question and selected hook should name the same scenario.','fail');
  for(const s of spec.scenes){
    const payload=s.entities.map(e=>[e.asset,e.position,e.radius,e.variant,e.motion]);
    const signature=JSON.stringify([sceneSignature(s),s.camera,payload,s.visualIntent,s.environment].filter(Boolean));
    if(seen.has(signature)&&canon(seen.get(signature).objective)===canon(s.objective)){
      tagged('DUPLICATE_SCENE',s.id,'Matches scene '+seen.get(signature).id,'fail');
    }
    seen.set(signature,s);
    for(const e of s.entities){
      if(!e.asset&&!e.request)continue;
      const req=e.request??{id:e.asset};
      if(resolve(req,rows).kind==='gap')tagged('ASSET_SEMANTIC_GAP',s.id,JSON.stringify(req),'fail');
      if(e.requiredTags?.length){
        const row=rows.find(x=>x.id===e.asset);
        if(!row||e.requiredTags.some(tag=>!row.tags.includes(tag)))tagged('ASSET_SEMANTIC_MISMATCH',s.id,e.id,'fail');
      }
    }
    if(s.scientificEvidence?.length){
      const ids=new Set(s.entities.map(e=>e.id));
      for(const proof of s.scientificEvidence)if(!ids.has(proof))tagged('SCIENCE_EVIDENCE_MISSING',s.id,proof,'fail');
    }
    const camera=lookupCamera(s.camera?.recipe);
    if(camera?.group==='semantic'||s.camera?.newDetailRequired){
      const target=s.entities.find(e=>e.id===s.camera.target?.split('.')[0]);
      const lod=rows.find(r=>r.id===target?.asset)?.lod??[];
      const reveal=s.entities.some(e=>e.id!==target?.id&&Boolean(e.asset||e.shape==='orbit')&&
        e.motion?.some(m=>m.type==='keys'&&m.property==='opacity'&&m.keys?.[0].value<=.1&&m.keys.some(k=>k.value>=.45)));
      const showsDetail=Boolean(reveal||s.semanticLayers?.length||s.camera.stops?.length||lod.some(l=>variantNames.some(v=>String(l).toLowerCase().includes(v)))&&
          ['projected-hero','globe','relief','assembly','volume','mesh'].includes(rows.find(r=>r.id===target?.asset)?.model));
      if(!showsDetail)tagged('SEMANTIC_ZOOM_WITHOUT_DETAIL',s.id,'Add a named layer, anchor or a genuinely detailed target.');
    }
  }
  return notes;
}

