import assert from 'node:assert/strict';
import test from 'node:test';
import {tunnelMotion} from './tunnel-motion.mjs';
import {compileDisplay,normalizeDisplay} from './display-captions.mjs';

test('Phase 16B fault: no resistance label must disappear on the first spoken drag frame',()=>{
  const start=966,drag=1062;
  assert.equal(tunnelMotion(drag-1,start,drag).label,'KHÔNG CÓ LỰC CẢN');
  for(let frame=1062;frame<=1142;frame++){
    assert.equal(tunnelMotion(frame,start,drag).state,'damped');
    assert.equal(tunnelMotion(frame,start,drag).label,'CÓ LỰC CẢN');
  }
  const distance=frame=>Math.abs(tunnelMotion(frame,start,drag).displacement);
  assert.equal(distance(start),distance(start+38));
  assert.ok(distance(drag)>distance(drag+38));
  assert.ok(distance(drag+38)>distance(drag+76));
});

test('drag switch preserves both position and tangent without re-seeding the motion',()=>{
  const start=965,drag=1062,step=1e-4;
  const x=t=>tunnelMotion(t,start,drag).displacement;
  assert.ok(Math.abs(x(drag)-x(drag-step))<1e-4);
  assert.ok(Math.abs((x(drag+step)-x(drag))/step-(x(drag)-x(drag-step))/step)<1e-4);
  assert.ok(Math.abs(187*(x(drag)-x(drag-1)))<40);
});

test('display quantities preserve scientific conditions and spoken timing and keep full accessibility',()=>{
  assert.equal(normalizeDisplay('Không quá chín mươi ba lần, khoảng một phẩy ba giây và bốn trăm sáu mươi bảy độ C.'),
    'Không quá 93 lần, khoảng 1,3 giây và 467°C.');
  const timeline={fps:30,shots:[{id:'s01',globalStartFrame:0,globalEndFrame:72,captions:[
    {text:'Chỉ khoảng một phẩy ba giây.',startMs:100,endMs:1000}]}]};
  const spec={scenes:[{id:'s01'}]};
  const r=compileDisplay(timeline,spec);
  assert.match(r.accessibilitySrt,/Chỉ khoảng một phẩy ba giây\./);
  assert.match(r.displaySrt,/Chỉ khoảng 1,3 giây\./);
  assert.equal(r.prepared.shots[0].captionPages[0].startFrame,3);
  assert.equal(r.prepared.shots[0].captionPages[0].endFrame,30);
  assert.equal(r.report.thresholdCps,23);
  assert.equal(r.report.baseline.fastReading.length,1);
  assert.equal(r.report.fastReading.length,0);
});

test('stale display caption editorial targeting is rejected',()=>{
  const timeline={fps:30,shots:[{id:'s01',globalStartFrame:0,globalEndFrame:36,captions:[{text:'Có lực cản.',startMs:0,endMs:1000}]}]};
  const spec={scenes:[{id:'s01'}]};
  assert.throws(()=>compileDisplay(timeline,spec,{s01:{0:{before:'Không có lực cản.',after:'Không cản.'}}}),/Editorial caption stale/);
});
