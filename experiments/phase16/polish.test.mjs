import test from 'node:test';
import assert from 'node:assert/strict';
import {makePages} from './captions.mjs';

const cues=(parts)=>parts.map(([text,startMs,endMs])=>({text,startMs,endMs}));
for(const [name,rows] of Object.entries({
  mars:[['từng hình thành trong',0,1100],['nước',1100,1230],['lạnh.',1230,1470]],
  supernova:[['trải trên diện tích ngày càng',0,1190],['lớn,',1190,1590]],
  venus:[['đám mây chứa',0,910],['axít.',910,1170]],
  vacuum:[['thử bật máy để dễ',0,780],['hiểu.',780,1040]],
  ending:[['Sóng vô tuyến',0,480],['vượt qua chân không',480,1120],['theo',1120,1360],['một cơ chế',1360,2000],['khác.',2000,2350]],
  moon:[['Tối đến,',100,420],['nơi lẽ ra được trăng sáng chiếu sẽ tối hơn.',920,2780]]
})){
  test(name+' keeps a short terminal or introductory phrase inside its observable clause',()=>{
    const pages=makePages(cues(rows),{frames:130,fps:30});
    assert.ok(pages.every(p=>p.endFrame-p.startFrame>=20));
    assert.ok(pages[0].observedStartMs===rows[0][1]&&pages.at(-1).observedEndMs===rows.at(-1)[2]);
    assert.equal(pages.map(p=>p.text).join(' '),rows.map(x=>x[0]).join(' '));
  });
}

