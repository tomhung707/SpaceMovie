// ORIGINAL-INTERNAL style palette and render configuration.
import { StylePackSchema } from '../../../../contracts/style.schema.ts';

export const cosmicMotionV1 = StylePackSchema.parse({
  id: 'cosmic-motion-v1',
  version: '1.0.0',
  source: 'animation-studio-original:phase10b',
  license: 'ORIGINAL-INTERNAL',
  preview: 'explorer.html?style=cosmic-motion-v1',
  compatibleRigs: ['cosmic-motion-v1', 'tomhung-cosmic-v1'],
  name: 'Cosmic Motion',
  dimension: '2.5d',
  renderer: 'svg-motion',
  description: 'Layered vector astronomy with a tracked world camera, original illustrated planets, and kinetic Vietnamese typography.',
  palette: {
    ink: '#07191F', paper: '#22666C', ground: '#173C45',
    accent: '#FFC36E', secondary: '#66F3E5', muted: '#AAD3CD',
  },
  stroke: { width: 3, lineCap: 'round', lineJoin: 'round', wobbleAmount: 0 },
  svgFilters: {
    paperGrain: { enabled: false, baseFrequency: .8, opacity: .08 },
    handDrawnWobble: { enabled: false, scale: 0, baseFrequency: .02 },
    dropShadow: { enabled: false, dx: 0, dy: 6, blur: 6, opacity: .16 },
    parallaxDepth: { enabled: true, layerSpreadPx: 0 },
  },
  captionDefaults: {
    fontFamily: 'Segoe UI, Arial, sans-serif', fontSize: 58, color: '#FFF6E8',
    highlight: '#FFC36E', outline: '#07191F', outlineWidth: 6,
  },
  tags: ['2.5d', 'motion-graphics', 'science-explainer', 'space', 'shorts-and-16x9'],
});
