import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {install} from '../../../phase15/entry.mjs';
import {presentation,validateDirection} from '../../../phase14d/director.mjs';
import {plan} from '../../../phase15/plan-spec.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../../..');
const report=path.resolve(root,'../../.cache/phase16-new');
install();
const routes=['venus','vacuum','moonless'];
for(const id of process.argv.slice(2).length?process.argv.slice(2):routes){
 assert.ok(routes.includes(id));
 await plan(path.join(here,id+'-spec.json'),path.join(report,id));
 const spec=JSON.parse(await fs.readFile(path.join(report,id,'resolved-spec.json'),'utf8'));
 const file=path.join(root,'out','cosmic-phase14c-phase16-'+id,'timeline.json');
 const timeline=JSON.parse(await fs.readFile(file,'utf8'));
 validateDirection(spec,timeline);
 for(const [i,shot] of timeline.shots.entries()){
   const span=shot.globalEndFrame-shot.globalStartFrame;
   for(const f of [0,.16,.40,.68,.86,1]){
     const scene=presentation({spec,timeline},i,shot.globalStartFrame+Math.round(f*(span-1)));
     assert.ok(scene.art.length>500&&!/undefined|NaN|Infinity/.test(scene.art),[id,shot.id,f].join(':'));
     assert.ok(scene.labels.every(l=>l.x-l.width/2>=0&&l.x+l.width/2<=540&&l.y<785),[id,shot.id,f].join(':'));
   }
 }
 console.log(id+': '+timeline.shots.length+' shots, '+timeline.totalFrames+' frames. Resolved assets, camera/annotation contract and sampled geometry validated.');
}

