import { add, bindWorld, depthSorted, lod, project, toCamera, W } from './world-camera.mjs';

export const colors = { night:'#060B17', plate:'#0C1930', ink:'#071019', white:'#FFF4DA', gold:'#FFD35C',
  mist:'#A6C1DA', teal:'#62DCC7', blue:'#5B96F5', coral:'#FF7F6F', violet:'#B09BF1' };
export const n = (v) => Number(v.toFixed(2));
export const escape = (v) => String(v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[m]);
export const cell = (x,y,r,fill,alpha=1) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" opacity="${n(alpha)}"/>`;
export const oval = (x,y,rx,ry,fill,extra='') => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}" ${extra}/>`;
export const svgPath = (d,fill,extra='') => `<path d="${d}" fill="${fill}" ${extra}/>`;
export const stroke = (d,color,width=2,extra='') => svgPath(d,'none',`stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
export const group = (inner,x=0,y=0,s=1,a=0,extra='') => `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(a)}) scale(${n(s)})" ${extra}>${inner}</g>`;
export const text = (value,x,y,size=24,color=colors.white,align='start',extra='') => `<text x="${n(x)}" y="${n(y)}" text-anchor="${align}" fill="${color}" font-size="${n(size)}" font-weight="700" ${extra}>${escape(value)}</text>`;
const tau=Math.PI*2;
export function random(seed) {
  return () => { seed=Math.imul(seed ^ (seed>>>15), 1|seed); seed=(seed+0x9e3779b9)|0; return ((seed ^ (seed>>>14))>>>0)/4294967296; };
}
function sampled(seed,count,generator) {
  const rand=random(seed);
  return Array.from({length:count},(_,i)=>generator(rand,i));
}
export const backdropDefs = `<defs>
  <radialGradient id="deep-blue"><stop stop-color="#183657"/><stop offset="1" stop-color="#060B17"/></radialGradient>
  <radialGradient id="deep-violet"><stop stop-color="#2A2454"/><stop offset="1" stop-color="#070A19"/></radialGradient>
  <radialGradient id="deep-ember"><stop stop-color="#4B2332"/><stop offset="1" stop-color="#080A16"/></radialGradient>
  <radialGradient id="glow-gold"><stop stop-color="#FFFFCB"/><stop offset=".47" stop-color="#FFBC50"/><stop offset="1" stop-color="#CC4224"/></radialGradient>
  <radialGradient id="planet-ocean" cx="34%" cy="25%"><stop stop-color="#6DD3F0"/><stop offset=".55" stop-color="#2D7BBB"/><stop offset="1" stop-color="#142F52"/></radialGradient>
  <radialGradient id="galactic-glow"><stop stop-color="#FFDF98" stop-opacity=".65"/><stop offset=".22" stop-color="#8E87FA" stop-opacity=".28"/><stop offset="1" stop-color="#604AFF" stop-opacity="0"/></radialGradient>
  <radialGradient id="nebula-glow"><stop stop-color="#B676F9" stop-opacity=".52"/><stop offset="1" stop-color="#432D76" stop-opacity="0"/></radialGradient>
  <radialGradient id="cyan-glow"><stop stop-color="#65EBD4" stop-opacity=".58"/><stop offset="1" stop-color="#236A8D" stop-opacity="0"/></radialGradient>
  <marker id="arrow-gold" markerWidth="5" markerHeight="5" refX="4.6" refY="2.5" orient="auto"><path d="M0 0L5 2.5 0 5Z" fill="#FFD35C"/></marker>
  <marker id="arrow-cyan" markerWidth="5" markerHeight="5" refX="4.6" refY="2.5" orient="auto"><path d="M0 0L5 2.5 0 5Z" fill="#62DCC7"/></marker>
</defs>`;

const stars=sampled(880,176,(r,i)=>[r()*684,r()*912,(r()**1.9)*2.1+.32,i%3,i%17===0]);
export function skyFrame(shift=0,t=0,tone='blue') {
  let out=`<rect width="540" height="960" fill="url(#deep-${tone})"/>`;
  for(const [x,y,r,z,s] of stars){
    const dx=(x+shift*(.19+.56*z)+1300)%630-45, dy=(y+t*(.27+.13*z))%835;
    out+=cell(dx,dy,r,['#729AC0','#B8CFEB','#F7D7A0'][z],s?.82:.36+.18*z);
    if(s && r>1.3) out+=stroke(`M${n(dx-r*2.6)} ${n(dy)}h${n(r*5.2)}m${n(-r*2.6)} ${n(-r*2.6)}v${n(r*5.2)}`,'#A3CCEB',.55,'opacity=".45"');
  }
  return out;
}

const moonCraters=sampled(18,26,(r,i)=>[(r()-.5)*174,(r()-.5)*174,4+r()*12,i%2]).filter(([x,y,r])=>Math.hypot(x,y)+r<95);
const sunStrokes=sampled(132,25,(r,i)=>[i*tau/25,r()*21,r()*15]);
const facets=sampled(37,10,(r,i)=>[i*tau/10,70+r()*28]);
const dust=sampled(269,218,(r,i)=>[r(),r(),r(),i%4]);
const nebulaLobes=sampled(18,11,(r,i)=>[(r()-.5)*204,(r()-.5)*105,35+r()*75,19+r()*50,i%2]);

const discs={
  earth:(t,key)=>cell(0,0,104,'#256586',.5)+cell(0,0,98,'url(#planet-ocean)')+
    `<clipPath id="${key}-clip">${cell(0,0,97,'white')}</clipPath><g clip-path="url(#${key}-clip)">`+
    svgPath('M-54 -71Q-39 -72 -33 -57L-7 -52-9 -35 12 -24 0 -7-17 1-13 11-27 18-45 -3-74 -26-78 -53ZM-26 16L-1 20 18 42 9 56 4 79-11 94-17 68-33 44ZM34 -49L67 -62 83 -51 85 -25 55 -19 54 -5 72 14 65 39 45 57 31 50 26 22 18 3 27 -12 11 -27Z','#68D5AA')+
    stroke('M-107 -22Q-19 -57 102 -7M-103 23Q-51 8 -15 23T101 22M-92 57Q-17 37 73 58','#E3FBFF',4,'opacity=".38"')+oval(56,18,80,113,'#132843','opacity=".34"')+'</g>',
  moon:()=>cell(0,0,99,'#969EBA')+cell(-13,-13,84,'#BAC4D4')+
    svgPath('M-68 -46Q-46 -65-14 -48Q10 -35-11 -6Q-39 11-72 -16ZM29 0Q62 -18 78 10Q92 43 48 57Q23 63 24 40Z','#7887A6')+
    moonCraters.map(([x,y,r])=>cell(x+1,y+2,r,'#D5DDE7')+cell(x,y,r*.85,'#8590A7')+cell(x-1,y-1,r*.64,'#75839A')).join(''),
  sun:t=>cell(0,0,141,'url(#cyan-glow)',.17)+cell(0,0,111,'#F98737',.22)+cell(0,0,98,'url(#glow-gold)')+
    sunStrokes.map(([a,b,c])=>group(stroke(`M68 -33Q${107+b} ${-c-15} 99 19Q93 34 76 37`,'#FFECA9',1.7,'opacity=".57"')+stroke(`M78 -18Q${110+c} 0 81 17`,'#FF9B47',2.8),0,0,1,a*180/Math.PI+t*2)).join(''),
  jupiter:(t,key)=>banded(key, ['#937363','#C69376','#E9C89A','#D78E75','#F3D7A2','#B67C69'],t)+oval(38,26,29,12,'#AC4D3F')+oval(38,23,19,5,'#F4A775'),
  saturn:(t,key)=>oval(0,0,156,53,'none','stroke="#CBB185" stroke-width="20" transform="rotate(-17)"')+
    banded(key,['#A67B54','#C99D65','#E1B97E','#EEC990','#DCA777','#B48761'],t)+
    stroke('M-146 32Q-73 83 115 10','#EADEAF',13,'transform="rotate(-17)"'),
  'rocky-planet':()=>cell(0,0,100,'#894537')+svgPath('M-95 -13L-64 -59 -30 -51 7 -89 48 -62 37 -26 68 -3 94 32 68 63 19 65-31 96-58 53-93 27Z','#BF7153')+
    stroke('M-76 -29L-22 -18 16 -45 51 -36M-50 37L-15 8 28 18 53 43','#733C35',7),
  'ice-giant':(t,key)=>oval(0,0,144,49,'none','stroke="#8AB8E2" stroke-width="3" transform="rotate(34)"')+
    banded(key,['#154976','#2C6F9A','#85CACD','#A8ECE2','#58BBCB','#337DAD'],t)+stroke('M-123 47Q15 66 131 23','#9BDEE5',3,'transform="rotate(34)"'),
  asteroid:()=>{
    const pts=facets.map(([a,r])=>`${n(Math.cos(a)*r)},${n(Math.sin(a)*r)}`);
    return svgPath(`M${pts.join('L')}Z`,'#766878')+svgPath(`M${pts[0]}L${pts[2]}L16 -14L${pts[6]}L${pts[8]}Z`,'#B0968A')+
      svgPath(`M${pts[2]}L${pts[4]}L${pts[6]}L16 -14Z`,'#5A545F')+stroke('M-49 47L16 -14 62 -43','#CBAC9A',4,'opacity=".5"');
  },
  comet:t=>group(svgPath('M-29 -19Q-101 -59-247 -7Q-137 -19-30 8Z','#2A5D8B')+svgPath('M-26 -14Q-133 -6 -269 25Q-126 25 -29 32Z','#537AA9')+
    stroke('M-244 17Q-126 -13 -26 0','#A8EBF7',3)+cell(-7,0,34,'#496D8B')+cell(0,-5,23,'#ABE8DE'),0,0,1,-22+t*.12),
  'black-hole':(t,key,p)=>holeDisc(t,p?.tilt??12,p?.flatten??.23),
  'accretion-disk':(t,key,p)=>diskOnly(t,p?.tilt??-14,p?.flatten??.36),
  pulsar:t=>group(svgPath('M-16 -9L-159 -49-164 -29-23 3ZM20 7L165 42 164 25 23 -6Z','#7663CC')+
    stroke('M-165 -36L167 33','#A4BFFF',3)+cell(0,0,63,'url(#cyan-glow)')+cell(0,0,26,'#FCF9DB')+cell(2,-3,18,'#DAE6F7'),0,0,1,44+Math.sin(t*2)*29),
  'spiral-galaxy':(t,key,p)=>galaxy(t,false,p?.inclination??.6),
  'elliptical-galaxy':t=>galaxy(t,true,.72),
  'diffuse-nebula':()=>nebulaLobes.map(([x,y,w,h,c])=>oval(x,y,w,h,`url(#${c?'nebula':'cyan'}-glow)`)).join('')+
    svgPath('M-50 93Q-47 34-10 30Q-4 41 7 65Q28 20 44 34Q57 53 64 93Z','#11192B','opacity=".8"'),
};

function banded(key,palette,t){
  return `<clipPath id="${key}-band">${cell(0,0,99,'white')}</clipPath><g clip-path="url(#${key}-band)">`+
    palette.map((color,i)=>svgPath(`M-110 ${n(-111+i*33)}Q${n(-27+Math.sin(t*.7+i)*22)} ${-89+i*34} 112 ${-104+i*33}v42Q-11 ${-62+i*34} -110 ${-69+i*33}Z`,color)).join('')+
    oval(68,10,79,112,'#171931','opacity=".23"')+'</g>';
}

export function diskOnly(time,tilt,flatten){
  const arcs=Array.from({length:19},(_,i)=>{
    const r=77+i*4.25, color=['#572A30','#8C4241','#B95039','#E9783A','#F8B868','#FDE7A4'][Math.min(5,Math.floor(i/3.3))];
    return oval(0,0,r,r*flatten,'none',`stroke="${color}" stroke-width="${i%4===0?3.1:1.5}" opacity="${n(.48+(i%3)*.16)}" stroke-dasharray="${n(r*(1+i%4*.24))} 14" stroke-dashoffset="${n(time*(8+i*.6)+i*3)}"`);
  }).join('');
  return group(arcs,0,0,1,tilt);
}

export function holeDisc(t,tilt,flatten){
  return oval(0,0,158,120,'url(#galactic-glow)','opacity=".29"')+
    stroke('M-112 29C-80 -105 43 -115 104 -34C145 26 88 46 62 51','#F18647',4,'opacity=".73"')+
    stroke('M-103 24C-60 -88 31 -97 89 -40C129 6 95 32 76 42','#FFDE9E',2.8,'opacity=".95"')+
    diskOnly(t,tilt,flatten)+cell(0,0,64,'#050912')+cell(0,0,61,'#04060D')+
    stroke('M-62 6A63 63 0 0 0 54 30','#E89162',2.1,'opacity=".6"')+
    group(stroke('M-117 18C-79 63 44 64 122 12','#FFA45A',3.2)+stroke('M-112 24C-69 72 77 47 130 5','#FFE1A0',1.4,'opacity=".8"'),0,0,1,tilt);
}

export function galaxy(t,elliptical=false,inc=.57){
  return oval(0,0,152,152*inc,'url(#galactic-glow)')+dust.map(([a,b,c,i])=>{
    const r=6+(elliptical?a**1.7:a*.98)*147;
    const theta=elliptical?b*tau:(i%3)*tau/3+r*.022+(b-.5)*(.35+.7*a)+t*.05;
    const x=r*Math.cos(theta), y=r*Math.sin(theta)*inc;
    return cell(x,y,c**2*1.9+.32,['#ECAC8C','#E2CDF5','#C5CBF9','#8999FA'][i],.3+.6*c);
  }).join('')+oval(0,0,32,14*inc,'url(#galactic-glow)');
}

export function glyph(id,x,y,r,options={}) {
  if (!(r>0) || !discs[id]) return '';
  const level=options.detail ? 'detail' : lod(r);
  const shade={sun:colors.gold,earth:colors.blue,'black-hole':colors.coral,'spiral-galaxy':colors.violet}[id]??colors.mist;
  if (level==='point') return cell(x,y,Math.max(.7,r),shade,.8);
  if (level==='silhouette' && !['black-hole','saturn','comet','accretion-disk'].includes(id))
    return cell(x,y,r,shade)+cell(x-r*.23,y-r*.14,r*.66,shade,.5);
  const key=(options.key??id).replace(/[^a-z0-9-]/gi,'');
  return group(discs[id](options.t??0,key,options),x,y,r/100,options.angle??0,`data-family="${id}"`);
}

export function drawWorld(objects,camera,t,world={origin:[0,0,0],scale:1}) {
  const entities=objects.map(o=>({...o,position:bindWorld(o.position,world),radius:o.radius*world.scale}));
  return depthSorted(entities,camera).map(({object:o,depth})=>{
    const p=project(o.position,camera),r=o.radius*camera.focal/depth;
    if (!p || r>1500 || p[0]+r<-50 || p[0]-r>W+50 || p[1]+r<5 || p[1]-r>840) return '';
    return glyph(o.family,p[0],p[1],r,{...o.options,key:o.id,t});
  }).join('');
}

export function arrow(ax,ay,bx,by,color='gold',width=2.4,extra='') {
  return stroke(`M${n(ax)} ${n(ay)}L${n(bx)} ${n(by)}`,colors[color]??color,width,`marker-end="url(#arrow-${color==='teal'?'cyan':'gold'})" ${extra}`);
}

export function aim(x,y,r=13,c=colors.teal){
  return cell(x,y,3.2,c)+oval(x,y,r,r,'none',`stroke="${c}" stroke-width="1.5" stroke-dasharray="4 5"`)+
    stroke(`M${n(x-r-5)} ${n(y)}h7m${n(r*2-4)} 0h7`,c,1.4);
}

export function receiver(x,y,scale=1){
  return group(svgPath('M-32 -39Q-23 11 23 11Q28 -11 3 -49Z','#BBE5F2')+
    stroke('M-5 -16L29 -28M1 8L-21 43M5 10L29 43','#82A6CA',5)+cell(28,-28,5,colors.teal),x,y,scale,-19);
}

export function traveler(x,y,scale=1,stretch=1){
  return group(`<g transform="scale(${1/Math.sqrt(stretch)} ${stretch})">`+
    cell(0,-50,9,colors.white)+svgPath('M-9 -38Q0 -43 9 -38L17 -24 17 -9 12 -8 9 -23 8 2 11 38 5 43 0 16-5 43-11 40-8 2-9 -23-12 -8-17 -9-17 -24Z','#9BD9E9')+
    stroke('M-6 -1H6M-7 -32H7','#E9FFF8',1.7)+'</g>',x,y,scale);
}

export function clock(x,y,t,scale=1){
  const hands=[t*.29,t*.074];
  return group(cell(0,0,37,'#12243C')+oval(0,0,36,36,'none','stroke="#83BFE2" stroke-width="2"')+
    Array.from({length:12},(_,i)=>group(stroke('M0 -31v4','#A7C7DF',1.5),0,0,1,i*30)).join('')+
    hands.map((a,i)=>stroke(`M0 0L${n(Math.sin(a)*(i?18:25))} ${n(-Math.cos(a)*(i?18:25))}`,i?colors.white:colors.gold,2.5)).join('')+cell(0,0,3,colors.gold),x,y,scale);
}

export function nebulaNetwork(seed=743,count=175) {
  return sampled(seed,count,(r,i)=>{
    const arm=(i%5)*tau/5, d=18+r()**.35*231,a=arm+.46*Math.sin(d/90)+(r()-.5)*.42;
    return [Math.cos(a)*d,Math.sin(a)*d, .5+r()*2.7,i%4];
  });
}

const web=nebulaNetwork();
export function cosmicWeb(t,scale=1){
  let out='';
  for(const [x,y,r,i] of web) out+=cell(x,y,r,[colors.teal,colors.violet,colors.white,colors.blue][i],.48+i*.11);
  out+=Array.from({length:5},(_,i)=>group(stroke('M12 2Q113 -59 248 36M95 -14Q164 -49 208 3','#768BE5',1.7,'opacity=".34"'),0,0,1,i*72)).join('');
  return group(out,270,424,scale,Math.sin(t*.2)*6);
}
