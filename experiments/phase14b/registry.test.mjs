import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assets, motion, compositions } from './registry.mjs';
import { galleryFrame } from './gallery.mjs';
import { cameraAt } from './ring-camera.mjs';
import { bindWorld, depthSorted, interpolateTrack, lod, pose, project, projectPolygon, surfacePose } from './world-camera.mjs';
import { compose, validateSpec } from './shots.mjs';

const noInvalid=/\b(?:NaN|Infinity|undefined)\b/;
const run=process.env.TOMHUNG_CINEMATIC_FIXTURES??path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../.cache/phase14b-run');

test('all asset families have a distinct valid rendered gallery specimen', () => {
  const specimens=new Set(), ids=new Set();
  for(const list of Object.values(assets))for(const entry of list){
    assert.ok(!ids.has(entry.id),entry.id);ids.add(entry.id);
    assert.equal(entry.license,'ORIGINAL-INTERNAL');
    assert.ok(entry.anchors.length&&entry.viewpoints.length&&entry.geometry&&entry.parameters.length&&entry.lod&&entry.validation);
    const svg=galleryFrame(entry.id,55);
    assert.ok(!noInvalid.test(svg),entry.id);
    assert.equal(svg,galleryFrame(entry.id,55));
    assert.ok(!specimens.has(svg),entry.id);specimens.add(svg);
  }
});

test('world camera clips before projection and preserves perspective with depth', () => {
  const c=pose([0,0,5],[0,0,0],450);
  const a=project([1,0,0],c), b=project([1,0,2],c);
  assert.ok(a&&b&&Math.abs(a[0]-270)<Math.abs(b[0]-270));
  assert.equal(project([0,0,6],c),null);
  assert.ok(projectPolygon([[-1,0,0],[1,0,0],[0,1,5.6]],c).flat().every(Number.isFinite));
  assert.deepEqual(bindWorld([1,2,3],{origin:[10,20,30],scale:.5}),[10.5,21,31.5]);
  assert.deepEqual(depthSorted([{id:'close',position:[0,0,3]},{id:'far',position:[0,0,0]}],c).map(x=>x.object.id),['far','close']);
  assert.deepEqual([lod(2),lod(12),lod(80)],['point','silhouette','detail']);
});

test('logarithmic camera range, spherical local poses and physical ring crossing', () => {
  const keys=[{t:0,position:[0,0,1],target:[0,0,0]},{t:1,position:[0,0,100],target:[0,0,0]}];
  assert.ok(Math.abs(interpolateTrack(keys,.5).pos[2]-10)<1e-6);
  const surface=surfacePose({latitude:55,longitude:12,height:.001});
  assert.equal(Math.round(Math.hypot(...surface.pos)*1000),1001);
  assert.ok(cameraAt(552/30).pos[1]>0&&Math.abs(cameraAt(569/30).pos[1])<1e-8&&cameraAt(592/30).pos[1]<0);
  assert.ok(cameraAt(345/30).referenceWidthM<30&&cameraAt(450/30).referenceWidthM>1e7);
});

test('registries name reusable scene and motion families', () => {
  for(const list of [...Object.values(motion),compositions]){
    assert.equal(list.length,new Set(list.map(e=>e.id)).size);
    assert.ok(list.every(e=>e.purpose.length>10));
  }
});

test('all measured specs bind to the actual compiled shots and leave breathing space for subtitles', () => {
  for(const id of ['rings','hole','universe']){
    const file=path.join(run,'data',id+'.json');
    assert.ok(fs.existsSync(file),`Prepare the benchmark inputs for ${id}`);
    const {spec,timeline}=JSON.parse(fs.readFileSync(file,'utf8'));
    validateSpec(spec,timeline);
    const frames=[0,timeline.totalFrames-1,...timeline.shots.map(s=>Math.floor((s.globalStartFrame+s.globalEndFrame)/2))];
    for(const f of frames){
      const v=compose(spec,timeline,f);
      assert.ok(v.art.length>500&&!noInvalid.test(v.art),`${id}@${f}`);
      assert.ok(v.camera.position.every(Number.isFinite)&&v.camera.metric>0,`${id}@${f}`);
      if(v.host)assert.ok(v.host.y+45<735,`${id}@${f} host enters the subtitle band`);
    }
  }
});
