/** Compile a researched editorial board to the common Studio scene and spoken-voice contracts. */
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {choose,related} from './story.mjs';
import {validateNativeEditorial} from './editorial-qa.mjs';

const [ticket,editorial,channel,backend]=process.argv.slice(2);
const load=async p=>JSON.parse((await fs.readFile(p,'utf8')).replace(/^\uFEFF/,''));
const input=await load(ticket);
const request=await load(editorial);
const rows=await load(channel).then(x=>x.entries,e=>{if(e.code==='ENOENT')return [];throw e;});
const {topic,id}=input;
const folder=path.dirname(ticket);
const sources=request.sources.map(s=>{
  assert.equal(s.httpStatus,200,`Source ${s.id} needs verification by the skill`);
  return {id:s.id,publisher:s.publisher,title:s.title,url:s.url,httpStatus:s.httpStatus,factsSupported:s.facts};
});
const card={topic,question:topic,audience:request.audience,misconception:request.misconception,takeaway:request.takeaway,
  sources:sources.map(s=>({url:s.url,claim:s.factsSupported.join(' ')})),alternatives:request.routes};
const selected=choose(card,related(rows,topic));
assert.ok(request.beats.length>=4&&request.beats.length<=9&&request.beats[0].speech.startsWith(topic));
if(backend==='lemo-native')validateNativeEditorial(request);
const composition={hero:'revealPayoff',split:'parallelComparison',pov:'perspectiveHandOff',macro:'mechanismDetail',
  cutaway:'mechanismDetail',wide:'causePath',reveal:'causePath',anchored:'anchoredOrbit',asymmetric:'perspectiveHandOff',
  negative:'revealPayoff',foreground:'perspectiveHandOff'};
const layouts=['hero','wide','macro','reveal','asymmetric','pov'];
const scenes=request.beats.map((b,i)=>{
  const id='s'+String(i+1).padStart(2,'0')+'_'+b.id;
  // The Native film owns staging. The legacy audio carrier only needs shot IDs.
  if(backend==='lemo-native')return {id,composition:'causePath',objective:b.objective,
    captionAnchor:b.captionAnchor??'bottom',sfx:[],...(b.displayPhrases?{displayPhrases:b.displayPhrases}:{}),...(b.nativeActing?{
      host:{motion:i===0?'surprise':i===request.beats.length-1?'brand-signature':'explain',side:'left'}
    }:{})};
  const layout=b.layout??layouts[i%layouts.length];
  const focus=b.objects[b.focus??0][0];
  const entities=b.objects.map(([id,asset,position,radius,settings={}])=>({id,asset,position,radius,...settings}));
  return {id,layout,composition:composition[layout],environment:b.environment??'space',objective:b.objective,
    camera:{mode:b.camera?'path':'dolly',...(b.camera?{recipe:b.camera}:{}),target:focus,
      offset:[.22,.6,7.2],center:b.center??[272,444],subjectRadius:b.radius??1.08,rangeFactor:b.range??1.1,
      from:1.05,to:.85,...b.optics},entities,
    annotations:(b.labels??[]).map(([value,x=270,y=174,start=.2])=>({type:'mask',value,position:[x,y],start,size:27})),
    ...(b.host?{host:{motion:'explain',action:b.host,side:b.side??'left',x:b.side==='right'?422:118,y:b.hostY??631,scale:b.hostScale??.54,
      start:b.hostStart??.10,end:b.hostEnd??.92,target:focus}}:{}),
    links:(b.links??[]).map(([from,to,color,start=0])=>({from,to,color,kind:'arrow',pulse:true,start})),
    ...(b.panels?{panels:b.panels}:{}),captionAnchor:b.captionAnchor??'bottom',
    sfx:[{role:i===0?'hook':i===request.beats.length-1?'payoff':b.accent??'reveal',at:b.at??.38}]};
});
const hook={preset:request.hookPreset??'scientific-mystery',curiosityGap:topic+' '+request.misconception,displayLines:request.hook,
  accentLine:1,thumbnailHeadline:request.hook.slice(1).join(' '),subjectTerms:request.terms,alternateTitles:request.altTitles,
  visualTransformation:request.beats[0].objective,candidates:[{id:'c1',type:'direct-question',displayLines:request.hook,
   scores:{clarity:5,curiosity:5,science:5,visual:5,payoff:5}},...request.altTitles.map((title,i)=>({id:'c'+(i+2),type:'scientific-mystery',
   displayLines:[title.slice(0,28).trim(),title.slice(28).trim()||'TÌM HIỂU'],scores:{clarity:4,curiosity:4,science:5,visual:4,payoff:5}}))]};
const research={verifiedAt:request.verifiedAt,legacyHero:request.legacyHero,sources,hook,
  script:request.beats.map(b=>({text:b.speech,claim:b.claim,question:b.question,sourceIds:b.sources,
    qualification:b.limits??'Minh họa định tính với mốc gần đúng; biểu diễn không gian để giải thích cơ chế.',evidenceType:b.kind??'fact'}))};
const spec={version:'14c.1',title:topic,creativeRoute:selected.selected,scenes,...(backend==='lemo-native'?{visualBackend:backend}:{})};
const accents={reveal:'tomhung-science-reveal',transformation:'tomhung-compass-click',transition:'cinematic-threshold-whoosh',payoff:'cosmic-impact-soft'};
const events=scenes.slice(1).flatMap(s=>s.sfx.map(c=>({shot:s.id,asset:accents[c.role],at:c.at,gain:.22,pan:0,motivation:s.objective})));
for(const [key,value] of Object.entries({card,spec,research,sound:{mood:request.mood,route:id,events,
  maskingWindows:request.maskingWindows??[]}})){
  await fs.writeFile(path.join(folder,id+'-'+key+'.json'),JSON.stringify(value,null,2)+'\n');
}
console.log(id,selected.selected,scenes.length,'scenes');

