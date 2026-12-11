import fs from 'node:fs/promises';
import path from 'node:path';
import { assets, compositions, motion, shotChoices, version } from './registry.mjs';

const out=process.argv[2];
if(!out) throw new Error('Pass the review directory');
const samples={
  'orbit-drift':['rings',98], 'parallax-slide':['rings',738], 'focus-transfer':['universe',741],
  'particle-shear':['rings',330], 'pulse-travel':['universe',315], 'pulse-stretch':['hole',262],
  'tide-stretch':['hole',865], 'solar-elevation':['rings',1247], 'ground-meridian':['rings',889],
  'galaxy-arms':['universe',741], 'grid-expand':['universe',959], 'viewport-clamp':['hole',865],
  'reveal-wave':['rings',330], 'establish-orbit':['rings',98], 'target-arc':['rings',1247],
  'dolly-log':['universe',741], 'object-track':['rings',1058], 'plane-cross':['rings',492],
  'surface-descent':['rings',738], 'surface-look':['rings',889], 'nested-reveal':['rings',330],
  'receiver-pov':['hole',262], 'radial-tide-study':['hole',865], 'roll-dive':['hole',464],
  'tracked-pullback':['universe',1199], 'annulus-aperture':['rings',330], 'atmospheric-limb':['rings',738],
  'plane-turn':['rings',492], 'spatial-match':['universe',540], 'sightline-reprise':['rings',1419],
  'orbit-to-diagram':['hole',660], 'pulse-match':['universe',540], 'dark-boundary':['hole',464],
  'continuity-cut':['universe',741], 'hook-director':['rings',22], 'masked-rise':['hole',262],
  'anchored-mark':['universe',741], 'metric-settle':['universe',1199], 'comparison-label':['hole',1075],
  'caption-karaoke':['hole',865], 'outro-bind':['rings',1419], 'orbital-establish':['rings',98],
  'detail-aperture':['rings',330], 'surface-pov':['rings',889], 'projection-comparison':['rings',1419],
  'receiver-and-signal':['hole',262], 'first-person-dive':['hole',464], 'radial-section':['hole',865],
  'nested-scale-journey':['universe',741], 'propagating-grid':['universe',959], 'visual-payoff':['universe',1199],
};
const measured=(items)=>items.map(({preview,...entry})=>{
  const sample=samples[entry.id];
  return {...entry,demonstrations:sample?[{contactSheet:`contact-sheet-${sample[0]}.webp`,frame:sample[1]}]:[],
    evidenceLevel:sample?'EXAMPLE_IN_PROTOTYPE':'CATALOG_ONLY'};
});
for(const item of Object.values(assets).flat())await fs.access(path.join(out,item.preview));
const save=(name,value)=>fs.writeFile(path.join(out,name),JSON.stringify(value,null,2)+'\n','utf8');
await save('ASSET_REGISTRY.json',{version,units:'540 × 960 inspection viewport',assets});
await save('MOTION_REGISTRY.json',{version,shotChoices,motion:Object.fromEntries(Object.entries(motion).map(([k,v])=>[k,measured(v)])),
  compositions:measured(compositions),evidenceNote:'Examples can share implementations. Named entries without samples remain catalog descriptions.'});
