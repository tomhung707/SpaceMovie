import {certifyBatch} from '../gallery.mjs';
import {globeRecords,drawGlobe} from './globes.mjs';
import {engineeringRecords,drawEngineering} from './exploration.mjs';
import {materialRecords,drawMaterial} from './materials.mjs';
const packs={'solar-globes':[globeRecords,drawGlobe],'space-instruments':[engineeringRecords,drawEngineering],'macro-materials':[materialRecords,drawMaterial]};
for(const batch of process.argv.slice(2)){
  if(!packs[batch])throw new Error('Unknown asset pack '+batch);
  await certifyBatch(batch,...packs[batch]);
}

