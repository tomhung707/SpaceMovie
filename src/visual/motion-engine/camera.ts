// ORIGINAL-INTERNAL TypeScript. Affine parallax and log zoom concepts inspired
// by lemomo-ai/lemo-opuscar (MIT), styles/flat-space-explainer/demo/film.js.
import type { CameraKeyframe, MotionVec2 } from '../../../contracts/motion.schema.ts';
import type { CompiledShot, CompiledTimeline } from '../../../contracts/timeline.schema.ts';
import { evaluateCameraDirector, motivatedCamera } from './camera-presets.ts';
import { clamp, easeInOutCubic, easingProgress, keyInterval, lerp, logSpaceLerp, monotoneSpline, orderedKeys, segmentProgress, smoothstep } from './math.ts';

export type CameraState = MotionVec2 & { zoom: number; rotationDeg: number };
export type Affine = readonly [number, number, number, number, number, number];
type ResolveTarget = (id: string, sourceShot?: CompiledShot, localFrame?: number) => MotionVec2 | undefined;
type SceneCameraKey = CameraKeyframe & { sourceShot?: CompiledShot };

function normalizeCameraKey<T extends CameraKeyframe>(key: T, durationFrames?: number): T {
  return durationFrames === undefined || key.progress === undefined ? key
    : { ...key, frame: Math.round(key.progress * Math.max(1, durationFrames - 1)) };
}

export function mixCamera(a: CameraState, b: CameraState, t: number, zoomSpace: 'log' | 'linear' = 'log'): CameraState {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    zoom: clamp(zoomSpace === 'log' ? logSpaceLerp(a.zoom, b.zoom, t) : lerp(a.zoom, b.zoom, t), .05, 100),
    rotationDeg: lerp(a.rotationDeg, b.rotationDeg, t),
  };
}

export class CameraRig2D {
  private readonly track: SceneCameraKey[];
  private readonly origin: MotionVec2;

  constructor(track: readonly SceneCameraKey[], origin: MotionVec2 = { x: 0, y: 0 }, durationFrames?: number) {
    this.track = orderedKeys(track.map((key) => normalizeCameraKey(key, durationFrames)));
    this.origin = origin;
  }

  evaluate(frame: number, resolveTarget: ResolveTarget = () => undefined): CameraState {
    if (!this.track.length) return { ...this.origin, zoom: 1, rotationDeg: 0 };
    const resolve = (key: SceneCameraKey): CameraState => {
      const target = key.targetObjectId && resolveTarget(key.targetObjectId, key.sourceShot);
      const origin = key.sourceShot?.motionScene?.worldOrigin ?? this.origin;
      return {
        x: (target ? target.x : key.x ?? origin.x) + (key.targetOffset?.x ?? 0),
        y: (target ? target.y : key.y ?? origin.y) + (key.targetOffset?.y ?? 0),
        zoom: key.zoom,
        rotationDeg: key.rotationDeg,
      };
    };
    const [a, b] = keyInterval(this.track, frame);
    const start = resolve(a);
    if (a === b) return start;
    if (b.easing === 'monotone') {
      const resolved = this.track.map((key) => ({ frame: key.frame, camera: resolve(key) }));
      const at = (field: keyof CameraState, inLogSpace = false) => {
        const value = monotoneSpline(resolved.map(({ frame: atFrame, camera }) =>
          [atFrame, inLogSpace ? Math.log(camera[field]) : camera[field]]))(frame);
        return inLogSpace ? Math.exp(value) : value;
      };
      return { x: at('x'), y: at('y'), zoom: clamp(at('zoom', b.zoomSpace !== 'linear'), .05, 100), rotationDeg: at('rotationDeg') };
    }
    const t = easingProgress(segmentProgress(frame, a.frame, b.frame), b.easing, b.spring);
    return mixCamera(start, resolve(b), t, b.easing === 'log-zoom' ? 'log' : b.zoomSpace);
  }
}

// Shot-local keys share a global axis within a contiguous scene group.
export function evaluateCameraAcrossShots(
  timeline: CompiledTimeline | undefined, shot: CompiledShot, localFrame: number, globalFrame: number,
  origin: MotionVec2, resolveTarget: ResolveTarget, options: { blendOverlap?: boolean; fallbackTargetId?: string } = {},
): CameraState {
  const shots = timeline?.shots;
  const group = shot.motionScene?.sceneGroupId;
  const index = shots?.findIndex(({ id }) => id === shot.id) ?? -1;
  let members = [shot];
  if (group && shots && index >= 0) {
    let first = index;
    let last = index;
    while (first > 0 && shots[first - 1].motionScene?.sceneGroupId === group) first--;
    while (last < shots.length - 1 && shots[last + 1].motionScene?.sceneGroupId === group) last++;
    members = shots.slice(first, last + 1).map((member) => member.id === shot.id ? shot : member);
  }
  const globalKeys = (timeline?.motionTimeline?.cameraTrack ?? []).map((key) => normalizeCameraKey(key, timeline?.totalFrames));
  const localKeys = members.flatMap((member) => (member.motionScene?.cameraTrack ?? []).map((key) => ({
    ...key, frame: member.globalStartFrame + normalizeCameraKey(key, member.localDurationFrames).frame, sourceShot: member,
  })));
  const groupOrigin = members[0].motionScene?.worldOrigin ?? origin;
  const shotOrigin = shot.motionScene?.worldOrigin ?? origin;
  const authoredDirector = shot.motionScene?.cameraDirector;
  const fromTrack = globalKeys.length || shot.motionScene?.cameraTrack.length || (!authoredDirector && localKeys.length);
  const targetId = options.fallbackTargetId ?? shot.motionScene?.objects.find(({ isHero }) => isHero)?.id;
  const director = authoredDirector ?? motivatedCamera(shot.camera, targetId);
  const incoming = fromTrack ? new CameraRig2D([...globalKeys, ...localKeys], groupOrigin).evaluate(globalFrame, resolveTarget)
    : director ? evaluateCameraDirector(director, localFrame, shot.localDurationFrames, shotOrigin,
      (id, frame) => resolveTarget(id, shot, frame)) : { ...shotOrigin, zoom: 1, rotationDeg: 0 };
  const previous = shots?.[index - 1];
  const transitionType = shot.motionScene?.transition?.type ?? shot.transitionIn.type;
  const overlap = shot.motionScene?.transition?.overlapFrames || shot.transitionIn.overlapFrames;
  if (options.blendOverlap === false || !previous || group && previous.motionScene?.sceneGroupId === group
    || !['match-cut', 'camera-zoom', 'scale-handoff', 'morph', 'fade', 'zoom-through', 'match-position', 'focus-shift'].includes(transitionType)
    || localFrame < 0 || localFrame >= overlap || globalFrame >= previous.globalEndFrame) return incoming;
  const previousFrame = globalFrame - previous.globalStartFrame;
  const outgoing = evaluateCameraAcrossShots(timeline, previous, previousFrame, globalFrame,
    origin, (id, source = previous, frame) => resolveTarget(id, source, frame), { blendOverlap: false });
  const progress = segmentProgress(localFrame + 1, 0, overlap + 1);
  return mixCamera(outgoing, incoming, transitionType === 'camera-zoom' ? easeInOutCubic(progress) : smoothstep(progress));
}

export function applyAffine(matrix: Affine, point: MotionVec2): MotionVec2 {
  const [a, b, c, d, x, y] = matrix;
  return { x: a * point.x + c * point.y + x, y: b * point.x + d * point.y + y };
}

export function invertAffinePoint([a, b, c, d, x, y]: Affine, point: MotionVec2): MotionVec2 {
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) return { x: 0, y: 0 };
  const dx = point.x - x;
  const dy = point.y - y;
  return { x: (d * dx - c * dy) / det, y: (-b * dx + a * dy) / det };
}

export function screenToWorld(cam: CameraState, screen: MotionVec2, depth: number, width: number, height: number): MotionVec2 {
  return invertAffinePoint(layerTransform(cam, depth, width, height), screen);
}

export const svgMatrix = (matrix: Affine): string => `matrix(${matrix.join(' ')})`;

export function layerTransform(cam: CameraState, depth: number, viewportWidth: number, viewportHeight: number): Affine {
  const cx = viewportWidth / 2;
  const cy = viewportHeight / 2;
  const focusX = lerp(cx, cam.x, depth);
  const focusY = lerp(cy, cam.y, depth);
  const zoom = Math.pow(cam.zoom, depth);
  const radians = cam.rotationDeg * depth * Math.PI / 180;
  const cosine = zoom * Math.cos(radians);
  const sine = zoom * Math.sin(radians);
  return [cosine, -sine, sine, cosine, cx - cosine * focusX - sine * focusY, cy + sine * focusX - cosine * focusY];
}

export function worldToScreen(cam: CameraState, worldPt: MotionVec2, depth: number, width: number, height: number): MotionVec2 {
  return applyAffine(layerTransform(cam, depth, width, height), worldPt);
}
