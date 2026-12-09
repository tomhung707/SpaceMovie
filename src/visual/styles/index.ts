import type { StyleDimension, StylePack } from '../../../contracts/style.schema.ts';
import { stickmanOriginalV1 } from './stickman-original-v1/style.ts';

import { flatCartoonV1 } from './flat-cartoon-v1/style.ts';
import { paperCutoutV1 } from './paper-cutout-v1/style.ts';
import { cosmicExplainerV1 } from './cosmic-explainer-v1/style.ts';
import { cinematicPixelV1 } from './cinematic-pixel-v1/style.ts';

const STYLE_PACKS: StylePack[] = [stickmanOriginalV1, flatCartoonV1, paperCutoutV1, cinematicPixelV1, cosmicExplainerV1];

export function listStylePacks(dimension?: StyleDimension | 'all'): StylePack[] {
  if (dimension === 'all') return STYLE_PACKS;
  // The original no-argument catalog is used by Shorts callers.
  if (!dimension) return STYLE_PACKS.filter((style) => style.dimension !== 'hd-2d');
  return STYLE_PACKS.filter((s) => s.dimension === dimension);
}

export function getStylePack(id: string): StylePack {
  const found = STYLE_PACKS.find((s) => s.id === id);
  return found ?? stickmanOriginalV1;
}
