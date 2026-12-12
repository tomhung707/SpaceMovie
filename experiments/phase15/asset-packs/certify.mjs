import {certifyBatch} from '../gallery.mjs';
import {globeRecords,drawGlobe} from './globes.mjs';
const packs={'solar-globes':[globeRecords,drawGlobe]};
for(const batch of process.argv.slice(2)){
  if(!packs[batch])throw new Error('Unknown asset pack '+batch);
  await certifyBatch(batch,...packs[batch]);
}

