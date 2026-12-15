/** Phase 21 semantic palette and deterministic short accent motions. */
export const palette={primary:'#FFD52A',danger:'#FF5147',science:'#37E5FF',positive:'#65F572',mystery:'#D39AFF'};
export const outline='#08090D';
const rules={
  'soft-pop':[5,.92,1.05,0],
  'impact-punch':[7,.85,1.14,0],
  'comedy-bounce':[7,.94,1.09,2],
  'danger-shake':[5,1,1,0],
  'mystery-reveal':[6,.98,1.06,0],
  'number-punch':[7,.91,1.12,0],
  'scale-stretch':[7,.92,1.10,0],
  'color-accent':[5,1,1,0],
  'contrast-pair':[6,.97,1.06,0],
  'callback-emphasis':[6,.94,1.08,1],
};

export function accentMotion(preset,frame){
  const [duration,start,peak,y]=rules[preset]??rules['soft-pop'];
  if(frame<0||frame>=duration) return {scale:1,x:0,y:0};
  const p=frame/duration;
  const k=p<.4?p/.4:(1-p)/.6;
  const scale=p<.4?start+(peak-start)*k:1+(peak-1)*k;
  return {scale,x:preset==='danger-shake'?Math.sin(Math.PI*p*6)*(1-p)*2:0,y:-y*k};
}

export function typography(node,width){
  node.style.stroke=outline;
  node.style.strokeWidth=String(width);
  node.style.strokeLinejoin='round';
  node.style.strokeLinecap='round';
  node.style.paintOrder='stroke fill';
  node.style.fontSynthesis='none';
}
