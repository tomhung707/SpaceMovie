import { CameraDirectorSpecSchema, ObjectMotionLayerSchema,
  type CameraDirectorPreset, type ObjectMotionLayer } from '../../contracts/motion.schema.ts';
import { CompiledShotSchema } from '../../contracts/timeline.schema.ts';

export const motionLibraryKinds = [
  'earth', 'sun', 'moon', 'black-hole', 'galaxy', 'saturn', 'comet', 'nebula-flow', 'diagram-graph', 'clock-dial', 'tomhung-cosmic-v1',
] as const;
export type MotionLibraryKind = typeof motionLibraryKinds[number];
export const motionLibrarySlots = ['primary', 'secondary', 'environmental'] as const;
export const motionLibraryFrames = 180;
const defaults: Record<MotionLibraryKind, readonly [string, string]> = {
  earth: ['earth-axial-spin', 'cloud-band-drift'],
  sun: ['solar-corona-pulse', 'solar-plasma-shimmer'],
  moon: ['moon-phase-sweep', 'moon-libration-wobble'],
  'black-hole': ['accretion-disk-spin', 'infall-particle-spiral'],
  galaxy: ['galaxy-spiral-rotation', 'gentle-float'],
  saturn: ['saturn-ring-rotation', 'saturn-ring-shimmer'],
  comet: ['comet-tail-stream', 'gentle-float'],
  'nebula-flow': ['nebula-drift', 'gentle-float'],
  'diagram-graph': ['diagram-draw-on', ''],
  'clock-dial': ['counter-tick', ''],
  'tomhung-cosmic-v1': ['gentle-float', 'breathe-scale'],
};

export function defaultLibraryLayers(kind: MotionLibraryKind) {
  return motionLibrarySlots.map((slot, index) => {
    const id = index === 2 ? 'starfield-twinkle' : defaults[kind][index];
    return id ? ObjectMotionLayerSchema.parse({ presetId: id, slot }) : undefined;
  });
}

export function libraryCameraDirector(preset: CameraDirectorPreset) {
  const hasDestination = preset === 'focus-shift' || preset === 'match-position';
  return CameraDirectorSpecSchema.parse({
    preset, targetObjectId: 'subject',
    secondaryTargetObjectId: hasDestination ? 'focus-target' : undefined,
    intent: hasDestination ? 'compare' : 'reveal',
    justification: preset === 'camera-hold' ? 'Keep the framing steady while inspecting object motion.' : undefined,
  });
}

export function motionLibraryShot(
  kind: MotionLibraryKind, motionLayers: ObjectMotionLayer[], cameraDirector: ReturnType<typeof libraryCameraDirector>,
  width: number, height: number,
) {
  const fit = Math.min(width, height);
  const position = { x: width * .5, y: height * .48 };
  const destination = cameraDirector.secondaryTargetObjectId;
  const orbitTarget = motionLayers.some(({ presetId, enabled }) => enabled && presetId === 'orbit-companion-track') ? 'orbit-target' : undefined;
  const diagramPreset = motionLayers.find(({ presetId }) => ['wave-pulse-propagate', 'vector-flow-pulse', 'metric-bar-grow'].includes(presetId))?.presetId;
  const diagramKind = diagramPreset === 'wave-pulse-propagate' ? 'wave-pulse'
    : diagramPreset === 'vector-flow-pulse' ? 'vector-flow' : diagramPreset === 'metric-bar-grow' ? 'bar-chart' : 'line-graph';
  return CompiledShotSchema.parse({
    id: 'motion-library-preview', index: 0, localDurationFrames: motionLibraryFrames, globalStartFrame: 0,
    globalEndFrame: motionLibraryFrames, transitionIn: { type: 'cut', overlapFrames: 0 },
    background: 'room', character: 'guide-probe-v1', motion: 'idle', expression: 'neutral', camera: 'static',
    seed: 57, captions: [], contactEvents: [],
    motionScene: {
      cameraDirector,
      objects: [
        {
          id: 'subject', kind, isHero: true, position, baseRadius: fit * .21, motionLayers, targetObjectId: orbitTarget,
          metadata: kind === 'earth' ? { showCityLights: true, dayNightTerminatorDeg: -8 }
            : kind === 'diagram-graph' ? { diagramKind } : undefined,
          tomhungStates: kind === 'tomhung-cosmic-v1' ? [
            { frame: 0, motion: 'zero-gravity', lookAtObjectId: destination },
            { frame: 70, motion: 'surprise', lookAtObjectId: destination },
            { frame: 103, motion: 'present', gestureTargetObjectId: destination },
          ] : undefined,
        },
        ...(orbitTarget ? [{ id: orbitTarget, kind: 'marble', position, baseRadius: fit * .047 }] : []),
        ...(destination ? [{
          id: destination, kind: 'marble', position: { x: position.x + fit * .31, y: position.y - fit * .2 }, baseRadius: fit * .075,
        }] : []),
      ],
    },
  });
}
