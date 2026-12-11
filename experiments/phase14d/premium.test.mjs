import test from 'node:test';
import assert from 'node:assert/strict';
import { pose,project } from '../phase14b/world-camera.mjs';
import { lod,asset } from './premium.mjs';
import { layouts,presentation,transitions,validateDirection } from './director.mjs';
import { reel } from './reel-scenes.mjs';

test('optical center is independent of the camera world position and preserves Phase 14C defaults',()=>{
  const original=pose([0,.2,8],[0,0,0],480);
  const reference=project([0,0,0],original);
  assert.deepEqual(reference,[270,418]);
  assert.deepEqual(project([0,0,0],{...original,cx:302,cy:430}),[302,430]);
});

test('orbit, near plane and macro LOD reveal actual projected facets and texture',()=>{
  assert.deepEqual([2,32,85,174].map(lod),['distant','medium','close','macro']);
  const e={id:'ice',asset:'comet',position:[0,0,0],scale:1,radius:1,rotation:0};
  const ctx={scene:{id:'unit'},frame:24,anchor:()=>[0,0,0]};
  const wide=asset(e,{...ctx,camera:pose([.25,.6,10.5],[0,0,0])});
  const zoom=asset(e,{...ctx,camera:pose([.25,.6,2.5],[0,0,0])});
  const side=asset(e,{...ctx,camera:pose([2.45,.6,.25],[0,0,0])});
  assert.ok((zoom.match(/<circle/g)??[]).length>(wide.match(/<circle/g)??[]).length+20);
  assert.notEqual(zoom,side);
  assert.ok(!/NaN|Infinity/.test(side));
});

test('the reel exercises twelve layouts and distinct four transition bodies',()=>{
  const data=reel(), variants=[];
  validateDirection(data.spec,data.timeline);
  assert.equal(Object.keys(layouts).length,new Set(data.spec.scenes.map(x=>x.layout)).size);
  assert.equal(data.timeline.totalFrames,789);
  for(const [i,shot] of data.timeline.shots.entries()){
    const at=shot.globalStartFrame+4;
    const first=presentation(data,i,at);
    presentation(data,i,shot.globalEndFrame-1);
    assert.equal(first.art,presentation(data,i,at).art);
    assert.ok(!/NaN|Infinity|undefined/.test(first.art),shot.id);
    const bridge=data.spec.scenes[i].bridge?.type;
    if(bridge)variants.push(bridge);
  }
  assert.deepEqual(variants.sort(),[...transitions].sort());
  const relative=(id)=>data.timeline.shots.find(x=>x.id===id).globalStartFrame+4;
  const wipe=presentation(data,5,relative('r06_foreground'));
  const portal=presentation(data,3,relative('r04_vent'));
  assert.match(wipe.art,/<clipPath id="wipe-/);
  assert.match(portal.art,/<clipPath id="portal-/);
  assert.notEqual(wipe.art,portal.art);
});
