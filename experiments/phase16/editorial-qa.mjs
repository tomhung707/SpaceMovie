import assert from 'node:assert/strict';

const directions=[
  [/\b(?:camera|máy quay)\s+(?:lướt|bám|lia|đẩy|rút|zoom|tracking|chuyển cảnh|cắt cảnh)/giu,'camera-direction'],
  [/(?:chèn|thêm|chuyển sang)\s+(?:hiệu ứng|keyframe|khung hình|animation|nhãn|cảnh quay)/giu,'animation-direction'],
  [/\b(?:scene[_ -]id|asset[_ -]id|metadata|h264|debug overlay|render pass|keyframe)\b/giu,'internal-metadata'],
  [/vạch cỏ/giu,'unnatural-wording']
];

export function editorialFindings(beats){
  return beats.flatMap(({id,speech})=>directions.flatMap(([pattern,rule])=>
    [...speech.matchAll(pattern)].map(match=>({shot:id,rule,text:match[0]}))));
}

export function validateNativeEditorial(request){
  assert.ok(request.beats.length>=4&&request.beats.length<=9,'Choose 4–9 scenes to suit the narration');
  const findings=editorialFindings(request.beats);
  assert.equal(findings.length,0,'Remove production directions from speech. '+JSON.stringify(findings));
}
