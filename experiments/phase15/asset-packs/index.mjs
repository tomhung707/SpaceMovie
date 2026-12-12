import {globeRecords,drawGlobe} from './globes.mjs';
import {engineeringRecords,drawEngineering} from './exploration.mjs';
import {materialRecords,drawMaterial} from './materials.mjs';
import {referenceRecords,drawReference} from './references.mjs';
import {physicsRecords,drawPhysics} from './physics.mjs';
export const packRecords=[...globeRecords,...engineeringRecords,...materialRecords,...referenceRecords,...physicsRecords];
export function drawPack(e,ctx){return drawGlobe(e,ctx)??drawEngineering(e,ctx)??drawMaterial(e,ctx)??drawReference(e,ctx)??drawPhysics(e,ctx)}

