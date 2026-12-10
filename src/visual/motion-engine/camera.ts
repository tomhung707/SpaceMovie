// ORIGINAL-INTERNAL TypeScript. Affine parallax and log zoom concepts inspired
// by lemomo-ai/lemo-opuscar (MIT), styles/flat-space-explainer/demo/film.js.
import type { CameraKeyframe, MotionVec2 } from '../../../contracts/motion.schema.ts';
import type { CompiledShot, CompiledTimeline } from '../../../contracts/timeline.schema.ts';
import { evaluateCameraDirector, motivatedCamera } from './camera-presets.ts';
import {
  clamp, clampCameraZoom, easeInOutCubic, easingProgress, keyInterval, lerp, logSpaceLerp, monotoneSpline,
  orderedKeys, overshootSettle, segmentProgress, smoothstep, smootherstep,
} from './math.ts';

export type CameraState = MotionVec2 & { zoom: number; rotationDeg: number };
export type Affine = readonly [number, number, number, number, number, number];
type ResolveTarget = (id: string, sourceShot?: CompiledShot, localFrame?: number) => MotionVec2 | undefined;
type SceneCameraKey = CameraKeyframe & { sourceShot?: CompiledShot };

const keyZoomSpace = (key: CameraKeyframe) => key.easing === 'log-zoom' ? 'log' : key.zoomSpace;
const keyZoom = (key: CameraKeyframe) => clampCameraZoom(key.zoom, keyZoomSpace(key));

function groupZoomSpace(from: CameraKeyframe, to: CameraKeyframe) {
  const zoom = keyZoom(from);
  // A linear section must leave an extreme preceding key continuously.
  return zoom !== clampCameraZoom(zoom, 'linear') ? 'log' : keyZoomSpace(to);
}

function normalizeCameraKey<T extends CameraKeyframe>(key: T, durationFrames?: number): T {
  return durationFrames === undefined || key.progress === undefined ? key
    : { ...key, frame: Math.round(key.progress * Math.max(1, durationFrames - 1)) };
}

export function mixCamera(a: CameraState, b: CameraState, t: number, zoomSpace: 'log' | 'linear' = 'log'): CameraState {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    zoom: clampCameraZoom(zoomSpace === 'log'
      ? logSpaceLerp(clampCameraZoom(a.zoom, 'log'), clampCameraZoom(b.zoom, 'log'), t)
      : lerp(a.zoom, b.zoom, t), zoomSpace),
    rotationDeg: lerp(a.rotationDeg, b.rotationDeg, t),
  };
}

export class CameraRig2D {
  private readonly track: SceneCameraKey[];
  private readonly origin: MotionVec2;
  private readonly continuous: boolean;

  constructor(track: readonly SceneCameraKey[], origin: MotionVec2 = { x: 0, y: 0 }, durationFrames?: number,
    continuous = false) {
    this.track = orderedKeys(track.map((key) => normalizeCameraKey(key, durationFrames)));
    this.origin = origin;
    this.continuous = continuous;
  }

  evaluate(frame: number, resolveTarget: ResolveTarget = () => undefined): CameraState {
    if (!this.track.length) return { ...this.origin, zoom: 1, rotationDeg: 0 };
    const resolve = (key: SceneCameraKey): CameraState => {
      const sampleFrame = this.continuous || key.intentionalHoldReason?.trim()
        ? key.frame - (key.sourceShot?.globalStartFrame ?? 0) : undefined;
      const target = key.targetObjectId && resolveTarget(key.targetObjectId, key.sourceShot, sampleFrame);
      const origin = key.sourceShot?.motionScene?.worldOrigin ?? this.origin;
      return {
        x: (target ? target.x : key.x ?? origin.x) + (key.targetOffset?.x ?? 0),
        y: (target ? target.y : key.y ?? origin.y) + (key.targetOffset?.y ?? 0),
        zoom: keyZoom(key),
        rotationDeg: key.rotationDeg,
      };
    };
    const [a, b] = keyInterval(this.track, frame);
    const start = resolve(a);
    if (a === b) return start;
    const zoomSpace = this.continuous ? groupZoomSpace(a, b) : keyZoomSpace(b);
    const progress = segmentProgress(frame, a.frame, b.frame);
    if (b.settleOvershoot) return mixCamera(start, resolve(b), overshootSettle(progress, b.settleOvershoot), zoomSpace);
    if (this.continuous) {
      const keys = this.track;
      const span = b.frame - a.frame;
      const i = keys.indexOf(a);
      const left = keys[i - 1];
      const right = keys[i + 2];
      const end = resolve(b);
      const before = left && resolve(left);
      const after = right && resolve(right);
      const interpolate = (field: keyof CameraState) => {
        const log = field === 'zoom' && zoomSpace === 'log';
        const value = (camera: CameraState) => log ? Math.log(camera.zoom) : camera[field];
        const from = value(start);
        const to = value(end);
        const delta = (to - from) / span;
        // Use the same bounded tangent from either side, with zero acceleration at each key.
        const tangent = (first: number, second: number) => first * second > 0
          ? 2 / (1 / first + 1 / second) : 0;
        const canJoin = (key: SceneCameraKey, next: SceneCameraKey) =>
          !key.intentionalHoldReason?.trim() && !next.intentionalHoldReason?.trim() && !key.settleOvershoot && !next.settleOvershoot;
        const v0 = left && before && canJoin(a, b) && (field !== 'zoom' || groupZoomSpace(left, a) === zoomSpace)
          ? tangent((from - value(before)) / (a.frame - left.frame), delta) : 0;
        const v1 = right && after && canJoin(b, right) && (field !== 'zoom' || groupZoomSpace(b, right) === zoomSpace)
          ? tangent(delta, (value(after) - to) / (right.frame - b.frame)) : 0;
        const t = progress;
        const position = lerp(from, to, smootherstep(t))
          + span * (v0 * t * (1 - t) ** 3 * (1 + 3 * t) - v1 * t ** 3 * (1 - t) * (4 - 3 * t));
        return log ? Math.exp(position) : position;
      };
      return { x: interpolate('x'), y: interpolate('y'), zoom: clampCameraZoom(interpolate('zoom'), zoomSpace), rotationDeg: interpolate('rotationDeg') };
    }
    if (b.easing === 'monotone') {
      const resolved = this.track.map((key) => ({ frame: key.frame, camera: resolve(key) }));
      const at = (field: keyof CameraState, inLogSpace = false) => {
        const value = monotoneSpline(resolved.map(({ frame: atFrame, camera }) =>
          [atFrame, inLogSpace ? Math.log(camera[field]) : camera[field]]))(frame);
        return inLogSpace ? Math.exp(value) : value;
      };
      return { x: at('x'), y: at('y'), zoom: clampCameraZoom(at('zoom', zoomSpace === 'log'), zoomSpace), rotationDeg: at('rotationDeg') };
    }
    return mixCamera(start, resolve(b), easingProgress(progress, b.easing, b.spring), zoomSpace);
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
  const localKeys = members.flatMap((member, memberIndex): SceneCameraKey[] => {
    const scene = member.motionScene;
    if (scene?.cameraTrack.length) return scene.cameraTrack.map((key) => ({
      ...key, frame: member.globalStartFrame + normalizeCameraKey(key, member.localDurationFrames).frame, sourceShot: member,
    }));
    const director = scene?.cameraDirector;
    if (members.length === 1 || !director) return [];
    const span = member.localDurationFrames - 1;
    const directorOrigin = scene?.worldOrigin ?? origin;
    const nextStart = (members[memberIndex + 1]?.globalStartFrame ?? Infinity) - member.globalStartFrame;
    const visibleSpan = Math.min(span, nextStart);
    const bridge = Math.min(10, visibleSpan * .15);
    const first = memberIndex === 0 ? 0 : bridge;
    const last = nextStart <= span ? visibleSpan - bridge : visibleSpan;
    const ratios = director.preset === 'camera-hold' ? [0, 1] : [0, .25, .5, .75, 1];
    return ratios.map((ratio) => {
      const frame = Math.round(lerp(first, last, ratio));
      return {
        ...evaluateCameraDirector(director, frame, member.localDurationFrames, directorOrigin,
          (id, sample) => resolveTarget(id, member, sample)),
        frame: member.globalStartFrame + frame, zoomSpace: 'log', easing: 'monotone',
        intentionalHoldReason: director.preset === 'camera-hold' ? director.justification : undefined,
      };
    });
  });
  const groupOrigin = members[0].motionScene?.worldOrigin ?? origin;
  const shotOrigin = shot.motionScene?.worldOrigin ?? origin;
  const authoredDirector = shot.motionScene?.cameraDirector;
  const fromTrack = globalKeys.length || localKeys.length;
  const targetId = options.fallbackTargetId ?? shot.motionScene?.objects.find(({ isHero }) => isHero)?.id;
  const director = authoredDirector ?? motivatedCamera(shot.camera, targetId);
  const incoming = fromTrack ? new CameraRig2D([...globalKeys, ...localKeys], groupOrigin, undefined, members.length > 1)
    .evaluate(globalFrame, resolveTarget)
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
  const scale = Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
  if (!scale) return { x: 0, y: 0 };
  const [na, nb, nc, nd] = [a / scale, b / scale, c / scale, d / scale];
  const det = na * nd - nb * nc;
  if (Math.abs(det) < 1e-12) return { x: 0, y: 0 };
  const dx = (point.x - x) / scale;
  const dy = (point.y - y) / scale;
  return { x: (nd * dx - nc * dy) / det, y: (-nb * dx + na * dy) / det };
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
