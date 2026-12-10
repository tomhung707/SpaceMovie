import { z } from 'zod';
import {
  CameraDirectorSpecSchema, CameraKeyframeSchema, KineticTextCueSchema, MotionObjectKindSchema, MotionObjectSpecSchema,
  ObjectMotionLayerSchema, type KineticTextCue, type MotionObjectKind, type MotionObjectSpec, type MotionSceneSpec,
} from '../../../contracts/motion.schema.ts';
import { HexColorSchema } from '../../../contracts/registry.schema.ts';
import type { CompiledShot } from '../../../contracts/timeline.schema.ts';
import { clamp } from './math.ts';

export type SceneRecipeContext = { width: number; height: number; durationFrames: number; fps: number };
const defaultContext: SceneRecipeContext = { width: 1080, height: 1920, durationFrames: 150, fps: 30 };
const recipeParams = z.object({
  title: z.string().min(1).max(120).optional(),
  eyebrow: z.string().max(80).optional(),
  primaryLabel: z.string().max(60).optional(),
  secondaryLabel: z.string().max(60).optional(),
  unitText: z.string().max(48).optional(),
  primaryKind: MotionObjectKindSchema.optional(),
  secondaryKind: MotionObjectKindSchema.optional(),
  primaryColor: HexColorSchema.optional(),
  secondaryColor: HexColorSchema.optional(),
  fromZoom: z.number().min(1e-16).max(1e6).optional(),
  toZoom: z.number().min(1e-16).max(1e6).optional(),
  sizeRatio: z.number().positive().max(20).optional(),
  orbitSpeedDegPerSec: z.number().optional(),
  angleDeg: z.number().min(-360).max(360).optional(),
  layerRadii: z.array(z.number().min(.07).max(.97)).max(12).optional(),
  fillFraction: z.number().min(0).max(1).optional(),
  densityRatio: z.number().min(0).optional(),
  fromValue: z.number().optional(),
  toValue: z.number().optional(),
  omit: z.array(z.enum(['objects', 'cameraTrack', 'cameraDirector', 'textCues'])).optional(),
});
type RecipeParams = z.infer<typeof recipeParams>;
type Recipe = (params: RecipeParams, context: SceneRecipeContext) => Partial<MotionSceneSpec>;

function layout(p: RecipeParams, { width, height, durationFrames }: SceneRecipeContext) {
  const short = Math.min(width, height);
  const point = (x: number, y: number) => ({ x: width * x, y: height * y });
  const frame = (ratio: number) => Math.round((durationFrames - 1) * ratio);
  const object = (id: string, kind: MotionObjectKind, x: number, y: number, radius: number, fields?: Partial<MotionObjectSpec>) =>
    MotionObjectSpecSchema.parse({ id, kind, position: point(x, y), baseRadius: short * radius, ...fields });
  const text = (id: string, label: string | undefined, x: number, y: number, size: number, fields?: Partial<KineticTextCue>) =>
    label ? [KineticTextCueSchema.parse({
      id, text: label, ...point(x, y), fontSize: clamp(short * size, 18, 140),
      startFrame: 0, endFrame: durationFrames, ...fields,
    })] : [];
  const title = text('recipe-title', p.title, .46, .18, .065, { role: 'title', animation: 'masked-reveal' });
  return { short, point, frame, object, text, title };
}

const director = CameraDirectorSpecSchema.parse;
const layer = ObjectMotionLayerSchema.parse;
const framing = (preset: 'slow-push-in' | 'pullback-reveal' | 'parallax-drift' = 'slow-push-in') =>
  director({ preset, panX: 0, panY: 0, amplitude: .45, intent: 'reveal' });

const scientificScaleJourney: Recipe = (p, context) => {
  const { object, title, text } = layout(p, context);
  return {
    compositionFamily: 'extreme-scale-comparison',
    colorMood: 'discovery',
    cameraDirector: director({
      preset: 'extreme-scale-pullback', directorMode: 'log-scale-journey', intent: 'reveal',
      fromZoom: p.fromZoom, toZoom: p.toZoom, panX: 0, panY: 0,
    }),
    objects: [
      object('scale-context', p.secondaryKind ?? 'star-cluster', .5, .48, .24, { color: p.secondaryColor }),
      object('scale-subject', p.primaryKind ?? 'earth', .5, .48, .094, { isHero: true, color: p.primaryColor }),
    ],
    textCues: [...title, ...text('scale-metric', p.primaryLabel, .46, .65, .081, {
      role: 'data-value', layoutPreset: 'editorial-metric', eyebrow: p.eyebrow, unitText: p.unitText,
      metric: p.toValue === undefined ? undefined : { from: p.fromValue ?? 0, to: p.toValue, format: 'vi-decimal', decimals: 1 },
    })],
  };
};

const planetOrbitExplanation: Recipe = (p, context) => {
  const { short, point, object, text, title } = layout(p, context);
  const radius = short * .235;
  const center = point(.49, .48);
  return {
    compositionFamily: 'journey-follow-path',
    cameraDirector: framing('parallax-drift'),
    objects: [
      object('orbit-guide', 'orbit-ring', .49, .48, .235, { color: p.secondaryColor }),
      object('orbit-primary', p.primaryKind ?? 'earth', .49, .48, .091, { color: p.primaryColor, isHero: true }),
      object('orbit-companion', p.secondaryKind ?? 'moon', .49, .48, .04, {
        orbit: { centerObjectId: 'orbit-primary', center, radiusX: radius, radiusY: radius * .46, startDeg: p.angleDeg ?? -50,
          angularSpeedDegPerSec: p.orbitSpeedDegPerSec ?? 32, trailLength: 14 },
        color: p.secondaryColor,
      }),
    ],
    textCues: [...title, ...text('orbit-label', p.secondaryLabel, .48, .64, .036, { role: 'scientific-label' })],
  };
};

const lightTravelComparison: Recipe = (p, context) => {
  const { frame, object, text, title } = layout(p, context);
  const distance = (id: string, y: number, end: number, arrival: number) => {
    const start = .22;
    return object(id, 'distance-track', (start + end) / 2, y, .098, {
      color: p.primaryColor,
      metadata: { lengthPx: Math.min(context.width * (end - start), 2400) },
      tracks: { emitProgress: [{ frame: 0, value: 0 }, { frame: frame(arrival), value: 1, easing: 'linear' }] },
    });
  };
  return {
    compositionFamily: 'side-by-side-comparison', cameraDirector: framing(),
    objects: [
      distance('light-short-path', .41, .48, .38), distance('light-long-path', .57, .77, .80),
      object('light-source-short', p.primaryKind ?? 'sun', .22, .41, .037, { color: p.primaryColor }),
      object('light-source-long', p.primaryKind ?? 'sun', .22, .57, .037, { color: p.primaryColor }),
      object('light-near-destination', p.secondaryKind ?? 'earth', .48, .41, .045, { color: p.secondaryColor }),
      object('light-destination', p.secondaryKind ?? 'earth', .77, .57, .059, { color: p.secondaryColor }),
    ],
    textCues: [...title, ...text('light-first', p.primaryLabel, .50, .36, .032),
      ...text('light-second', p.secondaryLabel, .50, .65, .032)],
  };
};

const planetaryCrossSection: Recipe = (p, context) => {
  const { object, frame, text, title } = layout(p, context);
  return {
    compositionFamily: 'scientific-cutaway', cameraDirector: framing(),
    objects: [
      object('section-body', p.primaryKind ?? 'earth', .49, .49, .228, {
        isHero: true, morphTargetKind: 'density-cutaway', color: p.primaryColor, secondaryColor: p.secondaryColor,
        metadata: { diagramValues: p.layerRadii, angleDeg: p.angleDeg },
        tracks: { morphProgress: [{ frame: frame(.13), value: 0 }, { frame: frame(.61), value: 1, easing: 'smoothstep' }] },
      }),
    ],
    textCues: [...title, ...text('section-label', p.primaryLabel, .47, .67, .039, { role: 'scientific-label' })],
  };
};

const forceVectorExplanation: Recipe = (p, context) => {
  const { object, short, text, title } = layout(p, context);
  return {
    compositionFamily: 'top-down-diagram', cameraDirector: framing(),
    objects: [
      object('force-field', 'spacetime-grid', .48, .50, .285, { color: p.secondaryColor, targetObjectId: 'force-source' }),
      object('force-source', p.primaryKind ?? 'earth', .43, .47, .106, { isHero: true, color: p.primaryColor }),
      object('force-vector', 'tangent-arrow', .52, .49, .095, {
        color: p.secondaryColor, metadata: { angleDeg: p.angleDeg ?? -23, lengthPx: short * .22 },
        motionLayers: [layer({ presetId: 'vector-flow-pulse' })],
      }),
    ],
    textCues: [...title, ...text('force-label', p.primaryLabel, .48, .67, .036, { role: 'scientific-label' })],
  };
};

const timeEvolution: Recipe = (p, context) => {
  const { object, short, frame, text, title } = layout(p, context);
  return {
    compositionFamily: 'cause-effect-transformation', cameraDirector: framing('parallax-drift'),
    objects: [
      object('evolution-subject', p.primaryKind ?? 'sun', .5, .47, .123, {
        morphTargetKind: p.secondaryKind ?? 'red-giant', color: p.primaryColor,
        tracks: { morphProgress: [{ frame: frame(.2), value: 0 }, { frame: frame(.82), value: 1, easing: 'smoothstep' }] },
      }),
      object('evolution-clock', 'clock-dial', .29, .62, .052, {
        metadata: { angleDeg: p.angleDeg ?? 360 },
        motionLayers: [layer({ presetId: 'counter-tick', endFrame: Math.max(1, frame(.82)) })],
      }),
    ],
    textCues: [...title, ...text('time-metric', p.primaryLabel, .57, .63, .061, {
      role: 'data-value', layoutPreset: 'rolling-counter', unitText: p.unitText,
      metric: p.toValue === undefined ? undefined : { from: p.fromValue ?? 0, to: p.toValue, format: 'integer', decimals: 0 },
      offset: { x: 0, y: short * .013 },
    })],
  };
};

function comparisonSubjects(p: RecipeParams, context: SceneRecipeContext, defaults: [MotionObjectKind, MotionObjectKind]) {
  const { object, title, text } = layout(p, context);
  const ratio = p.sizeRatio ?? 1;
  const objects = [
    object('comparison-first', p.primaryKind ?? defaults[0], .30, .48, .145 / Math.max(1, ratio), { color: p.primaryColor }),
    object('comparison-second', p.secondaryKind ?? defaults[1], .67, .48, .145 * Math.min(1, ratio), { color: p.secondaryColor }),
  ];
  const textCues = [...title, ...text('comparison-label-first', p.primaryLabel, .30, .62, .038, { role: 'scientific-label' }),
    ...text('comparison-label-second', p.secondaryLabel, .67, .62, .038, { role: 'scientific-label' })];
  return { objects, textCues };
}

const objectSizeComparison: Recipe = (p, context) => {
  const { object, short } = layout(p, context);
  const sizeRatio = p.sizeRatio ?? (p.primaryKind === undefined && p.secondaryKind === undefined ? 3.7 : 1);
  const { objects, textCues } = comparisonSubjects({ ...p, sizeRatio }, context, ['moon', 'earth']);
  return {
    compositionFamily: 'side-by-side-comparison', cameraDirector: framing('pullback-reveal'),
    objects: [...objects, object('comparison-ruler', 'scale-ruler', .49, .69, .1, {
      metadata: { rulerLengthPx: short * .57, rulerLabel: p.unitText },
    })],
    textCues,
  };
};

const scientificCauseEffect: Recipe = (p, context) => {
  const { object, frame } = layout(p, context);
  const { objects, textCues } = comparisonSubjects(p, context, ['sun', 'earth']);
  return {
    compositionFamily: 'cause-effect-transformation', cameraDirector: framing(),
    objects: [
      objects[0],
      { ...objects[1], motionLayers: [layer({ presetId: 'glow-breathing', startFrame: frame(.62), blendInFrames: 12 })] },
      object('effect-carrier', 'photon-stream', .34, .48, .093, {
        targetObjectId: 'comparison-second', color: p.primaryColor,
        tracks: { emitProgress: [{ frame: frame(.17), value: 0 }, { frame: frame(.66), value: 1, easing: 'linear' }] },
      }),
    ],
    textCues,
  };
};

const beforeAfterTransform: Recipe = (p, context) => {
  const { object, frame, text, title } = layout(p, context);
  const reveal = Math.max(1, frame(.46));
  const caption = { nonOverlappingGroup: 'transform-caption', role: 'scientific-label' as const };
  return {
    compositionFamily: 'cause-effect-transformation', cameraDirector: framing(),
    objects: [object('transform-subject', p.primaryKind ?? 'earth', .49, .48, .19, {
      isHero: true, color: p.primaryColor, secondaryColor: p.secondaryColor,
      morphTargetKind: p.secondaryKind ?? 'density-cutaway',
      tracks: { morphProgress: [{ frame: frame(.28), value: 0 }, { frame: frame(.70), value: 1, easing: 'smoothstep' }] },
    })],
    textCues: [...title, ...text('before', p.primaryLabel, .48, .66, .05, { ...caption, endFrame: reveal }),
      ...text('after', p.secondaryLabel, .48, .66, .05, { ...caption, startFrame: reveal })],
  };
};

const hypotheticalScenario: Recipe = (p, context) => {
  const { object } = layout(p, context);
  const { objects, textCues } = comparisonSubjects(p, context, ['marble', 'marble']);
  return {
    compositionFamily: 'split-screen-comparison', colorMood: 'mystery',
    cameraDirector: framing('parallax-drift'),
    objects: [
      object('hypothesis-water', 'water-tank', .48, .49, .27, {
        color: p.primaryColor, secondaryColor: p.secondaryColor,
        metadata: { diagramValues: [p.fillFraction ?? .65, p.densityRatio ?? .64] },
      }),
      object('hypothesis-inset', 'optical-inset', .72, .34, .078, {
        targetObjectId: 'hypothesis-water', accentColor: p.secondaryColor,
      }),
      ...objects.filter(({ id }) => (id === 'comparison-first' ? p.primaryKind : p.secondaryKind) !== undefined)
        .map((sample) => ({ ...sample, baseRadius: sample.baseRadius * .33 })),
    ],
    textCues,
  };
};

const mechanismDemonstration: Recipe = (p, context) => {
  const { object, frame, title, text, short } = layout(p, context);
  return {
    compositionFamily: 'scientific-cutaway', cameraDirector: framing(),
    objects: [
      object('mechanism-body', p.primaryKind ?? 'spacecraft', .47, .49, .205, { color: p.primaryColor, isHero: true }),
      object('mechanism-detail', 'optical-inset', .69, .36, .081, {
        targetObjectId: 'mechanism-body', accentColor: p.secondaryColor,
        motionLayers: [layer({ presetId: 'object-assemble', startFrame: frame(.19), params: { fromX: short * .085, fromY: -short * .10 } })],
      }),
      object('mechanism-output', p.secondaryKind ?? 'photon-stream', .30, .57, .061, {
        targetObjectId: 'mechanism-body', color: p.secondaryColor,
        motionLayers: [layer({ presetId: 'object-assemble', startFrame: frame(.37), params: { fromX: -short * .07, fromY: short * .065 } })],
      }),
    ],
    textCues: [...title, ...text('mechanism-label', p.primaryLabel, .46, .66, .038, { role: 'scientific-label' })],
  };
};

const mythVsFact: Recipe = (p, context) => {
  const { object, frame, title, text } = layout(p, context);
  const { objects } = comparisonSubjects(p, context, ['marble', 'earth']);
  const change = Math.max(1, frame(.46));
  const caption = { nonOverlappingGroup: 'myth-fact', role: 'educational-callout' as const };
  return {
    compositionFamily: 'split-screen-comparison',
    cameraTrack: [
      CameraKeyframeSchema.parse({ frame: 0, zoom: 1 }),
      CameraKeyframeSchema.parse({ frame: frame(.76), zoom: 1.10, easing: 'monotone' }),
    ],
    objects: [
      object('myth-fact-divider', 'split-panel', .49, .49, .36, { color: p.primaryColor, accentColor: p.secondaryColor,
        metadata: { orientation: 'vertical' } }),
      { ...objects[0], opacity: .63, exit: { type: 'shrink-out', startFrame: change, durationFrames: Math.max(1, frame(.19)) } },
      { ...objects[1], entrance: { type: 'spring-in', startFrame: change, durationFrames: Math.max(1, frame(.21)) } },
    ],
    textCues: [...title, ...text('myth', p.primaryLabel, .46, .65, .05, { ...caption, endFrame: change }),
      ...text('fact', p.secondaryLabel, .46, .65, .05, { ...caption, startFrame: change, accentColor: p.secondaryColor })],
  };
};

export const SCENE_RECIPES = {
  'scientific-scale-journey': scientificScaleJourney,
  'planet-orbit-explanation': planetOrbitExplanation,
  'light-travel-comparison': lightTravelComparison,
  'planetary-cross-section': planetaryCrossSection,
  'force-vector-explanation': forceVectorExplanation,
  'time-evolution': timeEvolution,
  'object-size-comparison': objectSizeComparison,
  'scientific-cause-effect': scientificCauseEffect,
  'before-after-transform': beforeAfterTransform,
  'hypothetical-scenario': hypotheticalScenario,
  'mechanism-demonstration': mechanismDemonstration,
  'myth-vs-fact': mythVsFact,
} as const satisfies Record<string, Recipe>;

export type SceneRecipeId = keyof typeof SCENE_RECIPES;

export function resolveSceneRecipe(id: SceneRecipeId, params: Record<string, unknown> = {},
  overrides: Partial<MotionSceneSpec> = {}, context: SceneRecipeContext = defaultContext): Partial<MotionSceneSpec> {
  const parsed = recipeParams.parse(params);
  const scene = SCENE_RECIPES[id](parsed, context);
  for (const field of parsed.omit ?? []) delete scene[field];
  return { ...scene, ...overrides };
}

const materializedRecipes = new WeakMap<MotionSceneSpec, Map<string, MotionSceneSpec>>();
const resolvedRecipes = new WeakSet<MotionSceneSpec>();

export function materializeMotionShot(shot: CompiledShot, context: SceneRecipeContext): CompiledShot {
  const scene = shot.motionScene;
  if (!scene?.recipeId || !Object.hasOwn(SCENE_RECIPES, scene.recipeId) || resolvedRecipes.has(scene)) return shot;
  const key = `${context.width}:${context.height}:${context.durationFrames}:${context.fps}`;
  const variants = materializedRecipes.get(scene) ?? new Map<string, MotionSceneSpec>();
  let resolved = variants.get(key);
  if (!resolved) {
    // The compiler materializes empty array defaults. The omit parameter can
    // still suppress individual recipe fields when expanding a compiled shot.
    const overrides = Object.fromEntries(Object.entries(scene)
      .filter(([, value]) => value !== undefined && (!Array.isArray(value) || value.length > 0)));
    resolved = {
      objects: [], cameraTrack: [], textCues: [], beats: [], motionEvents: [],
      ...resolveSceneRecipe(scene.recipeId as SceneRecipeId, scene.recipeParams, overrides, context),
    };
    variants.set(key, resolved);
    materializedRecipes.set(scene, variants);
    resolvedRecipes.add(resolved);
  }
  return { ...shot, motionScene: resolved };
}
