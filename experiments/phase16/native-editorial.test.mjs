import assert from 'node:assert/strict';
import test from 'node:test';
import {compileDisplay} from './display-captions.mjs';
import {compilePages} from './captions.mjs';
import {compileNativePhrases,readingSummary} from './native-subtitles.mjs';
import {editorialFindings,validateNativeEditorial} from './editorial-qa.mjs';

const shot={id:'s01_hook',globalStartFrame:0,globalEndFrame:120,captions:[
  {text:' Bên ngoài,',startMs:100,endMs:580},
  {text:' mặt đất',startMs:580,endMs:970},
  {text:' vẫn quay.',startMs:970,endMs:1530},
  {text:' Còn ly nước',startMs:1700,endMs:2370},
  {text:' vẫn đứng yên.',startMs:2370,endMs:2800}
]};
const phrases=[
  {spoken:'Bên ngoài, mặt đất vẫn quay.',text:'Mặt đất vẫn đang quay.'},
  {spoken:'Còn ly nước vẫn đứng yên.',text:'Ly nước vẫn đứng yên.'}
];

test('Native display phrases use observed bounds and keep the full accessibility SRT',()=>{
  const timeline={fps:30,shots:[shot]};
  const spec={visualBackend:'lemo-native',scenes:[{id:shot.id,displayPhrases:phrases}]};
  const result=compileDisplay(timeline,spec);
  assert.equal(result.accessibilitySrt,compilePages(timeline,spec).srt);
  assert.match(result.accessibilitySrt,/Bên ngoài/);
  assert.doesNotMatch(result.displaySrt,/Bên ngoài/);
  const pages=result.prepared.shots[0].captionPages;
  assert.deepEqual(pages.map(p=>[p.observedStartMs,p.observedEndMs,p.startFrame,p.endFrame]),
    [[100,1530,3,46],[1700,2800,51,84]]);
  assert.equal(result.report.status,'PASS');
  assert.equal(result.report.targetCount,1);
  assert.deepEqual(result.report.targetCps,[14,19]);
  assert.deepEqual(result.report.nativeFallbackShots,[]);
});

test('Native anchors reject omitted words, stale text and a split observed token',()=>{
  assert.throws(()=>compileNativePhrases(shot,phrases.slice(0,1),30),/complete narration/);
  assert.throws(()=>compileNativePhrases(shot,[{...phrases[0],spoken:'Bên ngoài, Trái Đất vẫn quay.'},phrases[1]],30),/stale wording/);
  assert.throws(()=>compileNativePhrases(shot,[{...phrases[0],spoken:'Bên ngoài, mặt'},phrases[1]],30),/split token/);
});

test('Native readability keeps >23 CPS and short dwell warnings and rejects repeated captions',()=>{
  const met=text=>readingSummary([{id:'hook',globalStartFrame:0,captionPages:[
    {text,lines:[text],startFrame:0,endFrame:30},{text:'Ở đây',lines:['Ở đây'],startFrame:30,endFrame:42}
  ]}],30);
  assert.equal(met('Hai mươi ba ký tự ở đây').maxCps,23);
  assert.equal(met('Hai mươi ba ký tự ở đây').fastReading.length,0);
  assert.equal(met('Hai mươi ba ký tự ở đây.').fastReading.length,1);
  assert.equal(met('Hai mươi ba ký tự ở đây.').shortDwell.length,1);
  assert.equal(met('Ở đây').status,'FAIL');
});

test('Editorial QA flags leaked direction and permits subject-led shot counts',()=>{
  const bad={id:'dive',speech:'Camera lướt qua mũi giày, bám vào con kiến. Vạch cỏ dưới chân.'};
  assert.deepEqual(editorialFindings([bad]).map(x=>x.rule),['camera-direction','unnatural-wording']);
  const beat={id:'dive',speech:'Con kiến cạnh mũi giày đã to bằng bạn.',objective:bad.speech};
  for(const n of [4,6,7,9])assert.doesNotThrow(()=>validateNativeEditorial({beats:Array(n).fill(beat)}));
  assert.throws(()=>validateNativeEditorial({beats:[bad,beat,beat,beat]}),/Remove production directions/);
});
