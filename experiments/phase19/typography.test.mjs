import assert from 'node:assert/strict';
import test from 'node:test';
import {keywords,motion,motionLibrary} from './type.mjs';

test('keeps highlighted numbers with their units and caps phrase highlights',()=>{
  const text='Mặt Trăng đang rời xa chúng ta 3,8 cm mỗi năm.';
  const marks=keywords(text);
  assert.equal(marks.length,2);
  assert.deepEqual(marks.map(x=>[text.slice(x.start,x.end),x.color]),[['rời xa','yellow'],['3,8 cm','cyan']]);
  assert.deepEqual(keywords('Sao Thủy nóng tới 430°C nhưng vẫn có băng.').map(x=>x.color),['red','yellow']);
  assert.deepEqual(keywords('Một ngày trên Sao Kim.'),[]);
});

test('18 frame-driven text motions are deterministic, settle and stay in documented bounds',()=>{
  assert.equal(Object.keys(motionLibrary).length,18);
  for(const [id,[duration,easing,context]] of Object.entries(motionLibrary)) {
    assert.ok(easing&&context&&Number.isInteger(duration));
    for(let f=-5;f<=duration+4;f++){
      const sample=motion(id,f);
      assert.deepEqual(sample,motion(id,f));
      assert.ok(Object.values(sample).every(Number.isFinite));
      assert.ok(sample.scale>=.85&&sample.scale<=1.36);
      assert.ok(Math.abs(sample.dy)<=18&&sample.opacity>=.72&&sample.opacity<=1);
    }
    assert.deepEqual(motion(id,duration),motion(id,duration+5));
  }
});
