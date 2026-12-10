import type {
  MotionLoopMode, MotionObjectSpec, MotionPresetMetadata, MotionVec2, ObjectMotionLayer,
} from '../../../contracts/motion.schema.ts';
import { clamp, easingProgress, seededValueNoise, smoothstep } from './math.ts';

export type MotionVisualChannels = Partial<Record<
  'spinPhase' | 'cloudPhase' | 'pulse' | 'glow' | 'flare' | 'bendStrength' | 'stretch' | 'drawProgress' | 'trailEmit'
  | 'counterProgress' | 'halo' | 'morphProgress', number
>>;

export type MotionLayerContext = {
  frame: number;
  fps: number;
  phaseFrame?: number;
  durationFrames?: number;
  object?: MotionObjectSpec;
  targetOffset?: MotionVec2;
  eventFrame?: (event: string) => number | undefined;
};

type MotionDelta = { dx: number; dy: number; scaleX: number; scaleY: number; rotationDeg: number; opacityMul: number };
type MotionResult = MotionDelta & { visualChannels: MotionVisualChannels };
type PresetSample = {
  phase: number; wave: number; pulse: number; progress: number; noise: number;
  param: (key: string) => number; targetOffset?: MotionVec2;
};
type PresetEffect = Partial<MotionDelta> & { visualChannels?: MotionVisualChannels };

const revolution = 2 * Math.PI;
const identityMotion = (): MotionResult => ({ dx: 0, dy: 0, scaleX: 1, scaleY: 1, rotationDeg: 0, opacityMul: 1, visualChannels: {} });
const channel = (key: keyof MotionVisualChannels, value: number): PresetEffect => ({ visualChannels: { [key]: value } });

function preset(
  id: string, category: MotionPresetMetadata['category'], compatibleKinds: string[], loopMode: MotionLoopMode,
  semanticPurpose: string, effect: (sample: PresetSample) => PresetEffect, options: Partial<MotionPresetMetadata> = {},
) {
  const metadata: MotionPresetMetadata = {
    id, version: '1.0.0', category, compatibleKinds, loopMode, semanticPurpose,
    defaultParams: {}, defaultDurationFrames: 90, easing: 'linear', amplitude: 1, seed: 11, phaseOffset: 0,
    startEndBehavior: loopMode === 'one-shot' ? 'hold-end' : loopMode === 'event-triggered' ? 'decay' : 'seamless',
    resourceCost: 'low', scientificFidelity: 'stylized-accurate', ...options,
  };
  return { metadata, effect };
}

const anyKind = ['*'];
const originalCandidate = { registryStatus: 'candidate', provenance: 'ORIGINAL-INTERNAL', cameraCompatible: true } as const;
const entries = [
  preset('earth-axial-spin', 'celestial', ['earth'], 'continuous', 'Carry continents and surface markers around Earth.',
    ({ phase, param }) => channel('spinPhase', phase * param('direction')), { defaultDurationFrames: 240, defaultParams: { direction: 1 } }),
  preset('cloud-band-drift', 'atmospheric', ['earth'], 'continuous', 'Move cloud bands independently of the surface.',
    ({ phase }) => channel('cloudPhase', phase), { defaultDurationFrames: 320 }),
  preset('day-night-terminator-sweep', 'lighting', ['earth'], 'ping-pong', 'Shift the visible day-night boundary.',
    ({ wave }) => channel('bendStrength', wave), { defaultDurationFrames: 200 }),
  preset('solar-corona-pulse', 'energy', ['sun'], 'continuous', 'Breathe the corona and flare brightness.',
    ({ pulse, phase }) => ({ visualChannels: { pulse, flare: pulse ** 2, spinPhase: phase } }), { defaultDurationFrames: 180 }),
  preset('solar-plasma-shimmer', 'energy', ['sun'], 'procedural', 'Animate streams of plasma across the photosphere.',
    ({ phase, noise }) => ({ visualChannels: { cloudPhase: phase, glow: noise } }), { defaultDurationFrames: 200 }),
  preset('starfield-twinkle', 'environmental', anyKind, 'procedural', 'Vary background star brightness.',
    ({ noise }) => channel('glow', noise)),
  preset('moon-tidal-lock', 'orbital', ['moon'], 'track-following', 'Keep the same lunar face toward its orbital parent.',
    ({ targetOffset }) => channel('spinPhase', targetOffset
      ? Math.atan2(targetOffset.y, targetOffset.x) / revolution : 0), { scientificFidelity: 'physically-grounded' }),
  preset('moon-phase-sweep', 'lighting', ['moon'], 'continuous', 'Carry the lunar shadow through a phase cycle.',
    ({ phase }) => channel('cloudPhase', phase), { defaultDurationFrames: 240 }),
  preset('moon-libration-wobble', 'celestial', ['moon'], 'ping-pong', 'Show a small oscillation of the visible lunar face.',
    ({ wave }) => ({ rotationDeg: wave * 4, visualChannels: { bendStrength: wave } })),
  preset('accretion-disk-spin', 'gravitational', ['black-hole'], 'continuous', 'Rotate the luminous accretion streaks.',
    ({ phase }) => channel('spinPhase', phase), { defaultDurationFrames: 140 }),
  preset('infall-particle-spiral', 'gravitational', ['black-hole'], 'continuous', 'Trace matter spiraling inward.',
    ({ phase }) => channel('trailEmit', phase), { defaultDurationFrames: 100 }),
  preset('gravitational-lensing-shimmer', 'gravitational', ['black-hole'], 'procedural', 'Vary the brightness of the lensing ring.',
    ({ pulse, noise }) => ({ visualChannels: { glow: noise, pulse } })),
  preset('tidal-stretch', 'interaction', ['black-hole', 'asteroid', 'human-silhouette'], 'one-shot', 'Demonstrate deformation under a gravity gradient.',
    ({ progress }) => ({ scaleX: 1 / (1 + .28 * progress), scaleY: 1 + .45 * progress, visualChannels: { stretch: progress } }),
    { easing: 'smoothstep', scientificFidelity: 'illustrative-schematic' }),
  preset('galaxy-spiral-rotation', 'celestial', ['galaxy'], 'continuous', 'Rotate inner and outer spiral material at different rates.',
    ({ phase }) => channel('spinPhase', phase), { defaultDurationFrames: 500 }),
  preset('saturn-ring-rotation', 'orbital', ['saturn'], 'continuous', 'Circulate debris around the ring plane.',
    ({ phase }) => channel('spinPhase', phase), { defaultDurationFrames: 220 }),
  preset('saturn-ring-shimmer', 'lighting', ['saturn'], 'procedural', 'Vary reflected highlights along the rings.',
    ({ noise }) => channel('glow', noise)),
  preset('asteroid-tumble', 'celestial', ['asteroid'], 'continuous', 'Turn an irregular rock through space.',
    ({ phase, wave }) => ({ rotationDeg: phase * 360, scaleX: 1 + .12 * wave }), { defaultDurationFrames: 200 }),
  preset('comet-tail-stream', 'energy', ['comet'], 'continuous', 'Stream dust and ions away from the nucleus.',
    ({ phase }) => channel('trailEmit', phase), { defaultDurationFrames: 75 }),
  preset('nebula-drift', 'environmental', ['nebula-flow'], 'procedural', 'Drift illuminated gas and dust at separate depths.',
    ({ phase, wave, noise }) => ({ dx: wave * 10, visualChannels: { cloudPhase: phase, glow: noise } }),
    { defaultDurationFrames: 360, scientificFidelity: 'decorative-ambient' }),
  preset('diagram-draw-on', 'diagram', ['diagram-graph'], 'one-shot', 'Reveal a graph trace progressively.',
    ({ progress }) => channel('drawProgress', progress), { defaultDurationFrames: 45, easing: 'smoothstep' }),
  preset('wave-pulse-propagate', 'diagram', ['diagram-graph', 'gravity-wave-ring'], 'continuous', 'Move a crest or pulse through a diagram.',
    ({ phase, pulse }) => ({ visualChannels: { spinPhase: phase, pulse } })),
  preset('vector-flow-pulse', 'diagram', ['diagram-graph', 'tangent-arrow'], 'continuous', 'Send a highlight along a vector direction.',
    ({ phase, pulse }) => ({ visualChannels: { trailEmit: phase, pulse } })),
  preset('metric-bar-grow', 'diagram', ['diagram-graph'], 'one-shot', 'Grow columns from their common baseline.',
    ({ progress }) => channel('drawProgress', progress), { defaultDurationFrames: 42, easing: 'ease-out' }),
  preset('gentle-float', 'secondary', anyKind, 'continuous', 'Add low-amplitude zero-gravity drift.',
    ({ phase, wave, param }) => ({ dx: (1 - Math.cos(phase * revolution)) * param('distancePx') * .25, dy: wave * param('distancePx') }),
    { defaultParams: { distancePx: 12 } }),
  preset('breathe-scale', 'character', anyKind, 'continuous', 'Give a subject a gentle breathing rhythm.',
    ({ wave }) => ({ scaleX: 1 + wave * .028, scaleY: 1 + wave * .045 })),
  preset('orbit-follow', 'orbital', anyKind, 'track-following', 'Add an elliptical offset around an authored center.',
    ({ phase, wave, param, targetOffset }) => ({
      dx: (targetOffset?.x ?? 0) + Math.cos(phase * revolution) * param('radiusX'),
      dy: (targetOffset?.y ?? 0) + wave * param('radiusY'),
    }), { defaultParams: { radiusX: 42, radiusY: 24 } }),
  preset('squash-pop', 'interaction', anyKind, 'event-triggered', 'Compress and rebound on contact or reveal.',
    ({ progress }) => {
      const squash = Math.sin(progress * revolution) * (1 - progress) ** 2 * .22;
      return { scaleX: 1 + squash, scaleY: 1 / (1 + squash) };
    }, { defaultDurationFrames: 22 }),
  preset('pendulum-sway', 'secondary', anyKind, 'ping-pong', 'Add a slow weight shift around the pivot.',
    ({ wave }) => ({ rotationDeg: wave * 7 })),
  preset('discovery-anticipation', 'character', ['tomhung-cosmic-v1', 'guide-probe-v1'], 'one-shot', 'Coil, rise, and settle during a discovery beat.',
    ({ progress }) => {
      const bounce = Math.sin(progress * revolution) * (1 - progress);
      return { dy: 20 * bounce, scaleY: 1 - .13 * bounce, scaleX: 1 + .1 * bounce, opacityMul: .86 + .14 * smoothstep(progress) };
    }, { defaultDurationFrames: 46, easing: 'smoothstep' }),
  preset('elastic-settle', 'secondary', anyKind, 'one-shot', 'Settle a soft arrival with a decaying elastic rebound.',
    ({ progress, param }) => {
      const stretch = Math.sin(progress * revolution * 2) * (1 - progress) ** 3 * param('stretch');
      return { scaleX: 1 + stretch, scaleY: 1 - stretch, dy: -stretch * param('liftPx') };
    }, { ...originalCandidate, defaultDurationFrames: 32, defaultParams: { stretch: .25, liftPx: 30 },
      usageExample: 'Start on the frame a diagram object arrives.' }),
  preset('glow-breathing', 'lighting', anyKind, 'continuous', 'Raise and lower an emphasis halo around a subject.',
    ({ pulse, param }) => channel('halo', (.25 + .75 * pulse) * param('intensity')),
    { ...originalCandidate, defaultDurationFrames: 100, defaultParams: { intensity: .8 },
      usageExample: 'Add a low-weight secondary layer to a newly revealed subject.' }),
  preset('orbit-companion-track', 'orbital', anyKind, 'track-following', 'Track a subject at a configurable elliptical offset.',
    ({ phase, wave, param, targetOffset }) => ({
      dx: (targetOffset?.x ?? 0) + Math.cos(phase * revolution) * param('radiusX'),
      dy: (targetOffset?.y ?? 0) + wave * param('radiusY'),
    }), { ...originalCandidate, defaultDurationFrames: 160, defaultParams: { radiusX: 155, radiusY: 74 },
      usageExample: 'Set targetObjectId to the object that the companion should follow.' }),
  preset('scale-morph', 'interaction', anyKind, 'one-shot', 'Change a subject’s apparent size by a configurable ratio.',
    ({ progress, param }) => {
      const scale = clamp(param('ratio'), .05, 20) ** progress;
      return { scaleX: scale, scaleY: scale, visualChannels: { morphProgress: progress } };
    }, { ...originalCandidate, defaultDurationFrames: 60, defaultParams: { ratio: 1.75 }, easing: 'smoothstep',
      usageExample: 'Use ratio below one for shrinkage, or above one for growth.' }),
  preset('object-assemble', 'interaction', anyKind, 'one-shot', 'Bring diagram parts in from independent offsets.',
    ({ progress, param }) => ({
      dx: (1 - progress) * param('fromX'), dy: (1 - progress) * param('fromY'),
      rotationDeg: (1 - progress) * param('fromRotation'), opacityMul: progress,
    }), { ...originalCandidate, defaultDurationFrames: 35, defaultParams: { fromX: -105, fromY: 70, fromRotation: -14 },
      easing: 'smoothstep', usageExample: 'Stagger startFrame on adjacent parts and give each part its own fromX and fromY.' }),
  preset('comparison-shift', 'diagram', anyKind, 'one-shot', 'Move a comparison subject into its result position.',
    ({ progress, param }) => ({ dx: progress * param('distanceX'), dy: progress * param('distanceY') }),
    { ...originalCandidate, defaultDurationFrames: 45, defaultParams: { distanceX: 100, distanceY: 0 }, easing: 'smoothstep',
      usageExample: 'Move two objects in opposite directions using signed distanceX values.' }),
  preset('density-buoyancy-bob', 'secondary', anyKind, 'continuous', 'Show a floating sample settling around a waterline.',
    ({ phase, wave, param }) => ({ dy: wave * param('heightPx'), rotationDeg: Math.cos(phase * revolution) * param('tiltDeg') }),
    { ...originalCandidate, defaultDurationFrames: 92, defaultParams: { heightPx: 10, tiltDeg: 3 },
      usageExample: 'Place the sample at its resting waterline and layer in a subtle bob.' }),
  preset('counter-tick', 'diagram', ['clock-dial'], 'one-shot', 'Step a clock hand through discrete divisions and hold the endpoint.',
    ({ progress, param }) => {
      const steps = Math.max(1, Math.round(param('steps')));
      return channel('counterProgress', Math.floor(progress * steps) / steps);
    }, { ...originalCandidate, defaultDurationFrames: 72, defaultParams: { steps: 12 },
      usageExample: 'Add to clock-dial, set steps to match the face, and author the sweep in metadata.angleDeg.' }),
];

const presets = new Map(entries.map((entry) => [entry.metadata.id, entry]));
export const MOTION_PRESET_REGISTRY: Readonly<Record<string, MotionPresetMetadata>> =
  Object.freeze(Object.fromEntries(entries.map(({ metadata }) => [metadata.id, metadata])));

export function getMotionPreset(id: string): MotionPresetMetadata | undefined {
  return presets.get(id)?.metadata;
}

export function listMotionPresets(filter: {
  category?: MotionPresetMetadata['category']; kind?: string; loopMode?: MotionLoopMode;
} = {}): MotionPresetMetadata[] {
  return entries.map(({ metadata }) => metadata).filter((item) =>
    (!filter.category || item.category === filter.category) && (!filter.loopMode || item.loopMode === filter.loopMode)
    && (!filter.kind || item.compatibleKinds.includes(filter.kind) || item.compatibleKinds.includes('*')));
}

export function evaluateMotionLayer(layer: ObjectMotionLayer, ctx: MotionLayerContext): MotionResult {
  const entry = presets.get(layer.presetId);
  if (!entry || !layer.enabled) return identityMotion();
  const { metadata, effect } = entry;
  const mode = layer.loopMode ?? metadata.loopMode;
  const start = layer.startFrame ?? 0;
  const trigger = mode === 'event-triggered' && layer.triggerEvent ? ctx.eventFrame?.(layer.triggerEvent) : start;
  if (trigger === undefined || ctx.frame < Math.max(start, trigger) || ctx.frame > (layer.endFrame ?? Infinity)) return identityMotion();

  const authored = ctx.object?.metadata;
  const authoredDuration = metadata.id === 'diagram-draw-on' || metadata.id === 'metric-bar-grow' ? authored?.drawOnDurationFrames : undefined;
  const duration = Math.max(1, layer.endFrame === undefined
    ? authoredDuration ?? metadata.defaultDurationFrames * ctx.fps / 30 : layer.endFrame - start);
  const finite = mode === 'one-shot' || mode === 'event-triggered';
  const elapsed = (finite ? ctx.frame : ctx.phaseFrame ?? ctx.frame) - trigger;
  const turnsPerSecond = metadata.id === 'earth-axial-spin' && authored?.axialRotationDegPerSec !== undefined
    ? authored.axialRotationDegPerSec / 360
    : metadata.id === 'cloud-band-drift' && authored?.cloudDriftSpeed !== undefined ? authored.cloudDriftSpeed / 100
      : metadata.id === 'accretion-disk-spin' ? authored?.diskSpinSpeed : undefined;
  const phaseRate = !finite && layer.endFrame === undefined && turnsPerSecond !== undefined ? turnsPerSecond / ctx.fps : 1 / duration;
  const rawPhase = elapsed * layer.speed * phaseRate + metadata.phaseOffset + layer.phaseOffset;
  const ease = (value: number) => easingProgress(value, layer.easing ?? metadata.easing);
  const fraction = rawPhase - Math.floor(rawPhase);
  const phase = finite ? ease(clamp(rawPhase)) : mode === 'ping-pong'
    ? ease(1 - Math.abs(1 - (rawPhase - 2 * Math.floor(rawPhase / 2))))
    : Math.floor(rawPhase) + ease(fraction);
  const radians = phase * (mode === 'ping-pong' ? Math.PI : revolution);
  const wave = mode === 'ping-pong' ? -Math.cos(radians) : Math.sin(radians);
  const param = (key: string) => {
    const value = layer.params?.[key] ?? metadata.defaultParams[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  };
  const sampled = effect({ phase, progress: clamp(phase), wave, pulse: .5 + .5 * wave,
    noise: seededValueNoise(phase * 4, layer.seed ?? metadata.seed), param, targetOffset: ctx.targetOffset });
  const fadeIn = layer.blendInFrames ? smoothstep(clamp((ctx.frame - Math.max(start, trigger)) / layer.blendInFrames)) : 1;
  const end = layer.endFrame ?? (ctx.durationFrames === undefined ? undefined : ctx.durationFrames - 1);
  const fadeOut = layer.blendOutFrames && end !== undefined ? smoothstep(clamp((end - ctx.frame) / layer.blendOutFrames)) : 1;
  const weight = layer.weight * layer.amplitude * metadata.amplitude * fadeIn * fadeOut;
  if (weight === 0) return identityMotion();
  const visualChannels: MotionVisualChannels = {};
  for (const [key, value] of Object.entries(sampled.visualChannels ?? {})) {
    visualChannels[key as keyof MotionVisualChannels] = value * weight;
  }
  return {
    dx: (sampled.dx ?? 0) * weight, dy: (sampled.dy ?? 0) * weight, rotationDeg: (sampled.rotationDeg ?? 0) * weight,
    scaleX: Math.max(.01, 1 + ((sampled.scaleX ?? 1) - 1) * weight),
    scaleY: Math.max(.01, 1 + ((sampled.scaleY ?? 1) - 1) * weight),
    opacityMul: Math.max(0, 1 + ((sampled.opacityMul ?? 1) - 1) * weight), visualChannels,
  };
}

export function composeMotionLayers(layers: readonly ObjectMotionLayer[] | undefined, ctx: MotionLayerContext): MotionResult {
  const result = identityMotion();
  for (const layer of layers ?? []) {
    const delta = evaluateMotionLayer(layer, ctx);
    result.dx += delta.dx;
    result.dy += delta.dy;
    result.rotationDeg += delta.rotationDeg;
    result.scaleX *= delta.scaleX;
    result.scaleY *= delta.scaleY;
    result.opacityMul *= delta.opacityMul;
    for (const key of Object.keys(delta.visualChannels) as (keyof MotionVisualChannels)[]) {
      result.visualChannels[key] = (result.visualChannels[key] ?? 0) + delta.visualChannels[key]!;
    }
  }
  return result;
}
