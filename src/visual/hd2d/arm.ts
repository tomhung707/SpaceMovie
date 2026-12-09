import { block } from './blocks.ts';
import { mix } from './motion.ts';
import type { Actor } from './scene-types.ts';

export function armBlocks({ shoulder, hand, asset }: Actor) {
  if (!shoulder || !hand) return [];
  const length = Math.hypot(hand[0]-shoulder[0],hand[1]-shoulder[1],hand[2]-shoulder[2]);
  const steps = Math.max(1,Math.ceil(length/.081));
  return Array.from({length:steps+1},(_,i) => {
    const t = i/steps;
    const size = i === steps ? .14 : .115;
    return block(
      mix(shoulder[0],hand[0],t), mix(shoulder[1],hand[1],t), mix(shoulder[2],hand[2],t),
      size,size,size,i === steps ? asset.palette.head : asset.palette.shirt,
    );
  });
}
