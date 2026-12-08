import { StylePackSchema } from '../../../../contracts/style.schema.ts';

export const flatCartoonV1 = StylePackSchema.parse({
  "id": "flat-cartoon-v1",
  "version": "1.0.0",
  "source": "original-mvp",
  "license": "ORIGINAL-INTERNAL",
  "preview": "explorer.html?style=flat-cartoon-v1",
  "compatibleRigs": [
    "stickman-v1"
  ],
  "name": "Flat Cartoon",
  "dimension": "2d",
  "description": "Chunky silhouettes and primary colors printed on a fine-grain stock.",
  "palette": {
    "ink": "#233552",
    "paper": "#FFF3D9",
    "ground": "#F2C88D",
    "accent": "#F75B43",
    "secondary": "#297E9A",
    "muted": "#F0AB74"
  },
  "stroke": {
    "width": 7
  },
  "svgFilters": {
    "paperGrain": {
      "enabled": true,
      "baseFrequency": 0.63,
      "opacity": 0.2
    }
  },
  "captionDefaults": {
    "fontFamily": "Arial, sans-serif",
    "fontSize": 74,
    "color": "#FFFFFF",
    "highlight": "#FFE178",
    "outline": "#233552",
    "outlineWidth": 11
  },
  "tags": [
    "2d",
    "cartoon",
    "print"
  ]
});
