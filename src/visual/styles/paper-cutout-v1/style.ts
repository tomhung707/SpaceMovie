import { StylePackSchema } from '../../../../contracts/style.schema.ts';

export const paperCutoutV1 = StylePackSchema.parse({
  "id": "paper-cutout-v1",
  "version": "1.0.0",
  "source": "original-mvp",
  "license": "ORIGINAL-INTERNAL",
  "preview": "explorer.html?style=paper-cutout-v1",
  "compatibleRigs": [
    "stickman-v1"
  ],
  "name": "Paper Cut-out",
  "dimension": "2.5d",
  "description": "Layered slate and ochre construction paper with angled cuts and a shallow stage floor.",
  "palette": {
    "ink": "#253745",
    "paper": "#E2E9DD",
    "ground": "#9EAE93",
    "accent": "#B94E39",
    "secondary": "#E9B661",
    "muted": "#76958F"
  },
  "stroke": {
    "width": 3
  },
  "svgFilters": {
    "paperGrain": {
      "enabled": true,
      "baseFrequency": 0.52,
      "opacity": 0.22
    },
    "dropShadow": {
      "enabled": true,
      "dx": 9,
      "dy": 12,
      "blur": 8,
      "opacity": 0.34
    },
    "parallaxDepth": {
      "enabled": true,
      "layerSpreadPx": 74
    }
  },
  "captionDefaults": {
    "fontFamily": "Verdana, sans-serif",
    "fontSize": 69,
    "color": "#FFFAEB",
    "highlight": "#FFD180",
    "outline": "#253745",
    "outlineWidth": 10
  },
  "tags": [
    "2.5d",
    "cutout",
    "parallax"
  ]
});
