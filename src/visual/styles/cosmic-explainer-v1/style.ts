import { StylePackSchema } from '../../../../contracts/style.schema.ts';

export const cosmicExplainerV1 = StylePackSchema.parse({
  "id": "cosmic-explainer-v1",
  "version": "1.0.0",
  "source": "animation-studio-original:phase8a-reference-study",
  "license": "ORIGINAL-INTERNAL",
  "preview": "explorer.html?style=cosmic-explainer-v1",
  "compatibleRigs": [
    "cosmic-vector-v1",
    "stickman-v1"
  ],
  "name": "Cosmic Explainer Flat Vector",
  "dimension": "2d",
  "renderer": "svg-cosmic",
  "description": "Original flat-vector science and space explainer style featuring deep cosmic indigo layers, geometric celestial diagrams, kinetic metric callouts, and mobile/landscape safe captions.",
  "palette": {
    "ink": "#070B1E",
    "paper": "#0E1438",
    "ground": "#182254",
    "accent": "#F5A623",
    "secondary": "#4CC9F0",
    "muted": "#8FA3CC"
  },
  "stroke": {
    "width": 10,
    "lineCap": "round",
    "lineJoin": "round",
    "wobbleAmount": 0
  },
  "svgFilters": {
    "paperGrain": {
      "enabled": false,
      "baseFrequency": 0.8,
      "opacity": 0.08
    },
    "handDrawnWobble": {
      "enabled": false,
      "scale": 0,
      "baseFrequency": 0.02
    },
    "dropShadow": {
      "enabled": false,
      "dx": 0,
      "dy": 6,
      "blur": 6,
      "opacity": 0.16
    },
    "parallaxDepth": {
      "enabled": false,
      "layerSpreadPx": 0
    }
  },
  "captionDefaults": {
    "fontFamily": "Segoe UI, Arial, sans-serif",
    "fontSize": 58,
    "color": "#FFF6E8",
    "highlight": "#F5A623",
    "outline": "#070B1E",
    "outlineWidth": 8
  },
  "tags": [
    "2d",
    "science-explainer",
    "space",
    "flat-vector",
    "shorts-and-16x9"
  ]
});
