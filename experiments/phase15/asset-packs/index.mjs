import {globeRecords,drawGlobe} from './globes.mjs';
import {engineeringRecords,drawEngineering} from './exploration.mjs';
import {materialRecords,drawMaterial} from './materials.mjs';
export const packRecords=[...globeRecords,...engineeringRecords,...materialRecords];
export function drawPack(e,ctx){return drawGlobe(e,ctx)??drawEngineering(e,ctx)??drawMaterial(e,ctx)}

