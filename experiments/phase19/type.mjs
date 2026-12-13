const patterns = [
  [/\b\d+(?:[.,]\d+)?\s*°\s*C\b/giu,'red'],
  [/\b\d+(?:[.,]\d+)?\s*(?:cm|km|m\/s|giây|phút|giờ|ngày|năm)(?![\p{L}\p{N}])/giu,'cyan'],
  [/(?<!\p{L})(?:hoàng hôn|rời xa|bỏ đi|bình minh|lực cản|trọng lực|hố đen|quỹ đạo|thủy triều|tự quay|băng|đêm)(?!\p{L})/giu,'yellow'],
  [/(?<!\p{L})(?:nóng|nguy hiểm|mất nhiệt)(?!\p{L})/giu,'red'],
  [/(?<!\p{L})(?:màu xanh|vùng tối|Sao Thiên Vương|Mặt Trăng)(?!\p{L})/giu,'cyan'],
];

export function keywords(text, limit = 2) {
  const matches = [];
  for (const [rule,color] of patterns) {
    for (const m of text.matchAll(rule)) {
      const end = m.index + m[0].length;
      if (!matches.some(value => value.start < end && m.index < value.end)) {
        matches.push({start:m.index,end,text:m[0],color});
      }
    }
  }
  return matches.slice(0,limit).sort((a,b)=>a.start-b.start);
}

const settle=(p)=>1-(1-p)**3;
const wave=(p)=>Math.sin(Math.PI*p)*(1-p);
export const motionLibrary = {
  'pop-in':[6,'ease-out','Entrée concise du titre',p=>({scale:.90+.10*settle(p)})],
  'soft-bounce':[10,'damped','Question ou réaction',p=>({dy:6*(1-settle(p))-4*wave(p)})],
  'scale-punch':[8,'ease-out','Chiffre confirmé',p=>({scale:1+.20*wave(p)})],
  'slide-up':[8,'ease-out','C?m ch? m?i',p=>({dy:14*(1-settle(p))})],
  'slide-down':[8,'ease-out','??a b?i c?nh xu?ng khung',p=>({dy:-14*(1-settle(p))})],
  'impact-reveal':[6,'ease-out','Impact annoncé',p=>({scale:.94+.06*settle(p),opacity:.78+.22*p})],
  'number-count-up':[14,'ease-out','Compteur explicite, fourni par la scène',p=>({number:settle(p)})],
  'keyword-emphasis':[8,'ease-out','Mot-clé dans une phrase',p=>({scale:1+.06*wave(p)})],
  'question-mark-bounce':[10,'damped','Ponctuation isolée',p=>({dy:-13*wave(p)})],
  'color-transition':[10,'ease-out','Changement de catégorie',p=>({color:settle(p)})],
  'elastic-settle':[12,'damped','Ti?u ?? ??c l?p',p=>({scale:1-.10*(1-p)*Math.cos(p*10)})],
  'tracking-reveal':[10,'ease-out','Titre court indépendant',p=>({tracking:1.5*(1-settle(p))})],
  'mask-reveal':[10,'ease-out','Révélation progressive d’un titre',p=>({reveal:settle(p)})],
  'heat-emphasis':[11,'ease-out','Zone chauffée',p=>({color:settle(p),scale:1+.10*wave(p)})],
  'ice-emphasis':[11,'ease-out','Première apparition du froid',p=>({color:settle(p),dy:-5*wave(p)})],
  'gravity-drop':[12,'accelerate then settle','M? ph?ng r?i',p=>({dy:-18*(1-p*p)+3*wave(p)})],
  'shockwave-text':[10,'damped','Un impact dans le récit',p=>({scale:1+.28*wave(p)})],
  'zoom-through-text':[12,'ease-out','Passage caméra, titre isolé',p=>({scale:1+.36*wave(p),opacity:.72+.28*p})],
};

export function motion(id, frame, parameters={}) {
  const [duration,,,sample]=motionLibrary[id];
  const position=Math.min(1,Math.max(0,frame/(parameters.duration??duration)));
  const state={scale:1,dy:0,opacity:1,tracking:0,reveal:1,color:1,number:1,...sample(position)};
  const strength=parameters.strength??1;
  return {...state,scale:1+(state.scale-1)*strength,dy:state.dy*strength};
}

export function styleText(node,face,stroke,shadow,tokens) {
  node.style.fontFamily='TH-'+face;
  node.style.fontWeight='400';
  node.style.fontSynthesis='none';
  node.style.paintOrder='stroke fill';
  node.style.stroke=tokens.outline;
  node.style.strokeWidth=String(stroke);
  node.style.strokeLinejoin='round';
  node.style.strokeLinecap='round';
  node.style.filter=shadow?'drop-shadow(0 '+shadow+'px 1px #100D2099)':'';
}

export function colorText(node,text,spans,tokens) {
  node.replaceChildren();
  let offset=0;
  for (const span of spans) {
    node.append(text.slice(offset,span.start));
    const mark=node.ownerDocument.createElementNS('http://www.w3.org/2000/svg','tspan');
    mark.setAttribute('fill',tokens[span.color]);
    mark.textContent=text.slice(span.start,span.end);
    node.append(mark);
    offset=span.end;
  }
  node.append(text.slice(offset));
}
