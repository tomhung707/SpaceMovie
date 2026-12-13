import {keywords} from './phase19-type.mjs';

const comparison=/(?<!\p{L})(?:nhưng|còn|thay vì|trong khi|tuy vậy|vậy mà)(?!\p{L})/giu;
const presence=/(?<!\p{L})(?:tồn tại|ẩn dưới|chưa quay|không có|không chiếu tới|không chạm tới|ở vùng cực|ở đáy hố|trong bóng tối)(?!\p{L})/giu;
const quantity=/(?<![\p{L}\d])\d+(?:[.,]\d+)?\s*(?:°\s*c|cm(?:\/năm)?|km(?:\/h)?|m\/s|tuổi|giây|phút|giờ|ngày(?: Trái Đất)?|năm(?: Trái Đất)?|%)(?![\p{L}\p{N}])/giu;
const words=s=>s.normalize('NFC').toLocaleLowerCase('vi')
  .match(/[\p{L}\p{M}\p{N}]+/gu)??[];

function found(text,pattern,color,score) {
  return [...text.matchAll(pattern)].map(m=>({text:m[0],start:m.index,end:m.index+m[0].length,color,score}));
}

export function semanticEmphasis(page,shot,limit=2) {
  const text=page.lines.join(' ').normalize('NFC');
  const prior=shot?.captionPages?.filter(p=>p.startFrame<page.startFrame).slice(-2)??[];
  const previous=prior.map(p=>p.verbatim??p.text??p.lines.join(' ')).join(' ').toLocaleLowerCase('vi');
  const spoken=new Set(words(page.verbatim??page.text??''));
  const pivot=[...text.matchAll(comparison)].at(-1)?.index??-1;
  const quantities=found(text,quantity,'cyan',8).map(item=>({...item,color:/°/u.test(item.text)?'red':'cyan'}));
  const facts=found(text,presence,'yellow',5);
  const terms=keywords(text,12).map(item=>({...item,score:3}));
  const authored=(page.semanticHighlights??[]).flatMap(({text:phrase,color})=>{
    const i=text.toLocaleLowerCase('vi').indexOf(phrase.toLocaleLowerCase('vi'));
    return i<0||!['yellow','red','cyan','green'].includes(color)?[]:
      [{text:text.slice(i,i+phrase.length),start:i,end:i+phrase.length,color,score:16}];
  });
  // Quantities stay intact. Prefer the new fact following a contrast.
  const ranked=[...authored,...quantities,...facts,...terms].map(match=>{
    const folded=match.text.toLocaleLowerCase('vi');
    const novel=!previous.includes(folded);
    const grounded=words(match.text).some(word=>spoken.has(word));
    const result=match.score+(novel?2:-3)+(grounded?.5:0)+(pivot>=0&&match.start>pivot?1.5:0);
    return {...match,score:result};
  }).sort((a,b)=>b.score-a.score||a.start-b.start);
  const picks=[];
  for(const item of ranked) {
    if(item.score<3||picks.some(other=>other.start<item.end&&item.start<other.end)) continue;
    picks.push(item);
    if(picks.length>=limit) break;
  }
  return picks.sort((a,b)=>a.start-b.start);
}
