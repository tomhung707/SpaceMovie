import {outline,palette,typography} from './typography-style.mjs';
await import('./v31-premium-stage.mjs');

const render=window.premiumRender;
const pass=window.premiumPass;
const style=()=>{
  for(const row of document.querySelectorAll('[data-headline] text')){
    typography(row,9.2);
    const previous=row.getAttribute('fill');
    if(previous) row.setAttribute('fill','#FFFFFF');
    const original={'#FFD755':palette.primary,'#62E2EF':palette.science,'#FF6259':palette.danger};
    for(const span of row.querySelectorAll('tspan')){
      const fill=span.getAttribute('fill');
      if(fill) span.setAttribute('fill',original[fill.toUpperCase()]??fill);
    }
  }
};
window.premiumRender=(concept)=>{
  const evidence=render(concept);
  style();
  return evidence;
};
window.premiumPass=(mode)=>{
  const evidence=pass(mode);
  style();
  return evidence;
};
