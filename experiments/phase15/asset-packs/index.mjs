import {globeRecords,drawGlobe} from './globes.mjs';
export const packRecords=[...globeRecords];
export function drawPack(e,ctx){return drawGlobe(e,ctx)}

