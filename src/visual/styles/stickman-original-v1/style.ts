import { StylePackSchema, type StylePack } from '../../../../contracts/style.schema.ts';

export const stickmanOriginalV1: StylePack = StylePackSchema.parse({
  id: 'stickman-original-v1',
  name: 'Stickman Paper Original',
  dimension: '2d',
  version: '1.0.0',
  source: 'original-mvp',
  license: 'ORIGINAL-INTERNAL',
  preview: 'src/visual/styles/stickman-original-v1/STYLE.md',
  compatibleRigs: ['stickman-v1'],
  description: 'Clean 2D warm-paper SVG illustration style with bold slate outlines and teal/coral accents.',
  palette: {
    ink: '#24313C',
    paper: '#F8EEDC',
    ground: '#E8D8BE',
    accent: '#E76E50',
    secondary: '#70A9A0',
    muted: '#D9CDB9',
  },
  stroke: {
    width: 12,
    lineCap: 'round',
    lineJoin: 'round',
    wobbleAmount: 0,
  },
  svgFilters: {
    paperGrain: { enabled: false, baseFrequency: 0.8, opacity: 0.08 },
    handDrawnWobble: { enabled: false, scale: 0, baseFrequency: 0.02 },
    dropShadow: { enabled: false, dx: 0, dy: 4, blur: 4, opacity: 0.15 },
    parallaxDepth: { enabled: false, layerSpreadPx: 0 },
  },
  captionDefaults: {
    fontFamily: 'Arial, sans-serif',
    fontSize: 68,
    color: '#FFFFFF',
    highlight: '#FFE46A',
    outline: '#24313C',
    outlineWidth: 8,
  },
  tags: ['2d', 'stickman', 'paper', 'explainer'],
});
