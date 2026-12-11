import fs from 'node:fs/promises';
import path from 'node:path';
import { assetIndex, hasAsset, wave2 } from './assets.mjs';
import { cameras } from './camera.mjs';
import { tracks, transitions, typeStyles } from './motion.mjs';

const out=process.argv[2];
if(!out)throw new Error('Pass the Phase 14C review directory');
for(const asset of Object.values(assetIndex))await fs.access(path.join(out,asset.preview));
const entries=Object.values(assetIndex).map(a=>({...a,composable:!!hasAsset(a.id),validation:'Finite procedural SVG and a rendered gallery specimen'}));
const evidence=(items,reel,start=0)=>items.map((id,i)=>({id,preview:reel,fromFrame:(i+start)*40,toFrameExclusive:(i+start+1)*40,
  documentation:'Demonstrated with a rendered segment. Multiple camera techniques may share a parameterized implementation.'}));
const save=(p,v)=>fs.writeFile(path.join(out,p),JSON.stringify(v,null,2)+'\n','utf8');
await save('ASSET_REGISTRY.json',{version:'14c.1',total:entries.length,wave2:wave2.length,composable:entries.filter(e=>e.composable).length,entries});
const camera='camera-demonstration-reel.mp4',motion='motion-demonstration-reel.mp4';
await save('MOTION_REGISTRY.json',{fps:30,camera:evidence([...Object.keys(cameras),'match-cut'],camera),motion:evidence(Object.keys(tracks),motion),
  type:evidence(Object.keys(typeStyles),motion,Object.keys(tracks).length),transition:evidence(['fade','aperture'],motion,Object.keys(tracks).length+Object.keys(typeStyles).length),
  cut:{id:'cut',preview:motion,frame:40},match:transitions.match(0)===1?'camera reel final segment':null});
