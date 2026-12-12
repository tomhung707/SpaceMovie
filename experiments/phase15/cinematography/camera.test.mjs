import test from 'node:test';
import assert from 'node:assert/strict';
import {advancedCamera,cameraRecords,semanticLayers} from './camera.mjs';
import {compositionRecords,stageComposition,mixTransition,transitionRecords} from './staging.mjs';
import {reels} from './reels.mjs';
import {len,sub,project,dot,mul,add} from '../../phase14b/world-camera.mjs';
import {validate} from '../../phase14c/composer.mjs';
import {asset} from '../../phase14d/premium.mjs';
const nearly=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,JSON.stringify([a,b]));
const anchor=k=>({hero:[0,0,0],dist:[1,.1,-2],fine:[.3,.18,.9]}[k]);
test('all camera recipes use bounded deterministic look-at projection over every frame, at two scales',()=>{
  const paths=new Set();
  for(const row of cameraRecords)for(const r of [.68,1.42]){
    const rig={mode:'path',recipe:row.id,target:'hero',stops:['dist','fine'],subjectRadius:r};
    const sig=[];let prev;
    for(let f=0;f<row.durationFrames;f++){
      const c=advancedCamera(rig,f/(row.durationFrames-1),anchor);
      assert.ok([...c.pos,...c.target,...c.right,...c.up,c.focal,c.near].every(Number.isFinite),row.id);
      nearly(len(c.ahead),1);nearly(dot(c.ahead,c.right),0);nearly(dot(c.ahead,c.up),0);
      const p=project(c.target,c);nearly(p[0],270);nearly(p[1],418);
      assert.ok(c.near>0&&len(sub(c.target,c.pos))>c.near&&c.fov<95);
      if(prev){
        assert.ok(len(sub(prev.pos,c.pos))<.83*r,row.id);
        assert.ok(Math.abs(Math.log(c.focal/prev.focal))<.20,row.id);
      }
      if(f%7===0)sig.push(...c.pos.map(n=>n.toFixed(3)),c.focal.toFixed(3));
      prev=c;
    }
    const key=sig.join(',');assert.ok(!paths.has(key),row.id);paths.add(key);
  }
  assert.equal(advancedCamera({mode:'hold'},0,anchor),null);
});
test('lens preserves depth ratios at a stationary eye; compensated dolly preserves subject-plane scale only',()=>{
  const rig={target:'hero',recipe:'dolly-zoom'};
  const size=(c,z)=>c.focal/len(sub(c.pos,add(c.target,mul(c.ahead,z))));
  const poses=[0,.22,.51,.87,1].map(p=>advancedCamera(rig,p,anchor));
  for(const c of poses)nearly(size(c,0),size(poses[0],0));
  assert.ok(Math.abs(size(poses[0],-3)-size(poses.at(-1),-3))>6);
  rig.recipe='crash-zoom';const a=advancedCamera(rig,0,anchor),b=advancedCamera(rig,1,anchor);
  assert.deepEqual(a.pos,b.pos);assert.ok(b.focal>2*a.focal);
});
test('camera, surface mesh, geological detail and registered extra layers respond to semantic travel',()=>{
  for(const id of ['moon','comet','asteroid']){
    const ctx={scene:{id:'specimen'},frame:41,anchor},rig={recipe:'macro-dive',target:'hero'};
    const e={id:'sample',asset:id,position:[0,0,0],radius:1,scale:1,rotation:0};
    const wide=asset(e,{...ctx,camera:advancedCamera(rig,0,anchor)}),close=asset(e,{...ctx,camera:advancedCamera(rig,1,anchor)});
    assert.ok(close.length>wide.length*1.12,id);
    assert.ok(!/NaN|undefined|Infinity/.test(close));
  }
  assert.throws(()=>semanticLayers({entities:[]},[{id:'unknown',at:.4}]));
  const shots=reels()['zoom-semantic'].spec.scenes;
  assert.ok(shots.filter(s=>s.entities.some(e=>e.motion?.some(m=>m.property==='opacity'))).length>=5);
});
test('all six reels match the standard scene timeline and pose continuity throughout each shot',()=>{
  for(const {spec,timeline} of Object.values(reels())){
    validate(spec,timeline);
    for(const scene of spec.scenes){
      const current=id=>{const [entity,key]=id.split('.');const e=scene.entities.find(e=>e.id===entity);return key?add(e.position,mul(e.anchors[key],e.radius??1)):e.position;};
      let prev;
      for(let f=0;f<scene.duration;f++){
        const p=f/(scene.duration-1),eye=advancedCamera(scene.camera,p,current);
        const center=eye.target;
        assert.ok(project(center,eye));
        assert.ok(len(sub(eye.pos,center))>eye.near+.5);
        if(prev)assert.ok(len(sub(prev.pos,eye.pos))<1.3,scene.id);
        prev=eye;
      }
    }
  }
});
test('staging preserves parented assets, rejects missing subjects, and gives distinct world formations',()=>{
  const layouts=new Set();
  for(const rec of compositionRecords){
    const entities=['primary','secondary','tertiary'].map(id=>({id}));
    const s=stageComposition({entities,staging:{recipe:rec.id,members:entities.map(e=>e.id)}});
    const used=JSON.stringify(s.entities.map(e=>e.position));assert.ok(!layouts.has(used));layouts.add(used);
  }
  assert.throws(()=>stageComposition({entities:[],staging:{recipe:'depth-ladder',members:['missing']}}));
});
test('transition masks are deterministic, reach both clean endpoints, and expose distinct SVG geometry',()=>{
  const shapes=new Set();
  for(const {id} of transitionRecords){
    const opt={id:'shot',oldArt:'<g/>',newArt:'<path/>',anchor:[321,455]};
    assert.equal(mixTransition(id,0,opt),opt.oldArt);assert.equal(mixTransition(id,1,opt),opt.newArt);
    const shape=mixTransition(id,.54,opt);assert.match(shape,/<mask /);assert.doesNotMatch(shape,/NaN|undefined/);
    assert.ok(!shapes.has(shape));shapes.add(shape);
  }
});
