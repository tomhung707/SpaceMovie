import {globeRecords,drawGlobe} from './globes.mjs';
import {engineeringRecords,drawEngineering} from './exploration.mjs';
export const packRecords=[...globeRecords,...engineeringRecords];
export function drawPack(e,ctx){return drawGlobe(e,ctx)??drawEngineering(e,ctx)}

