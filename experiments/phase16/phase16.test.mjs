import test from 'node:test';
import assert from 'node:assert/strict';
import {library,choose,similarity,related,summarize} from './story.mjs';
import {compilePages,makePages} from './captions.mjs';
import {checkHost,stageIntent,positionHost} from './direction.mjs';
import {sceneGates,commercialReadiness} from './gates.mjs';

const base={audience:'Phổ thông',misconception:'Sao đứng yên',topic:'Mặt Trăng tự quay?',question:'Mặt Trăng tự quay?',
  takeaway:'Đồng bộ',sources:[{url:'https://science.nasa.gov/moon/tidal-locking/',claim:'Đồng bộ'}],
  alternatives:[0,1,2].map((n)=>({id:'r'+n,structure:'visual-comparison',angle:'So sánh',demonstration:'mốc vàng trong quỹ đạo',
   discovery:'So hướng',emotion:'Tò mò',ending:'Giải thích',rationale:'Đổi hướng nhìn',scores:{curiosity:4,clarity:4,accuracy:n===1?2:5,visual:4,difference:3,reuse:3}}))};
const scenes=Array.from({length:5},(_,i)=>({id:'s'+i,objective:'Meaning '+i,layout:'hero',camera:{mode:'hold'},
  host:{motion:'point-left'},entities:[{id:'target',asset:'moon'}]}));
const example={title:'Mặt Trăng tự quay?',scenes};
const metadata={script:'một hai ba bốn năm sáu bảy tám chín mười',takeaway:'Đồng bộ',music:'nebula',sfx:['signature','impact']};

test('story library has twelve complete recipes and quality rejects obvious inaccuracies',()=>{
  assert.equal(Object.keys(library).length,12);
  assert.ok(Object.values(library).every(r=>Object.values(r).every(Boolean)));
  assert.equal(choose(base).selected,'r0');
  assert.throws(()=>choose({...base,alternatives:base.alternatives.slice(0,2)}));
});
test('copy and minimally changed template are flagged; common brand alone stays clear',()=>{
  const a=summarize(example,{id:'a',...metadata});
  const b=summarize({...example,title:'Một ngày ở Trái Đất'},{id:'b',...metadata,script:metadata.script+' mười một'});
  const result=similarity(a,b);
  assert.ok(result.flags.includes('SCRIPT_COPY_REVIEW'));
  assert.ok(result.flags.includes('TEMPLATE_REPEATED_REVIEW'));
  const varied={...b,script:'Hạt bụi này chứa ôxít sắt',scenes:['cut'],cameras:['macro'],compositions:['split'],
    hostActions:['point-left'],sfxRoles:['signature','impact'],takeaway:'Ôxít'};
  assert.deepEqual(similarity(a,varied).flags,[]);
  assert.equal(related([a,b],a.topic,[],1)[0].id,'a');
});
test('same show A/B is a known lineage and commercial state is independent of visual identity',()=>{
  const a=summarize(example,{id:'a',lineage:'a',...metadata});
  const b={...a,id:'b',layout:'split'};
  assert.ok(!similarity(a,b).flags.includes('SCRIPT_COPY_REVIEW'));
  const proof={commercial:'VERIFIED_COMMERCIAL',sha256:'a'.repeat(64),evidence:[{url:'https://example.test/license'}]};
  assert.equal(commercialReadiness({voice:proof,music:proof}).gate,'LICENSE_EVIDENCE_RECORDED');
  assert.deepEqual(commercialReadiness({voice:null,music:{...proof,commercial:'UNVERIFIED'}}).commercialEvidenceFlags,
    ['VOICE_RIGHTS_UNVERIFIED','MUSIC_RIGHTS_UNVERIFIED']);
  assert.equal(commercialReadiness({voice:proof,music:proof}).autoPublishAllowed,false);
});
test('lifts long Vietnamese names as readable units without inventing word timestamps',()=>{
  const terms=['Thấy','Hệ','Mặt','Trời','từ','Sao','Hỏa','và','Trái','Đất','ở','đâu?'];
  const tokens=terms.map((text,i)=>({text,startMs:i*200,endMs:(i+1)*200}));
  const pages=makePages(tokens,{frames:90,fps:30,cap:16});
  assert.equal(pages.map(p=>p.text).join(' '),terms.join(' '));
  for(const name of ['Sao Hỏa','Trái Đất','Hệ Mặt Trời'])assert.ok(pages.some(p=>p.lines.some(l=>l.includes(name))));
  for(const p of pages)assert.equal(p.observedStartMs,(p.startFrame/30)*1000);
  assert.throws(()=>makePages([...tokens,{text:'Sai',startMs:300,endMs:590}],{frames:90}));
  const t={fps:30,shots:[{id:'s0',globalStartFrame:0,globalEndFrame:90,captions:tokens}]};
  const c=compilePages(t,{scenes:[{id:'s0',captionAnchor:'upper'}]});
  assert.equal(c.metrics.status,'PASS');assert.ok(c.srt.includes('Hệ Mặt Trời'));
});
test('scene, asset, zoom, hook fault injections use explicit visual evidence',()=>{
  const duplicate={...scenes[0],id:'dupe'};
  const bad={id:'zoom',objective:'Zoom only',layout:'hero',camera:{mode:'path',recipe:'macro-dive',target:'mark'},
    entities:[{id:'mark',asset:'observer-marker',requiredTags:['coated-dust']}]};
  const result=sceneGates({...example,scenes:[scenes[0],duplicate,bad]},{hook:example.title,script:['Chủ đề khác']});
  for(const code of ['DUPLICATE_SCENE','ASSET_SEMANTIC_MISMATCH','SEMANTIC_ZOOM_WITHOUT_DETAIL','HOOK_MISMATCH'])
    assert.ok(result.some(x=>x.code===code),code);
  assert.equal(sceneGates(example,{hook:example.title,script:[example.title]}).length,0);
});
test('semantic staging and actor path remain deterministic and within bounds',()=>{
  const s=stageIntent({...scenes[0],layout:undefined,visualIntent:'surface-perspective',camera:{mode:'auto',target:'target'}});
  assert.equal(s.camera.recipe,'horizon-reveal');assert.equal(s.environment,'surface');
  s.host.screenPath=[{t:0,x:96,y:600,scale:.5},{t:1,x:160,y:590,scale:.65}];
  checkHost(s);
  assert.equal(positionHost({x:100,y:600,scale:.5},s,20,41).x,128);
  assert.throws(()=>checkHost({...s,host:{...s.host,screenPath:[{t:1,x:800,y:600}]}}));
});

