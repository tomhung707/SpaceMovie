import assert from 'node:assert/strict';
import test from 'node:test';
import { assetIndex, drawAsset, hasAsset, missingAssets, wave2 } from './assets.mjs';
import { compose, validate } from './composer.mjs';
import { addDemo, specimen } from './specimens.mjs';
import { keyframe } from './motion.mjs';

test('gallery has distinct finite artwork and registered composable IDs',()=>{
  assert.ok(wave2.length>=30);
  const set=new Set();
  for(const entry of Object.values(assetIndex)){
    const markup=specimen(entry.id,35);
    assert.ok(!/\b(?:NaN|Infinity|undefined)\b/.test(markup),entry.id);
    assert.equal(entry.license,'ORIGINAL-INTERNAL');
    if(hasAsset(entry.id)){
      assert.ok(drawAsset(entry.id,52,{key:'detail'}).length>12);
      const art=drawAsset(entry.id,78,{key:'unique',time:1,phase:.4});
      if(entry.variant==='native')assert.ok(!set.has(art),entry.id);
      set.add(art);
    }
  }
});

test('camera and motion demo compositions validate and evaluate out of order',()=>{
  for(const type of ['camera','motion']){
    const {spec,timeline}=addDemo(type);
    validate(spec,timeline);
    for(const [i,scene] of spec.scenes.entries()){
      const start=timeline.shots[i].globalStartFrame;
      const frame=f=>compose(spec,scene,f,40,f+start);
      const first=frame(0),last=frame(39);
      assert.deepEqual(first,frame(0));
      assert.ok(!/\b(?:NaN|Infinity|undefined)\b/.test(last.art),scene.camera.mode);
      if(!['hold','tracking'].includes(scene.camera.mode))assert.notDeepEqual(first.camera,last.camera,scene.camera.mode);
    }
  }
});

test('asset gaps and broken timing or hierarchy are reported before rendering',()=>{
  const {spec,timeline}=addDemo('motion');
  spec.scenes[0].entities[0].asset='unregistered';
  assert.deepEqual(missingAssets(spec).map(x=>x.asset),['unregistered']);
  assert.throws(()=>validate(spec,timeline),/Asset gap/);
  spec.scenes[0].entities[0].asset='earth';
  spec.scenes[0].entities[0].parent='later';
  assert.throws(()=>validate(spec,timeline),/Parent must precede/);
  delete spec.scenes[0].entities[0].parent;
  timeline.shots[2].globalStartFrame++;
  assert.throws(()=>validate(spec,timeline),/Voice range mismatch/);
});

test('keyframes interpolate scalar and vector motion with deterministic clamping',()=>{
  const midpoint=keyframe([{t:.3,value:[1,4,1]},{t:.7,value:[3,8,5]}],.5,[]);
  assert.deepEqual(midpoint.map(Math.round),[2,6,3]);
  assert.ok(midpoint.every((x,i)=>Math.abs(x-[2,6,3][i])<1e-9));
  assert.equal(keyframe([{t:.3,value:5},{t:.7,value:15}],.9,0),15);
});
