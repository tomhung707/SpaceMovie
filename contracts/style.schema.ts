import { z } from 'zod';
import { AssetMetadataSchema, HexColorSchema } from './registry.schema.ts';

export const StyleDimensionSchema = z.enum(['2d', '2.5d', 'hd-2d']);
export type StyleDimension = z.infer<typeof StyleDimensionSchema>;

export const StyleRendererSchema = z.enum(['svg', 'svg-cosmic', 'svg-motion', 'hd2d-three', 'hd2d-25d']);
export type StyleRenderer = z.infer<typeof StyleRendererSchema>;

export const Hd2dProfileOverridesSchema = z.object({
  pixelScale: z.number().min(0.25).max(2).default(1),
  shadowMapSize: z.number().int().min(256).max(4096).default(1024),
  bloomIntensity: z.number().min(0).max(3).default(0.35),
  dofSamples: z.number().int().min(0).max(32).default(0),
  fogParticles: z.number().int().min(0).max(500).default(40),
});

export const Hd2dStyleConfigSchema = z.object({
  pixelDensity: z.number().int().min(8).max(128).default(32),
  cameraFovDeg: z.number().min(20).max(75).default(38),
  cameraPitchDeg: z.number().min(5).max(60).default(24),
  tiltShiftAmount: z.number().min(0).max(1).default(0.35),
  vignetteIntensity: z.number().min(0).max(1).default(0.4),
  fogDensity: z.number().min(0).max(1).default(0.35),
  bloomEnabled: z.boolean().default(true),
  shadowsEnabled: z.boolean().default(true),
  previewProfile: Hd2dProfileOverridesSchema.default({
    pixelScale: 0.75,
    shadowMapSize: 512,
    bloomIntensity: 0.25,
    dofSamples: 0,
    fogParticles: 24,
  }),
  finalProfile: Hd2dProfileOverridesSchema.default({
    pixelScale: 1,
    shadowMapSize: 2048,
    bloomIntensity: 0.4,
    dofSamples: 8,
    fogParticles: 72,
  }),
});

export type Hd2dStyleConfig = z.infer<typeof Hd2dStyleConfigSchema>;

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
  renderer: StyleRendererSchema.optional(),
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
  hd2d: Hd2dStyleConfigSchema.optional(),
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
