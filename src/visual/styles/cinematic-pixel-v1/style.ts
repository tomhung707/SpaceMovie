import { StylePackSchema } from '../../../../contracts/style.schema.ts';

export const cinematicPixelV1 = StylePackSchema.parse({
  id: 'cinematic-pixel-v1',
  name: 'Cinematic Pixel',
  version: '2.0.0',
  source: 'original-phase5',
  license: 'ORIGINAL-INTERNAL',
  preview: 'explorer.html?style=cinematic-pixel-v1',
  compatibleRigs: ['hd2d-sprite-v1'],
  dimension: 'hd-2d',
  renderer: 'hd2d-three',
  description: 'Crisp pixel characters in a miniature diorama with warm practical lights and cool atmospheric depth.',
  palette: {
    ink: '#0E1420', paper: '#1B263B', ground: '#33415C',
    accent: '#FFD166', secondary: '#F4A261', muted: '#6B8194',
  },
  stroke: { width: 1, lineCap: 'square', lineJoin: 'miter' },
  svgFilters: {},
  hd2d: { pixelDensity:64, tiltShiftAmount:.28, vignetteIntensity:.25, fogDensity:.31 },
  captionDefaults: {
    fontFamily: "'Segoe UI', 'Noto Sans', Arial, sans-serif", fontSize: 40, color: '#FFF5DB',
    highlight: '#FFD166', outline: '#0E1420', outlineWidth: 2,
  },
  tags: ['pixel-art', 'diorama', 'cinematic'],
});
