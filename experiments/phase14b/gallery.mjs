import { assets } from './registry.mjs';
import { backdropDefs, aim, arrow, cell, clock, colors as C, cosmicWeb, glyph, group, oval,
  receiver, skyFrame, stroke, svgPath, text, traveler } from './geometry.mjs';
import { cameraAt } from './ring-camera.mjs';
import { annulus, earth, ground, particleVolume, sky } from './ring-geometry.mjs';

export const assetEntries = Object.values(assets).flat();
const science = {
  'deep-space': f => skyFrame(f*.2,f/30,'blue')+glyph('spiral-galaxy',363,404,103,{t:f/30,detail:true}),
  'ring-particle-field': f => { const t=11.55+.11*Math.sin(f/30); const c=cameraAt(t); return sky(c,t)+particleVolume(c,t); },
  'coastal-lookout': () => { const c=cameraAt(29.85); return sky(c,29.85)+earth(c,29.85)+ground(c)+annulus(c,true); },
  'gas-stream': f => Array.from({length:13},(_,i)=>stroke(`M-40 ${361+i*14}Q256 ${271+i*27} 602 ${414+i*8}`,
    i%3===0?C.gold:i%2?C.coral:'#A94C4D',i%4===0?4:1.5,`opacity="${.4+i%4*.11}" stroke-dasharray="165 26" stroke-dashoffset="${f*2+i*4}"`)).join(''),
  'tidal-lab': f => traveler(267,461,1.9,1+f/90)+arrow(166,353,166,410,'teal',3)+arrow(384,477,384,651,'gold',5),
  'solar-system-map': f => Array.from({length:7},(_,i)=>oval(255,473,44+i*26,17+i*10,'none','stroke="#5D80A0" stroke-width="1.2" transform="rotate(-16 255 473)"')).join('')+
    glyph('sun',255,473,47,{t:f/30})+glyph('earth',398,420,33,{}),
  'galactic-neighborhood': f => glyph('diffuse-nebula',268,446,170,{detail:true})+glyph('sun',142,490,55,{t:f/30})+
    glyph('sun',427,355,24,{detail:true})+stroke('M153 477Q258 416 426 360',C.teal,1.5,'stroke-dasharray="5 7"'),
  'cosmic-web': f => cosmicWeb(f/30,1.19),
  'observer-marker': f => aim(270,454,50+Math.sin(f/12)*8)+stroke('M100 643Q233 514 263 471',C.gold,2,'stroke-dasharray="4 6"'),
  'light-probe': f => Array.from({length:5},(_,i)=>cell(190+i*23+f*.3,481-i*13,3+i*2,C.teal,.2+i*.14)).join('')+
    cell(303+f*.3,412,14,C.gold),
  'range-ruler': () => stroke('M102 524H440',C.teal,3)+Array.from({length:11},(_,i)=>stroke(`M${102+i*33.8} 523v${i%5===0?25:12}`,C.mist,1.8)).join(''),
  'twin-clock': f => clock(157,449,f/2,1.75)+clock(385,449,f/5,1.75)+stroke('M230 449H311',C.teal,1.4,'stroke-dasharray="4 6"'),
  'traveler': f => traveler(270,460,2.9,1+f/180),
  'sightline': () => glyph('earth',310,439,96,{detail:true})+aim(140,465,18,white)+stroke('M140 465L218 455',C.teal,2)+stroke('M218 455L392 433',C.gold,2.4,'stroke-dasharray="3 5"')+stroke('M392 433L476 421',C.teal,2),
  'cutaway-window': f => oval(159,447,84,84,'#1A2F4D','stroke="#71ABC6" stroke-width="3"')+oval(380,447,84,84,'#1A2F4D','stroke="#71ABC6" stroke-width="3"')+
    stroke('M148 518L164 373','#F4D090',4)+stroke(`M308 464Q390 ${394+f/8} 450 464`,'#F4D090',6),
  'signal-receiver': f => receiver(230,484,2.6)+oval(330,318,42+f/6,42+f/6,'none','stroke="#70C8D8" stroke-width="2" opacity=".75"'),
  'orbital-plane': () => {const c=cameraAt(16.55);return sky(c,16.55)+annulus(c,false)+earth(c,16.55)+annulus(c,true);},
  'ring-shadow': f => {const t=39.5+f/19,c=cameraAt(t);return sky(c,t)+annulus(c,false)+earth(c,t)+annulus(c,true);},
  'occlusion-cut': () => glyph('earth',286,450,133,{detail:true})+stroke('M87 592L175 536',C.teal,3)+stroke('M175 536L409 388',C.gold,3,'stroke-dasharray="5 5"')+stroke('M409 388L487 338',C.teal,3),
  'projection-lensing': f => glyph('black-hole',270,442,138,{t:f/30,detail:true,flatten:.31,tilt:10}),
  'redshift-pulses': f => Array.from({length:4},(_,j)=>stroke(`M${104+j*88} 500q18 ${-38+j*7} 37 0t40 0`,j>1?C.coral:C.white,3,`opacity="${1-j*.14}" stroke-dashoffset="${f}"`)).join(''),
  'tidal-stretch': f => traveler(261,447,1.9,1+f/90)+arrow(127,347,127,393,'teal',3)+arrow(410,480,410,634,'gold',5),
  'horizon-boundary': () => stroke('M62 465H476',C.gold,2.6,'stroke-dasharray="6 7"')+arrow(225,615,293,507,'gold')+arrow(297,436,364,331,'teal'),
  'causal-cones': () => svgPath('M270 434L166 320H387ZM270 492L172 632H375Z','#254C65')+stroke('M53 466H490',C.gold,2,'stroke-dasharray="5 6"'),
  'space-expansion': f => Array.from({length:9},(_,i)=>stroke(`M${270+(i-4)*(40+f*.36)} 336V606`,'#3E6987',1.4)).join('')+
    Array.from({length:5},(_,i)=>stroke(`M52 ${344+i*60}H483`,'#3E6987',1.4)).join('')+arrow(446,461,412-f*3.16,461,'gold',4),
  'light-propagation': f => aim(92,458,21,C.teal)+aim(456,458,21,C.gold)+arrow(448,458,100,458,'gold',2)+cell(441-f*3.76,458,7,C.gold),
  'observation-horizon': f => cosmicWeb(f/30,1.03)+oval(270,440,163,163,'none','stroke="#8AEEDC" stroke-width="2" stroke-dasharray="6 8"')+aim(270,440,13),
};
const white=C.white;

export function galleryFrame(id,f=30) {
  const entry=assetEntries.find(e=>e.id===id);
  if(!entry) throw new Error(`Unknown gallery ID ${id}`);
  const part=assets.celestial.includes(entry) ? glyph(id,270,437,126,{t:f/30,detail:true,key:`gallery-${id}`}) : science[id]?.(f);
  if(!part) throw new Error(`No specimen for ${id}`);
  return backdropDefs+skyFrame(f*.27,f/30,'blue')+part+
    text(entry.name,36,109,34,white)+text(entry.id,37,153,19,C.teal)+
    stroke('M36 808H503','#5C7E9D',1.25)+text('TOMHƯNG · PHASE 14B',36,858,20,C.mist);
}
