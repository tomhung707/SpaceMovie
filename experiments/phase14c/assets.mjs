import { assets as wave1 } from '../phase14b/registry.mjs';
import { arrow, cell, clock, colors as C, glyph, group, n, oval, random, receiver, stroke, svgPath, traveler } from '../phase14b/geometry.mjs';

const gold=C.gold, teal=C.teal, white=C.white, ice='#A4BDE1';
const repeat=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
const rect=(x,y,w,h,fill,rx=0)=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${rx}" fill="${fill}"/>`;
const line=(x,y,a,b,c,w)=>stroke(`M${n(x)} ${n(y)}L${n(a)} ${n(b)}`,c,w);
const poly=(points,c)=>svgPath('M'+points.map(p=>p.map(n).join(' ')).join('L')+'Z',c);
const outline=(x,y,rx,ry,c,w)=>oval(x,y,rx,ry,'none',`stroke="${c}" stroke-width="${w}"`);
const fade=(art,alpha)=>`<g opacity="${n(alpha)}">${art}</g>`;
const colors={cyan:teal,gold,ice,red:'#FF947A',white,slate:'#646F9C',green:'#6CE5AB'};
export const palette=(name,fallback=teal)=>colors[name]??fallback;
const smallBody=(base,region,seed)=>o=>{
  const rng=random(seed);
  let art=cell(0,0,100,base)+svgPath('M0-100A100 100 0 0 1 0 100Q131 20 0-100Z','#0B1F3E');
  if(o.detail)art+=repeat(16,i=>{const angle=rng()*Math.PI*2,d=83*Math.sqrt(rng());return oval(Math.cos(angle)*d,Math.sin(angle)*d,5+rng()*17,3+rng()*9,region,`opacity="${i%2?.65:.32}"`);});
  return art+outline(0,0,100,100,region,1.2);
};
const field=(o,count,shape)=>{const rng=random(o.seed);return repeat(count,i=>shape(rng(),rng(),i));};
const ridge=(color,points)=>poly([...points, [118,100],[-118,100]],color);
const terrain=(o,kind)=>{
  const sets={
    lunar:[['#2C3656',[[-118,34],[-77,7],[-47,24],[8,-3],[70,23],[118,12]]],['#4D5574',[[-118,61],[-54,47],[21,63],[92,42],[118,58]]]],
    martian:[['#79545A',[[-118,46],[-80,-4],[-61,-8],[-56,17],[-22,-4],[6,30],[38,34],[95,-10],[118,18]]],['#AC6555',[[-118,58],[-52,51],[-6,72],[51,59],[85,68],[118,52]]]],
    canyon:[['#795D50',[[-118,-29],[-55,-27],[-27,50],[7,62],[36,45],[64,-34],[118,-47]]],['#AF7E61',[[-118,13],[-55,10],[-23,71],[13,77],[40,57],[67,10],[118,0]]]],
    mountain:[['#3F637D',[[-118,41],[-73,25],[-28,-52],[1,6],[32,-16],[82,22],[118,27]]],['#5E8C9B',[[-118,78],[-67,58],[-25,1],[5,45],[31,20],[69,61],[118,66]]]],
  };
  return sets[kind].map(([c,p])=>ridge(c,p)).join('')+field(o,o.detail?28:8,(x,y,i)=>oval(-101+x*202,47+y*48,1+x*5,1+y*2,i%2?'#162338':ice,'opacity=".3"'));
};
const orbitCurve=(rx,ry,c)=>outline(0,0,rx,ry,c,1.6);
const particles=(o,fn)=>field(o,o.detail?40:13,(a,b,i)=>fn((a+o.phase*(.12+i%3*.07))%1,b,i));

// Each record owns a physical appearance or relationship. Useful variants are parameters, not new asset IDs.
const designs={
  'inner-rocky-world':['astronomy',['rock','crater','orbital'],smallBody('#8E8295','#C7ADC1',29)],
  'sulfur-cloud-world':['astronomy',['cloud','hot','atmosphere'],o=>cell(0,0,100,'#C88D52')+repeat(o.detail?12:4,i=>stroke(`M-81 ${-65+i*11}Q-17 ${-93+i*12} 81 ${-51+i*10}`,'#FFDDA1',3+i%3,'opacity=".48"'))+outline(0,0,100,100,'#FFE2A8',3)],
  'red-dwarf':['astronomy',['star','cool','plasma'],o=>cell(0,0,114,'#BF345C',.18)+smallBody('#D25959','#FDB183',49)(o)+outline(0,0,101,101,'#FFC09C',4)],
  'red-giant':['astronomy',['star','giant','granulation'],o=>repeat(15,i=>oval(0,0,109+i*1.5,102+i*2,'none',`stroke="#E15C70" opacity="${.25-i*.012}" stroke-width="2"`))+smallBody('#E37460','#FFBC82',23)(o)],
  'white-dwarf':['astronomy',['star','compact','remnant'],o=>cell(0,0,96,'#587DA9',.21)+cell(0,0,37+o.phase*7,'#B7D8FF',.62)+cell(0,0,22,white)+line(-84,0,84,0,'#ACBEE5',1.8)],
  'binary-system':['astronomy',['star','barycenter','orbit'],o=>{const a=o.phase*Math.PI*2,x=Math.cos(a)*65,y=Math.sin(a)*33;return orbitCurve(94,46,'#56788B')+cell(0,0,4,teal)+cell(x,y,29,'#FDBA6B')+cell(-x*1.35,-y*1.35,17,'#B6D8FF');}],
  'planetary-nebula':['astronomy',['remnant','shell','star'],o=>repeat(10,i=>outline(0,0,30+i*8,20+i*6,i%2?'#518AC1':'#5AC5A8',2+i*.19))+cell(0,0,11+o.phase*3,white)],
  'metallic-meteor':['astronomy',['meteor','entry','fragment'],o=>particles(o,(a,b)=>cell(-31-a*110,(b-.5)*(14+a*62),4-a*3,gold,1-a))+poly([[-33,5],[-13,-25],[33,-15],[60,6],[24,28],[-14,21]],'#9B696A')+stroke('M-20 12L-9-19L36-15',gold,3)],
  'lunar-highlands':['environment',['surface','crater','moon'],o=>terrain(o,'lunar')+oval(11,44,47,13,'#262C46','stroke="#969AB6" stroke-width="4"')],
  'martian-escarpment':['environment',['surface','desert','mars'],o=>terrain(o,'martian')],
  'rocky-canyon':['environment',['surface','canyon','erosion'],o=>terrain(o,'canyon')+stroke('M-104 1L-52 1L-28 57M39 50L61 4L107-13','#D5A486',2.1)],
  'mountain-horizon':['environment',['ground','mountain','silhouette'],o=>terrain(o,'mountain')+poly([[-54,-7],[-28,-52],[-8,-11],[-31,-17]],ice)],
  'upper-atmosphere':['environment',['limb','atmosphere','edge'],o=>repeat(18,i=>outline(0,82,111+i*4,63+i*2.1,i%2?'#43749D':'#55A7CF',1.6))+oval(0,84,114,62,'#253F61')],
  'asteroid-belt':['environment',['asteroid','field','depth'],o=>particles(o,(a,b,i)=>group(poly([[-8,5],[-5,-6],[2,-9],[9,-2],[7,6]],i%3?'#68779E':'#BA9398'),(a-.5)*201,(b-.5)*160,.35+b*1.3,i*63))],
  'interstellar-dust':['environment',['dust','nebula','depth'],o=>repeat(7,i=>oval(-35+i*14,2-i*2,64,35,i%2?'#6D5C9E':'#508A9B','opacity=".21"'))+particles(o,(a,b)=>cell((a-.5)*210,(b-.5)*154,1.1+a,ice,b*.63))],
  'ground-observatory':['environment',['ground','astronomy','observatory'],o=>terrain(o,'mountain')+rect(-61,-28,71,66,'#243751')+svgPath('M-65-26A40 40 0 0 1 15-26Z',ice)+stroke('M-27-61L-9-38','#334C68',10)],
  'space-suit':['prop',['human','astronaut','scale'],()=>rect(-48,-25,60,84,'#586A92',9)+rect(-28,-35,58,79,white,14)+cell(0,-53,24,'#C1D0E4')+rect(-20,-65,39,22,'#254867',11)+stroke('M-22-18L-48 15M23-20L47 2M-15 36L-23 80M17 35L28 78','#BED5DE',13)+rect(-13,-9,27,20,'#637AA0',4)],
  'crew-capsule':['prop',['machine','spacecraft','landing'],()=>poly([[-54,57],[-40,10],[-16,-53],[11,-63],[41,4],[55,57]],'#D7DFED')+rect(-55,45,110,20,'#47445D',7)+oval(4,-18,17,14,'#396589')+line(-34,30,39,30,'#F08C80',3)],
  'solar-satellite':['prop',['machine','satellite','orbit'],()=>rect(-32,-47,64,90,'#C3A389',6)+line(-96,-5,96,-5,'#ABB6D4',7)+[-96,47].map(x=>rect(x,-32,48,58,'#4666AB')+line(x,-12,x+48,-12,ice,1.3)+line(x,8,x+48,8,ice,1.3)+line(x+24,-32,x+24,26,ice,1.3)).join('')+outline(0,-58,23,12,ice,4)],
  'reflecting-telescope':['prop',['machine','observer','sight'],()=>stroke('M-4 28L-32 87M3 27L33 87M1 29V71','#C3CBE3',6)+group(rect(-75,-24,132,48,'#8095B6',11)+oval(55,0,15,24,'#C6F5E8')+rect(-77,-13,28,26,'#596683',7),0,0,1,-25)],
  'modular-station':['prop',['machine','station','habitat'],()=>[[-60,5],[-10,-24],[39,7],[0,30]].map(([x,y])=>rect(x,y,60,35,'#B0B8CB',12)+rect(x+15,y+13,34,8,'#52798D',3)).join('')+line(-96,23,101,23,'#57779C',3)+rect(-100,-3,28,55,'#466AA5')+rect(73,-4,28,56,'#466AA5')],
  'two-stage-rocket':['prop',['machine','rocket','launch'],o=>poly([[-24,50],[-18,-48],[0,-88],[17,-50],[26,53]],white)+rect(-22,14,44,11,'#577397')+poly([[-22,19],[-58,60],[-54,69],[-20,59],[23,59],[52,70],[57,60],[23,18]],'#728EB6')+poly([[-12,55],[0,71+o.phase*34],[13,55]],gold)],
  'ruler-grid':['prop',['meter','scale','reference'],()=>repeat(11,i=>line(-100+i*20,-80,-100+i*20,80,i===5?teal:'#345474',i===5?2.5:1))+repeat(9,i=>line(-100,-80+i*20,100,-80+i*20,i===4?teal:'#345474',i===4?2.5:1))],
  'ruler-arc':['prop',['angle','scale','reference'],()=>stroke('M-90 31A90 90 0 0 1 90 31',ice,4)+repeat(13,i=>{const a=Math.PI+i*Math.PI/12;return line(90*Math.cos(a),31+90*Math.sin(a),77*Math.cos(a),31+77*Math.sin(a),teal,2);})],
  'sampling-probe':['prop',['machine','probe','sampling'],()=>poly([[-50,-28],[22,-35],[56,3],[39,48],[-33,54],[-60,9]],'#8291AD')+oval(4,4,24,20,'#C8C29A')+stroke('M35 32L63 54L80 41M-48 19L-78 45','#B8C5DF',5)+cell(9,3,9,teal)],
  'observation-window':['prop',['observer','frame','ground'],()=>outline(0,0,95,76,ice,6)+outline(0,0,83,65,'#426483',3)+line(-83,5,83,5,'#506995',1.2)+line(0,-64,0,64,'#506995',1.2)],
  'surface-marker':['effect',['rotation','marker','tracking'],o=>cell(0,0,23,palette(o.color,gold),.25)+cell(0,0,10,palette(o.color,gold))+outline(0,0,17,17,white,2)],
  'coma-glow':['effect',['coma','gas','heating'],o=>repeat(o.detail?16:6,i=>cell(0,0,33+i*(o.detail?4.5:13),palette(o.color,teal),(.09-i*.004)*o.light))],
  'gas-jet':['effect',['jet','gas','heating'],o=>repeat(7,i=>stroke(`M-6 ${i-3}Q57 ${(i-3)*11} 126 ${(i-3)*25}`,palette(o.color,teal),i===3?3.2:1.1,`opacity="${n(.18+o.light*.39)}" stroke-dasharray="19 14" stroke-dashoffset="${n(-o.phase*72-i*5)}"`))],
  'dust-fan':['effect',['dust','fan','comet'],o=>fade(svgPath('M0 0Q118-19 260 36Q174 103 0 0Z',palette(o.color,gold)),.16)+particles(o,(a,b)=>cell(a*245,a*a*54+(b-.5)*a*63,1.1+b*2.8,palette(o.color,gold),(.99-a*.84)*o.light))],
  'ion-stream':['effect',['plasma','ion','wind','comet'],o=>repeat(8,i=>stroke(`M1 ${i-3.5}Q124 ${(i-3.5)*4} 265 ${(i-3.5)*4.4}`,palette(o.color,teal),i%4===0?2.5:.8,`opacity="${n((.31+i%4*.1)*o.light)}" stroke-dasharray="${i%2?`26 9`:`69 15`}" stroke-dashoffset="${n(-o.phase*100-i*4)}"`))],
  'shadow-cone':['effect',['occlusion','shadow','umbra'],o=>poly([[0,-22],[180,5+o.morph*12],[0,26]],'#142242')+line(0,-22,180,5+o.morph*12,ice,1.2)+line(0,26,180,5+o.morph*12,ice,1.2)],
  'impact-ejecta':['effect',['impact','dust','collision'],o=>particles(o,(a,b)=>{const t=(a+o.phase)%1, angle=b*Math.PI*2;return cell(t*106*Math.cos(angle),t*76*Math.sin(angle),1+a*4,gold,1-t);})],
  'stellar-blast':['effect',['shock','supernova','stellar'],o=>{const r=24+o.phase*75;return outline(0,0,r,r,'#FF8E75',4)+cell(0,0,r*.68,'#E9795F',.21)+repeat(14,i=>group(line(0,0,r+17+8*Math.sin(i*3),0,gold,1.7),0,0,1,i*25.71));}],
  'wavefronts':['effect',['wave','transmission','signal'],o=>repeat(6,i=>{const r=20+((i/6+o.phase)%1)*90;return outline(0,0,r,r*.6,palette(o.color),1.2+r/90);})],
  'dipole-field':['effect',['magnetic','field','dipole'],o=>repeat(5,i=>outline(0,0,28+i*19,19+i*11,palette(o.color),1.5))+cell(0,0,7+o.phase*2,white)],
  'gravity-grid':['effect',['gravity','field','curvature'],o=>repeat(9,i=>stroke(`M-100 ${-64+i*16}Q0 ${-11+i*8+o.morph*31} 100 ${-64+i*16}`,'#587EBA',1.3))+repeat(9,i=>stroke(`M${-96+i*24} -70Q${-55+i*14} 12 ${-96+i*24} 68`,'#587EBA',1.3))],
  'magnetic-plasma-arc':['effect',['plasma','star','arc'],o=>repeat(7,i=>stroke(`M-91 39C${-47+i*4} ${-103-i*4} ${38-i*4} ${-101+o.phase*19} 91 36`,i%2?'#F4A572':'#FF806E',2,'opacity=".55"'))],
  'solar-wind':['effect',['wind','solar','direction'],o=>particles(o,(a,b,i)=>stroke(`M${n(-102+a*218)} ${n((b-.5)*151)}h${n(8+b*16)}`,palette(o.color,gold),i%3===0?1.7:.75,`opacity="${n(.2+.5*b)}"`))],
  'tension-vectors':['effect',['tide','vector','compare'],o=>arrow(-74,0,-21+o.morph*9,0,'gold',3)+arrow(72,0,22-o.morph*29,0,'teal',3)+cell(0,0,7,white)],
  'scale-brackets':['effect',['scale','callout','compare'],o=>stroke(`M-90-59H-54M-90-59V64H-54M90-59H54M90-59V64H54`,palette(o.color),2.3)+stroke(`M-65 87H${n(-65+130*o.morph)}`,gold,3)],
  'projected-track':['effect',['orbit','path','trajectory'],o=>oval(0,0,100,100,'none',`stroke="${palette(o.color,'#56839F')}" stroke-width="1.8" stroke-dasharray="5 7" opacity=".78"`)],
};

const oldGlyphs=new Set(wave1.celestial.map(a=>a.id));
const legacyArt={ 'traveler':o=>traveler(0,0,2.8,1+o.morph), 'signal-receiver':()=>receiver(0,0,2.1),
  'observer-marker':()=>outline(0,0,86,86,teal,3)+line(0,-113,0,113,ice,1.3),
  'twin-clock':o=>clock(-50,0,o.phase*360,1.6)+clock(53,0,o.phase*160,1.6),
  'light-probe':o=>repeat(6,i=>cell(-78+i*16+o.phase*18,0,3+i*1.3,gold,i*.15+.14)),
  'range-ruler':()=>line(-100,0,100,0,ice,3)+repeat(11,i=>line(i*20-100,0,i*20-100,i%5===0?25:12,teal,2)) };
const entry=(id,category,tags,variant='native')=>({id,category,tags,variant,anchors:{center:[0,0,0],rim:[1,0,0],north:[0,1,0]},
  scaleRangePx:[2,500],lod:['point <3px','silhouette <28px','detail >=28px'],motion:['reveal','floating','rotation','scale-comparison'],
  combinations:['world-depth','child-anchor','object-tracking','foreground'],views:category==='astronomy'?['orbit','side','close']:['side','close'],
  preview:`gallery/${id}.webp`,license:'ORIGINAL-INTERNAL',provenance:variant==='native'?'Animation Studio 14C procedural SVG':'Animation Studio Phase 14B'
});
export const wave2=Object.entries(designs).map(([id,[category,tags]])=>entry(id,category,tags));
export const inherited=Object.entries(wave1).flatMap(([category,items])=>items.map(item=>({...item,...entry(item.id, category,
  [category,...item.id.split('-')],oldGlyphs.has(item.id)||legacyArt[item.id]?'adapted':'legacy-gallery')})));
export const assetIndex=Object.fromEntries([...inherited,...wave2].map(a=>[a.id,a]));
export const hasAsset=id=>assetIndex[id]&&assetIndex[id].variant!=='legacy-gallery';

export function drawAsset(id,r,options){
  const o={seed:1,phase:0,time:0,color:null,light:1,morph:1,angle:0,variant:'default',...options,detail:r>=28};
  if(!hasAsset(id))throw new Error(`Asset gap: ${id}`);
  if(r<3)return cell(0,0,Math.max(.7,r),palette(o.color,ice));
  const fn=designs[id]?.[2]??legacyArt[id];
  if(fn)return group(fn(o),0,0,r/100,0);
  if(id==='comet'&&o.variant==='nucleus')return glyph('asteroid',0,0,r,{detail:o.detail,t:o.time,key:o.key});
  return glyph(id,0,0,r,{detail:o.detail,t:o.time,key:o.key,tilt:o.angle,flatten:.38});
}

export function missingAssets(spec){
  const uses=new Map();
  for(const scene of spec.scenes)for(const e of scene.entities)if(e.asset&&!hasAsset(e.asset)){
    if(!uses.has(e.asset))uses.set(e.asset,[]);
    uses.get(e.asset).push({shot:scene.id,entity:e.id,objective:scene.objective});
  }
  return [...uses].map(([asset,requestedBy])=>({asset,requestedBy,status:'NEEDS_REVIEWED_IMPLEMENTATION'}));
}
