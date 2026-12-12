import {certifyBatch} from '../gallery.mjs';
import {globeRecords,drawGlobe} from './globes.mjs';
import {engineeringRecords,drawEngineering} from './exploration.mjs';
import {materialRecords,drawMaterial} from './materials.mjs';
import {referenceRecords,drawReference} from './references.mjs';
import {physicsRecords,drawPhysics} from './physics.mjs';
const packs={'solar-globes':[globeRecords,drawGlobe],'space-instruments':[engineeringRecords,drawEngineering],'macro-materials':[materialRecords,drawMaterial],'everyday-scale':[referenceRecords,drawReference],'physics-optics':[physicsRecords,drawPhysics]};
for(const batch of process.argv.slice(2)){
  if(!packs[batch])throw new Error('Unknown asset pack '+batch);
  await certifyBatch(batch,...packs[batch]);
}

