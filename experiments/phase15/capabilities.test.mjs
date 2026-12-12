import test from 'node:test';
import assert from 'node:assert/strict';
import {pose} from '../phase14b/world-camera.mjs';
import {compose} from '../phase14c/composer.mjs';
import {evaluateTomHungPose} from '../../src/visual/motion-engine/tomhung-rig.ts';
import {actor,acting} from './acting.mjs';
import {install} from './entry.mjs';
import {compatible,resolve,validateDesign} from './factory.mjs';
import {newRecords,draw} from './registry.mjs';
import {addedMotion} from './motion.mjs';
import {readFileSync} from 'node:fs';

const shape={id:'test',asset:'oxide-coated-grain',radius:1.3,scale:1,position:[0,0,0],opacity:1,rotation:-29,phase:.2};
const ctx={camera:pose([.9,1.4,4.4],[0,0,0]),frame:35,scene:{id:'test'},anchor:()=>[0,0,0],p:.3};

test('assets use stable IDs and reject incompatible semantic requirements',()=>{
  assert.equal(new Set(newRecords.map(r=>r.id)).size,newRecords.length);
  assert.equal(resolve({id:'oxide-coated-grain',camera:['macro'],variant:'section'}).kind,'variant-reuse');
  assert.equal(resolve({id:'oxide-coated-grain',camera:['macro'],variant:'fake'}).kind,'gap');
  assert.equal(resolve({id:'example',acceptedIds:['moon'],camera:['dolly']}).kind,'variant-reuse');
  assert.equal(resolve({id:'unknown',components:[{id:'earth'},{id:'moon'}]}).kind,'composed-reuse');
  assert.equal(resolve({id:'abraded-oxide-grain'}).kind,'exact-reuse');
  for(const r of newRecords)assert.ok(r.limits&&r.source&&Object.keys(r.anchors).length&&r.camera.length&&r.motion.length&&compatible(r,{camera:[r.camera[0]]}),r.id);
});
test('coating and fracture shapes respond to a shared precise angle without duplicate art',()=>{
  const exterior=draw(shape,ctx);
  const section=draw({...shape,variant:'section'},ctx);
  const abraded=draw({...shape,asset:'abraded-oxide-grain'},ctx);
  assert.ok(exterior.includes('<path')&&section.includes('<path')&&abraded.includes('<path'));
  assert.equal(new Set([exterior,section,abraded]).size,3);
  assert.equal(exterior,draw(shape,ctx));
  assert.throws(()=>validateDesign({id:'../../trojan'}));
});
test('all object motions are deterministic, finite and geometrically distinct throughout playback',()=>{
  const seen=new Set();
  for(const [id,fn] of Object.entries(addedMotion)){
    const timeline=Array.from({length:61},(_,i)=>fn(i/60,{}));
    assert.equal(JSON.stringify(timeline).includes('null'),false,id);
    assert.ok(new Set(timeline.map(JSON.stringify)).size>10,id);
    const signature=JSON.stringify(timeline);
    assert.ok(!seen.has(signature),id);
    seen.add(signature);
    assert.deepEqual(fn(.5,{}),timeline[30],id);
  }
});
test('rig actions keep the emblem, crown and finite attachment across the entire demo',()=>{
  for(const action of Object.keys(acting)){
    const base=evaluateTomHungPose({frame:0,states:[{frame:0,motion:'idle-float',emotion:'neutral',facing:'three-quarter-right'}],seed:301,fps:30});
    for(let n=0;n<54;n++){
      const once=actor({action},base,n,54);
      assert.deepEqual(once,actor({action},base,n,54));
      assert.equal(once.pose.tEmblem,true);
      assert.ok(once.scale>.5&&Number.isFinite(once.dx+once.dy+once.hand.x+once.hand.y));
    }
  }
});
test('every benchmark frame keeps finite world projection at start, middle and end of camera path',()=>{
  install();
  for(const route of ['galaxies','mars','supernova','reuse-proof']){
    const s=JSON.parse(readFileSync(new URL('./episodes/'+route+'-spec.json',import.meta.url),'utf8'));
    for(const scene of s.scenes){
      // The actual browser exercises full narration-bound motion through its render receipts.
      for(const f of [0,22,55,88,110]){
        const take=compose(s,scene,f,111,f,{asset:draw,anchors:scene.camera.target?[scene.camera.target]:[]});
        assert.ok(take.art.length>100&&!/NaN|Infinity/.test(take.art),scene.id);
        assert.ok(take.camera.position.every(Number.isFinite));
      }
    }
  }
});

