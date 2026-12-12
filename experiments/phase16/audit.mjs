import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {buildCinematicCaptionChunks} from '../../src/audio/subtitles/stabilize.ts';
import {summarize} from './story.mjs';

const studio=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../..');
const prior=path.join(studio,'out/phase15-review'),out=path.join(studio,'out/phase16-review');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const sha=b=>createHash('sha256').update(b).digest('hex');
const items=[['galaxies','01-galaxies'],['mars','02-mars'],['supernova','03-supernova']];
await fs.mkdir(out,{recursive:true});
const manifest=(await read(path.join(prior,'delivery-manifest.json'))).contents;
const results=[],history=[];
for(const [id,folder] of items){
  const load=name=>read(path.join(prior,folder,name));
  const media=path.join(prior,folder,id+'.mp4'),hash=sha(await fs.readFile(media));
  assert.equal(manifest[folder+'/'+id+'.mp4'].sha256,hash);
  execFileSync('ffmpeg',['-v','error','-nostdin','-xerror','-i',media,'-f','null','-'],{timeout:60000});
  const raw=execFileSync('ffprobe',['-v','error','-show_streams','-of','json',media],{timeout:15000,encoding:'utf8'});
  const video=JSON.parse(raw).streams.find(x=>x.codec_type==='video');
  const spec=await load('resolved-spec.json'), timeline=await load('timeline.json');
  const cues=await load('sfx-event-timeline.json'), hook=await load('hook-plan.json'),claims=await load('claim-ledger.json');
  const script=await fs.readFile(path.join(prior,folder,'script.md'),'utf8');
  const srt=await fs.readFile(path.join(prior,folder,'subtitles.srt'),'utf8');
  const srtPages=srt.trim().split(/\r?\n\s*\r?\n/).map(b=>b.split(/\r?\n/).slice(2).join(' '));
  const burned=timeline.shots.flatMap(s=>buildCinematicCaptionChunks(s.captions,34));
  const receipt={id,title:spec.title,sha256:hash,frames:Number(video.nb_frames),
    layout:spec.scenes.map(s=>s.layout),camera:spec.scenes.map(s=>s.camera.recipe??s.camera.mode),
    scenes:spec.scenes.length,host:spec.scenes.flatMap((s,i)=>s.host?[{index:i+1,...s.host}]:[]),
    music:cues.musicArc.map(x=>[x.section,x.assetId]),sfx:cues.sfxTimeline.map(x=>({role:x.semanticTrigger,asset:x.assetId})),
    alignment:(await load('audio-qa-v2-report.json')).alignmentConfidenceStatus,
    caption:{srtPages:srtPages.length,burnedPageModel:burned.length,srtFirst:srtPages[0],burnedFirst:burned[0].text,
      matchingWholePages:burned.filter(c=>srtPages.includes(c.text)).length}};
  results.push(receipt);
  history.push(summarize(spec,{id:id+'-a',status:'rendered',lineage:id,script,hook:hook.spokenText,
    claims:claims.claims.map(c=>c.statement),structure:'legacy-six-beat',demonstration:spec.scenes[2].objective,
    ending:spec.scenes.at(-1).host?.motion,takeaway:hook.expectedPayoff,sfx:cues.sfxTimeline.map(s=>s.semanticTrigger),
    music:cues.musicArc[0].assetId,renderHash:hash}));
}
const tested=results.map(r=>new Set(r.sfx.map(e=>e.asset)));
const common=[...tested[0]].filter(id=>tested.every(set=>set.has(id)));
const lines=['# Kiểm tra độc lập ba preview Phase 15','',
  'Đã giải mã toàn bộ ba MP4 H.264/AAC, đối chiếu SHA-256 với manifest và kiểm tra phân cảnh, timeline, cue âm thanh cùng ảnh trích từ video.','',
  '| Tập | Cảnh | Vị trí TomHưng | Camera | Cue SRT / trang dựng |','|---|---:|---|---|---:|',
  ...results.map(r=>'| '+r.title+' | '+r.scenes+' | '+r.host.map(h=>h.index).join(', ')+' | '+r.camera.join(', ')+' | '+r.caption.srtPages+' / '+r.caption.burnedPageModel+' |'),
  '','## Lỗi xác nhận','',
  '- SRT và burn-in dùng hai bộ chia trang. Cùng lời đã được căn thời gian nhưng một số câu đổi trang ở những điểm khác nhau. Ví dụ mở đầu Thiên hà trong SRT là “'+results[0].caption.srtFirst+'”, còn trang đầu của thuật toán burn-in là “'+results[0].caption.burnedFirst+'”.',
  '- Thiên hà khoảng 5,13–12,10 giây dùng bốn điểm sáng. Hình cho thấy các cụm đi qua nhau, còn lời về khoảng cách lớn giữa các sao cần một mặt phẳng hoặc các đường đi để quan hệ này dễ nhận ra.',
  '- Sao Hỏa khoảng 25,67–30,67 giây nối quả cầu và một hạt bằng một đường sáng. Bố cục gợi so sánh màu nhưng chưa chỉ ra phép đối chiếu phổ phản xạ. Nên bổ sung bằng chứng nhìn thấy.',
  '- Siêu tân tinh khoảng 14,73–21,67 giây có hai mốc khoảng cách và nhiều vòng đồng tâm. Hình chưa thể hiện cùng năng lượng dàn trên diện tích lớn hơn hoặc mức tín hiệu giảm tại mốc xa.',
  '','## Điểm cần cải thiện','',
  '- Cả ba tập dùng sáu cảnh, mascot ở cảnh 1, 3 và 6, chín lần xuất hiện cùng scale 0,59 và y 669. Hành động giữa tập và hướng nhìn có thay đổi. Kết dùng chung brand-signature. Đây là mẫu dàn dựng lặp lại có thể đa dạng hóa.',
  '- Cả ba dùng Nebula Reverie. Chuỗi mục nhạc và SFX đầy đủ nằm trong JSON bằng chứng. '+common.length+' ID SFX có mặt trong cả ba. Trùng Signature Sound phù hợp nhận diện, còn hiệu ứng khoa học cần gắn với hành động cụ thể. Các lần bắt đầu tuyệt đối theo giọng nên khác nhau.',
  '- Các tập dùng '+new Set(results.flatMap(r=>r.camera)).size+' chế độ camera. Spec ba tập gọi số recipe chuyên biệt Phase 15 bằng '+results.reduce((n,r)=>n+r.camera.filter(x=>!['hold','path','dolly','macro','orbit','tracking','focus-transfer'].includes(x)).length,0)+'.',
  '','## Giữ nhận diện','',
  'Giữ silhouette, chữ T, vương miện vàng, typography, màu, âm hiệu và giọng đã được khóa khi quyền sử dụng được xác minh. Sử dụng góc nhìn, cấu trúc, hành động và cách kết thúc theo từng nội dung.',
  '', 'Trạng thái alignment cũ vẫn là AUDIO_QA_INCOMPLETE. Phần đánh giá diễn xuất và độ rõ của mix chờ nghe trực tiếp.',''];
await fs.writeFile(path.join(out,'PHASE15_INDEPENDENT_AUDIT.md'),lines.join('\n'));
await fs.writeFile(path.join(out,'phase15-audit-evidence.json'),JSON.stringify({results,commonSfx:common},null,2));
await fs.writeFile(path.join(out,'channel-baseline.json'),JSON.stringify(history,null,2));
console.log(results.map(r=>[r.id,r.frames,r.caption]));

