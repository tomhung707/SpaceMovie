// ORIGINAL-INTERNAL scene evaluation. Each evaluation owns its frame-local caches.
import type {
  MotionObjectSpec, MotionObjectTracks, MotionTheme, MotionTimelineSpec, MotionVec2, ParallaxLayer,
} from '../../../contracts/motion.schema.ts';
import type { CompiledShot, CompiledTimeline, ContactEvent } from '../../../contracts/timeline.schema.ts';
import type { MotionContactInput } from '../../../contracts/visual.types.ts';
import { applyAffine, evaluateCameraAcrossShots, invertAffinePoint, type Affine } from './camera.ts';
import { clamp, easingProgress, evaluatePathTrack, evaluateScalarTrack, orderedKeys, segmentProgress, smoothstep, decayingWobble } from './math.ts';

import { COLOR_MOOD_THEMES, compositionDefaults, resolveComposition } from './compositions.ts';
import { tomHungReleaseProgress, tomHungStateInterval } from './tomhung-rig.ts';
import { composeMotionLayers, type MotionVisualChannels } from './motion-library.ts';
import { materializeMotionShot } from './scene-recipes.ts';

export const defaultLayers: readonly ParallaxLayer[] = [
  { id: 'stars', depth: .16, opacity: 1 },
  { id: 'nebula', depth: .42, opacity: .9 },
  { id: 'world', depth: 1, opacity: 1 },
  { id: 'foreground', depth: 1.32, opacity: .85 },
];

export type EvaluatedObject = {
  spec: MotionObjectSpec;
  matrix: Affine;
  position: MotionVec2;
  depth: number;
  layer: ParallaxLayer;
  opacity: number;
  morphProgress: number;
  emitProgress: number;
  frame: number;
  seconds: number;
  motionFrame: number;
  visualChannels: MotionVisualChannels;
  travelAngleDeg?: number;
  trail: MotionVec2[];
};

type ObjectEntry = { spec: MotionObjectSpec; shared?: MotionObjectSpec; shot?: MotionObjectSpec };
const zero = { x: 0, y: 0 };
const isZero = (point: MotionVec2) => point.x === 0 && point.y === 0;

function patchObject(shared: MotionObjectSpec, shot: MotionObjectSpec): MotionObjectSpec {
  // Parsed contracts materialize omitted defaults. On shared IDs those defaults
  // inherit the shared values. Explicit zero/unit transforms can use constant tracks.
  const patch = Object.fromEntries(Object.entries(shot).filter(([, value]) => value !== undefined));
  const tracks = shared.tracks || shot.tracks ? { ...shared.tracks, ...shot.tracks } : undefined;
  if (tracks) {
    if (!isZero(shot.position) && !shot.tracks?.position) delete tracks.position;
    if (shot.rotationDeg !== 0 && !shot.tracks?.rotationDeg) delete tracks.rotationDeg;
    if (shot.scale !== 1 && !shot.tracks?.scale) delete tracks.scale;
    if (shot.opacity !== 1 && !shot.tracks?.opacity) delete tracks.opacity;
  }
  return {
    ...shared, ...patch, id: shared.id, kind: shot.kind,
    layerId: shot.layerId === 'world' ? shared.layerId : shot.layerId,
    position: isZero(shot.position) ? shared.position : shot.position,
    pivot: isZero(shot.pivot) ? shared.pivot : shot.pivot,
    anchor: isZero(shot.anchor) ? shared.anchor : shot.anchor,
    baseRadius: shot.baseRadius === 90 ? shared.baseRadius : shot.baseRadius,
    rotationDeg: shot.rotationDeg === 0 ? shared.rotationDeg : shot.rotationDeg,
    scale: shot.scale === 1 ? shared.scale : shot.scale,
    opacity: shot.opacity === 1 ? shared.opacity : shot.opacity,
    metadata: shared.metadata || shot.metadata ? { ...shared.metadata, ...shot.metadata } : undefined,
    tracks,
  };
}

function objectEntries(timeline: MotionTimelineSpec | undefined, shot: CompiledShot): Map<string, ObjectEntry> {
  const entries = new Map<string, ObjectEntry>();
  for (const shared of timeline?.sharedObjects ?? []) entries.set(shared.id, { spec: shared, shared });
  for (const local of shot.motionScene?.objects ?? []) {
    const shared = entries.get(local.id)?.shared;
    entries.set(local.id, { spec: shared ? patchObject(shared, local) : local, shared, shot: local });
  }
  return entries;
}

const identity: Affine = [1, 0, 0, 1, 0, 0];
function multiply([a, b, c, d, x, y]: Affine, [e, f, g, h, u, v]: Affine): Affine {
  return [a * e + c * f, b * e + d * f, a * g + c * h, b * g + d * h, a * u + c * v + x, b * u + d * v + y];
}

export const worldToObject = invertAffinePoint;

function objectMatrix(position: MotionVec2, spec: MotionObjectSpec, rotation: number, sx: number, sy: number): Affine {
  const angle = rotation * Math.PI / 180;
  const a = Math.cos(angle) * sx;
  const b = Math.sin(angle) * sx;
  const c = -Math.sin(angle) * sy;
  const d = Math.cos(angle) * sy;
  const px = spec.pivot.x + spec.anchor.x;
  const py = spec.pivot.y + spec.anchor.y;
  return [a, b, c, d, position.x + spec.pivot.x - a * px - c * py, position.y + spec.pivot.y - b * px - d * py];
}

function choreography(spec: MotionObjectSpec, entranceFrame: number, exitFrame: number) {
  let scale = 1;
  let opacity = 1;
  let y = 0;
  let morph = 0;
  const entrance = spec.entrance;
  if (entrance && entrance.type !== 'none') {
    const t = segmentProgress(entranceFrame, entrance.startFrame, entrance.startFrame + entrance.durationFrames);
    opacity *= smoothstep(t);
    if (entrance.type === 'spring-in') scale *= .62 + .38 * easingProgress(t, 'spring');
    if (entrance.type === 'fade-pop') scale *= .76 + .24 * easingProgress(t, 'back-out');
    if (entrance.type === 'slide-up') y += spec.baseRadius * .55 * (1 - easingProgress(t, 'ease-out'));
    if (entrance.type === 'morph-in') {
      scale *= .84 + .16 * t;
      morph = smoothstep(t);
    }
  }
  const exit = spec.exit;
  if (exit && exit.type !== 'none') {
    const t = smoothstep(segmentProgress(exitFrame, exit.startFrame, exit.startFrame + exit.durationFrames));
    opacity *= 1 - t;
    if (exit.type === 'shrink-out' || exit.type === 'fade-pop' || exit.type === 'spring-in') scale *= 1 - .8 * t;
    if (exit.type === 'slide-up') y -= spec.baseRadius * .55 * t;
    if (exit.type === 'morph-in') morph = Math.max(morph, t);
  }
  return { scale, opacity, y, morph };
}

function effectiveLayers(timeline: MotionTimelineSpec | undefined, shot: CompiledShot): Map<string, ParallaxLayer> {
  const layers = new Map((timeline?.layers.length ? timeline.layers : defaultLayers).map((layer) => [layer.id, layer]));
  for (const layer of shot.motionScene?.layers ?? []) layers.set(layer.id, layer);
  return layers;
}

function objectEvaluator(
  timeline: MotionTimelineSpec | undefined, shot: CompiledShot, localFrame: number, globalFrame: number, fps: number,
  width: number, height: number,
) {
  const entries = objectEntries(timeline, shot);
  const activeCreative = shot.motionScene?.creativeBeats?.find(({ startFrame, endFrame }) =>
    localFrame >= (startFrame ?? 0) && localFrame < (endFrame ?? shot.localDurationFrames));
  const family = shot.motionScene?.compositionFamily ?? activeCreative?.compositionFamily;
  const mood = shot.motionScene?.colorMood ?? activeCreative?.colorAndLighting;
  const composition = family && resolveComposition(family, width, height);
  if (composition) {
    const heroId = activeCreative?.heroObject ?? [...entries.values()].find(({ spec }) => spec.isHero && spec.kind !== 'tomhung-cosmic-v1')?.spec.id
      ?? [...entries.values()].find(({ spec }) => spec.kind !== 'tomhung-cosmic-v1' && spec.layerId === 'world')?.spec.id;
    let support = 0;
    for (const entry of entries.values()) {
      const { spec } = entry;
      if (spec.layerId === 'stars' || spec.layerId === 'nebula') continue;
      const role = spec.kind === 'tomhung-cosmic-v1' ? 'host' : spec.id === heroId ? 'hero' : 'support';
      entry.spec = compositionDefaults(spec, composition, role, role === 'support' && isZero(spec.position) && !spec.tracks?.position?.length
        ? support++ : 0);
    }
  }
  const layers = effectiveLayers(timeline, shot);
  const memo = new Map<string, Map<number, EvaluatedObject>>();
  const ancestry = new Set<string>();
  // Break all edges in parent cycles so resolution order cannot change a cycle's transforms.
  const cyclicParents = new Set<string>();
  for (const id of entries.keys()) {
    const chain = new Set<string>();
    let next: string | undefined = id;
    while (next && !chain.has(next)) {
      chain.add(next);
      next = entries.get(next)?.spec.parentId;
    }
    if (!next) continue;
    let inCycle = false;
    for (const link of chain) {
      inCycle ||= link === next;
      if (inCycle) cyclicParents.add(link);
    }
  }

  function resolve(id: string, frame: number): EvaluatedObject | undefined {
    const entry = entries.get(id);
    if (!entry || ancestry.has(id)) return undefined;
    const frames = memo.get(id) ?? new Map<number, EvaluatedObject>();
    const cached = frames.get(frame);
    if (cached) return cached;
    memo.set(id, frames);
    ancestry.add(id);
    const { spec } = entry;
    const absoluteFrame = globalFrame + frame - localFrame;
    const trackFrame = (track: keyof MotionObjectTracks) => entry.shot?.tracks?.[track] !== undefined || !entry.shared ? frame : absoluteFrame;
    const effectFrame = (effect: keyof MotionObjectSpec) => entry.shot?.[effect] !== undefined || !entry.shared ? frame : absoluteFrame;
    const scalar = (name: Exclude<keyof MotionObjectTracks, 'position'>, fallback: number) =>
      evaluateScalarTrack(spec.tracks?.[name], trackFrame(name), fallback);
    const parentId = cyclicParents.has(id) ? undefined : spec.parentId;
    const parent = parentId ? resolve(parentId, frame) : undefined;
    const parentMatrix = parent?.matrix ?? identity;
    const position = evaluatePathTrack(spec.tracks?.position, trackFrame('position'), spec.position);
    const movement = choreography(spec, effectFrame('entrance'), effectFrame('exit'));
    let x = position.x;
    let y = position.y + movement.y;
    const orbit = spec.orbit;
    if (orbit) {
      const orbitFrame = effectFrame('orbit');
      const travel = orbit.departAtFrame === undefined ? orbitFrame : Math.min(orbitFrame, orbit.departAtFrame);
      const orbitSample = frame + travel - orbitFrame;
      const angle = (orbit.startDeg + travel * orbit.angularSpeedDegPerSec / fps) * Math.PI / 180;
      const speed = orbit.angularSpeedDegPerSec * Math.PI / 180;
      const ry = orbit.radiusY ?? orbit.radiusX;
      const departureSeconds = (orbitFrame - travel) / fps;
      const centerTarget = orbit.centerObjectId ? resolve(orbit.centerObjectId, orbitSample) : undefined;
      const center = orbit.center ?? position;
      if (centerTarget || departureSeconds > 0) {
        const departureParent = parentId && orbitSample !== frame ? resolve(parentId, orbitSample)?.matrix : parentMatrix;
        const localAtDeparture = centerTarget
          ? worldToObject(departureParent ?? identity, centerTarget.position)
          : orbit.center ?? evaluatePathTrack(spec.tracks?.position, trackFrame('position') + orbitSample - frame, spec.position);
        const point = {
          x: localAtDeparture.x + orbit.radiusX * (Math.cos(angle) - departureSeconds * speed * Math.sin(angle)),
          y: localAtDeparture.y + ry * (Math.sin(angle) + departureSeconds * speed * Math.cos(angle)),
        };
        const world = applyAffine(departureParent ?? identity, point);
        const projected = worldToObject(parentMatrix, world);
        x = projected.x;
        y += projected.y - position.y;
      } else {
        x = center.x + orbit.radiusX * Math.cos(angle);
        y += center.y - position.y + ry * Math.sin(angle);
      }
    }
    const breathing = spec.breathing;
    const breath = breathing ? Math.sin(effectFrame('breathing') / fps * 2 * Math.PI / breathing.periodSec) * breathing.amplitude : 0;
    y += breath * spec.baseRadius * .24;
    const stretch = spec.squashStretch;
    const squash = stretch ? stretch.amount * decayingWobble(
      (effectFrame('squashStretch') - stretch.triggerFrame) / fps, stretch.omega, stretch.damping,
    ) : 0;
    const lag = spec.secondaryLag;
    if (lag) {
      const trigger = stretch?.triggerFrame ?? spec.entrance?.startFrame ?? spec.tracks?.position?.[0]?.frame ?? 0;
      y += lag.amplitudePx * decayingWobble((effectFrame('secondaryLag') - trigger) / fps, lag.frequencyHz * 2 * Math.PI, lag.damping);
    }
    const preservePhase = spec.persistMotionPhase ?? !!entry.shared;
    const layerFrame = preservePhase ? effectFrame('motionLayers') : frame;
    const motionFrame = preservePhase ? absoluteFrame : frame;
    const trackedId = spec.targetObjectId ?? orbit?.centerObjectId;
    const tracksTarget = spec.motionLayers?.some(({ presetId, enabled }) => enabled
      && (presetId === 'orbit-follow' || presetId === 'orbit-companion-track' || presetId === 'moon-tidal-lock'));
    const tracked = tracksTarget && trackedId ? resolve(trackedId, frame)?.position : undefined;
    const center = tracked ? worldToObject(parentMatrix, tracked) : orbit && (orbit.center ?? position);
    const localEvents = shot.motionScene?.motionEvents ?? [];
    const globalEvents = timeline?.globalEvents ?? [];
    const shotStart = absoluteFrame - frame;
    const motion = composeMotionLayers(spec.motionLayers, {
      frame: layerFrame, phaseFrame: motionFrame, fps, object: spec,
      durationFrames: entry.shared && !entry.shot?.motionLayers ? undefined : shot.localDurationFrames,
      targetOffset: center ? { x: center.x - x, y: center.y - y } : undefined,
      eventFrame: (event) => {
        const matches = (marker: typeof localEvents[number]) =>
          (!marker.objectId || marker.objectId === id) && [marker.id, marker.type, marker.characterEvent, marker.motionCategory].includes(event);
        const candidates = [
          ...localEvents.filter(matches).map((marker) => marker.frame + shotStart),
          ...globalEvents.filter(matches).map((marker) => marker.frame),
        ].filter((eventFrame) => eventFrame <= absoluteFrame);
        return candidates.length ? Math.max(...candidates) - (absoluteFrame - layerFrame) : undefined;
      },
    });
    const orbitCenter = spec.kind === 'moon' && orbit?.centerObjectId ? resolve(orbit.centerObjectId, frame)?.position : undefined;
    const lunarCenter = orbitCenter && worldToObject(parentMatrix, orbitCenter);
    if (spec.kind === 'moon' && orbit && lunarCenter && !spec.tracks?.rotationDeg?.length && motion.visualChannels.spinPhase === undefined) {
      motion.visualChannels.spinPhase = Math.atan2(lunarCenter.y - y, lunarCenter.x - x) / (2 * Math.PI);
    }
    const scale = scalar('scale', spec.scale) * movement.scale * (1 + breath);
    const sx = scale * scalar('scaleX', 1) * (1 + squash) * motion.scaleX;
    const sy = scale * scalar('scaleY', 1) / (1 + squash) * motion.scaleY;
    const matrix = multiply(parentMatrix, objectMatrix({ x: x + motion.dx, y: y + motion.dy }, spec,
      scalar('rotationDeg', spec.rotationDeg) + motion.rotationDeg, sx, sy));
    const layer = (spec.layerId === 'world' ? parent?.layer : undefined) ?? layers.get(spec.layerId)
      ?? { id: spec.layerId, depth: 1, opacity: 1 };
    const object: EvaluatedObject = {
      spec, matrix, layer, depth: layer.depth, position: applyAffine(matrix, zero),
      opacity: clamp(scalar('opacity', spec.opacity) * movement.opacity * motion.opacityMul) * (parent?.opacity ?? 1),
      morphProgress: clamp(scalar('morphProgress', Math.max(movement.morph, motion.visualChannels.morphProgress ?? 0))),
      emitProgress: clamp(scalar('emitProgress', 1)),
      frame: effectFrame(spec.kind === 'tomhung-cosmic-v1' ? 'tomhungStates' : 'probeStates'), seconds: absoluteFrame / fps,
      motionFrame, visualChannels: motion.visualChannels, trail: [],
    };
    ancestry.delete(id);
    frames.set(frame, object);
    return object;
  }

  return {
    resolve, composition, mood, activeCreative,
    fallbackTargetId: activeCreative?.focalTarget ?? [...entries.values()].find(({ spec }) => spec.isHero)?.spec.id
      ?? [...entries.values()].find(({ spec }) => spec.layerId === 'world')?.spec.id,
    layers: [...layers.values()],
    objects: (): EvaluatedObject[] => [...entries.keys()].map((id) => {
      const object = resolve(id, localFrame)!;
      const count = object.spec.orbit?.trailLength ?? 0;
      const firstFrame = entries.get(id)?.shared && !entries.get(id)?.shot?.orbit ? localFrame - globalFrame : 0;
      const trail = Array.from({ length: count }, (_, index) => localFrame - index - 1)
        .filter((frame) => frame >= firstFrame)
        .map((frame) => resolve(id, frame)!.position);
      let travelAngleDeg: number | undefined;
      if (object.spec.kind === 'comet' && object.spec.metadata?.tailAngleDeg === undefined) {
        const from = resolve(id, Math.max(firstFrame, localFrame - 1))!;
        const to = resolve(id, Math.min(shot.localDurationFrames - 1, localFrame + 1))!;
        const velocity = worldToObject(object.matrix, to.position);
        const previous = worldToObject(object.matrix, from.position);
        if (Math.hypot(velocity.x - previous.x, velocity.y - previous.y) > 1e-6) {
          travelAngleDeg = Math.atan2(velocity.y - previous.y, velocity.x - previous.x) * 180 / Math.PI;
        }
      }
      return { ...object, trail, travelAngleDeg };
    }),
  };
}

export function evaluateMotionScene(
  timeline: CompiledTimeline | undefined, shot: CompiledShot, localFrame: number, globalFrame: number,
  fps: number, width: number, height: number, options: { blendCameraOverlap?: boolean } = {},
) {
  const expand = (source: CompiledShot) => materializeMotionShot(source, { fps, width, height, durationFrames: source.localDurationFrames });
  shot = expand(shot);
  if (timeline?.shots.some((source) => source.motionScene?.recipeId)) timeline = {
    ...timeline, shots: timeline.shots.map(expand),
  };
  const graph = objectEvaluator(timeline?.motionTimeline, shot, localFrame, globalFrame, fps, width, height);
  const evaluators = new Map<string, ReturnType<typeof objectEvaluator>>([[shot.id, graph]]);
  const origin = { x: width / 2, y: height / 2 };
  const camera = evaluateCameraAcrossShots(timeline, shot, localFrame, globalFrame, origin, (id, source = shot, sampleFrame) => {
    let sourceGraph = evaluators.get(source.id);
    const sourceFrame = source.id === shot.id ? localFrame
      : clamp(globalFrame - source.globalStartFrame, 0, source.localDurationFrames - 1);
    if (!sourceGraph) {
      sourceGraph = objectEvaluator(timeline?.motionTimeline, source, sourceFrame, source.globalStartFrame + sourceFrame, fps, width, height);
      evaluators.set(source.id, sourceGraph);
    }
    if (sampleFrame !== undefined && sampleFrame !== sourceFrame) {
      const sample = objectEvaluator(timeline?.motionTimeline, source, sampleFrame, source.globalStartFrame + sampleFrame, fps, width, height);
      return sample.resolve(id, sampleFrame)?.position;
    }
    return sourceGraph.resolve(id, sourceFrame)?.position ?? graph.resolve(id, localFrame)?.position;
  }, { blendOverlap: options.blendCameraOverlap, fallbackTargetId: graph.fallbackTargetId });
  const layerOrder = new Map(graph.layers.map(({ id }, index) => [id, index]));
  const objectsOrdered = graph.objects().sort((a, b) =>
    (layerOrder.get(a.layer.id) ?? graph.layers.length) - (layerOrder.get(b.layer.id) ?? graph.layers.length));
  const activeBeats = (shot.motionScene?.beats ?? []).filter(({ startFrame, endFrame }) => localFrame >= startFrame && localFrame < endFrame);
  const events = [
    ...(timeline?.motionTimeline?.globalEvents ?? []).filter(({ frame }) => frame === globalFrame),
    ...(shot.motionScene?.motionEvents ?? []).filter(({ frame }) => frame === localFrame),
  ];
  const emittedEvents = [...new Map(events.map((event) =>
    [event.id ?? JSON.stringify([event.type, event.objectId, event.sfxAssetId]), event])).values()];
  return {
    camera, viewport: { width, height }, objectsMap: new Map(objectsOrdered.map((object) => [object.spec.id, object])),
    objectsOrdered, layers: graph.layers, activeBeats, emittedEvents, seconds: globalFrame / fps,
    composition: graph.composition, colorMood: graph.mood, focalTarget: graph.activeCreative?.focalTarget,
    theme: { ...timeline?.motionTimeline?.theme, ...(graph.mood && COLOR_MOOD_THEMES[graph.mood]), ...shot.motionScene?.theme } as Partial<MotionTheme>,
  };
}

export type EvaluatedMotionScene = ReturnType<typeof evaluateMotionScene>;

export function activeTomHungAttachment(object: EvaluatedObject, fps: number) {
  if (object.spec.kind !== 'tomhung-cosmic-v1') return undefined;
  const { state, previous } = tomHungStateInterval(object.spec.tomhungStates, object.frame);
  const release = tomHungReleaseProgress(state, object.frame, fps);
  const spec = state.handAttachment ?? (state.motion === 'release-object' ? previous?.handAttachment : undefined);
  return spec && release < 1 ? { spec, release } : undefined;
}

export function activeProbeState(spec: MotionObjectSpec, frame: number) {
  return orderedKeys(spec.probeStates ?? []).reverse().find((state) => state.frame <= frame);
}

export function extractMotionSceneEvents(_input: MotionContactInput): ContactEvent[] {
  // Semantic events, including explicit SFX overrides, belong to the timeline compiler.
  return [];
}
