import { z } from 'zod';
import { AssetMetadataSchema, HexColorSchema } from './registry.schema.ts';

export const StyleDimensionSchema = z.enum(['2d', '2.5d']);
export type StyleDimension = z.infer<typeof StyleDimensionSchema>;

export const SvgFilterSpecSchema = z.object({
  paperGrain: z
    .object({
      enabled: z.boolean(),
      baseFrequency: z.number().positive().max(2),
      opacity: z.number().min(0).max(1),
    })
    .default({ enabled: false, baseFrequency: 0.8, opacity: 0.08 }),
  handDrawnWobble: z
    .object({
      enabled: z.boolean(),
      scale: z.number().min(0).max(12),
      baseFrequency: z.number().positive().max(0.5),
    })
    .default({ enabled: false, scale: 0, baseFrequency: 0.02 }),
  dropShadow: z
    .object({
      enabled: z.boolean(),
      dx: z.number(),
      dy: z.number(),
      blur: z.number().min(0),
      opacity: z.number().min(0).max(1),
    })
    .default({ enabled: false, dx: 0, dy: 4, blur: 4, opacity: 0.15 }),
  parallaxDepth: z
    .object({
      enabled: z.boolean(),
      layerSpreadPx: z.number().min(0).max(120),
    })
    .default({ enabled: false, layerSpreadPx: 0 }),
});

export type SvgFilterSpec = z.infer<typeof SvgFilterSpecSchema>;

export const StylePackSchema = AssetMetadataSchema.extend({
  name: z.string().min(1),
  dimension: StyleDimensionSchema,
  description: z.string().min(1),
  palette: z.object({
    ink: HexColorSchema,
    paper: HexColorSchema,
    ground: HexColorSchema,
    accent: HexColorSchema,
    secondary: HexColorSchema,
    muted: HexColorSchema,
  }),
  stroke: z.object({
    width: z.number().positive().max(40),
    lineCap: z.enum(['round', 'square', 'butt']).default('round'),
    lineJoin: z.enum(['round', 'miter', 'bevel']).default('round'),
    wobbleAmount: z.number().min(0).max(10).default(0),
  }),
  svgFilters: SvgFilterSpecSchema,
  captionDefaults: z.object({
    fontFamily: z.string().min(1),
    fontSize: z.number().min(30).max(100),
    color: HexColorSchema,
    highlight: HexColorSchema,
    outline: HexColorSchema,
    outlineWidth: z.number().min(0).max(20),
  }),
  tags: z.array(z.string().min(1)).default([]),
});

export type StylePack = z.infer<typeof StylePackSchema>;
