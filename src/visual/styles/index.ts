import type { StyleDimension, StylePack } from '../../../contracts/style.schema.ts';
import { stickmanOriginalV1 } from './stickman-original-v1/style.ts';

const STYLE_PACKS: StylePack[] = [stickmanOriginalV1];

export function listStylePacks(dimension?: StyleDimension): StylePack[] {
  if (!dimension) return STYLE_PACKS;
  return STYLE_PACKS.filter((s) => s.dimension === dimension);
}

export function getStylePack(id: string): StylePack {
  const found = STYLE_PACKS.find((s) => s.id === id);
  return found ?? stickmanOriginalV1;
}
