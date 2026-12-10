// ORIGINAL-INTERNAL SVG transitions. Portal and scale handoff concepts inspired
// by lemomo-ai/lemo-opuscar (MIT), styles/flat-space-explainer/demo/scenes.js.
import React, { type ReactNode } from 'react';
import type { ContinuousTransition, MotionVec2 } from '../../../contracts/motion.schema.ts';
import { mixCamera, screenToWorld, worldToScreen, type Affine } from './camera.ts';
import { clamp, clampCameraZoom, easeInOutCubic, lerp, logSpaceLerp, segmentProgress, smoothstep } from './math.ts';
import type { EvaluatedMotionScene, EvaluatedObject } from './scene-graph.ts';
import type { MotionVisualChannels } from './motion-library.ts';

type TransitionObject = EvaluatedObject & { next?: EvaluatedObject; transitionMix?: number };

function blendMatrix(a: Affine, b: Affine, t: number): Affine {
  const angleA = Math.atan2(a[1], a[0]);
  const angleB = Math.atan2(b[1], b[0]);
  const angle = angleA + Math.atan2(Math.sin(angleB - angleA), Math.cos(angleB - angleA)) * t;
  const sxA = Math.hypot(a[0], a[1]);
  const sxB = Math.hypot(b[0], b[1]);
  const sx = logSpaceLerp(sxA, sxB, t);
  const syA = sxA > 1e-10 ? (a[0] * a[3] - a[1] * a[2]) / sxA : Math.hypot(a[2], a[3]);
  const syB = sxB > 1e-10 ? (b[0] * b[3] - b[1] * b[2]) / sxB : Math.hypot(b[2], b[3]);
  const sy = logSpaceLerp(syA, syB, t);
  const shearA = sxA > 1e-10 ? (a[0] * a[2] + a[1] * a[3]) / sxA : 0;
  const shearB = sxB > 1e-10 ? (b[0] * b[2] + b[1] * b[3]) / sxB : 0;
  const shear = lerp(shearA, shearB, t);
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [cosine * sx, sine * sx, cosine * shear - sine * sy, sine * shear + cosine * sy,
    lerp(a[4], b[4], t), lerp(a[5], b[5], t)];
}

export function transitionSceneState(
  outgoing: EvaluatedMotionScene, incoming: EvaluatedMotionScene, transition: ContinuousTransition, progress: number,
) {
  if (progress >= 1) {
    const empty = (scene: EvaluatedMotionScene) => ({ ...scene, objectsMap: new Map<string, EvaluatedObject>(), objectsOrdered: [] });
    return { outgoing: empty(outgoing), incoming, persistent: empty(incoming), progress: 1 };
  }
  const t = smoothstep(clamp(progress));
  const carriesObjects = ['match-cut', 'camera-zoom', 'scale-handoff', 'morph', 'zoom-through', 'match-position', 'focus-shift'].includes(transition.type);
  const ids = transition.type === 'aperture-clip' ? transition.persistObjectIds ?? []
    : carriesObjects ? (transition.persistObjectIds ?? incoming.objectsOrdered.map(({ spec }) => spec.id)) : [];
  const cameraTime = transition.type === 'camera-zoom' || transition.type === 'zoom-through' ? easeInOutCubic(clamp(progress)) : t;
  const camera = carriesObjects ? mixCamera(outgoing.camera, incoming.camera, cameraTime) : incoming.camera;
  if (transition.type === 'zoom-through') camera.zoom = clampCameraZoom(camera.zoom * (1 + .38 * Math.sin(Math.PI * t) ** 2), 'log');
  const persistent = new Map<string, TransitionObject>();
  for (const id of ids) {
    const a = outgoing.objectsMap.get(id);
    const b = incoming.objectsMap.get(id);
    if (!a || !b) continue;
    const layoutTime = transition.type === 'camera-zoom' ? smoothstep(segmentProgress(progress, .08, .92)) : t;
    const scaleTime = transition.type === 'scale-handoff' ? smoothstep(segmentProgress(progress, .05, .85)) : layoutTime;
    const artTime = transition.type === 'morph' ? smoothstep(segmentProgress(progress, .06, .94)) : t;
    const matrix = blendMatrix(a.matrix, b.matrix, layoutTime);
    const layer = { ...b.layer, opacity: lerp(a.layer.opacity, b.layer.opacity, t), depth: lerp(a.depth, b.depth, t) };
    const spec = {
      ...a.spec, baseRadius: logSpaceLerp(a.spec.baseRadius, b.spec.baseRadius, scaleTime),
    };
    const visualChannels: MotionVisualChannels = { ...b.visualChannels, ...a.visualChannels };
    for (const key of Object.keys(visualChannels) as (keyof MotionVisualChannels)[]) {
      const from = a.visualChannels[key];
      const to = b.visualChannels[key];
      if (from !== undefined && to !== undefined) {
        visualChannels[key] = lerp(from, to, t);
      }
    }
    persistent.set(id, {
      ...a, spec, matrix, layer, depth: layer.depth, position: { x: matrix[4], y: matrix[5] },
      opacity: lerp(a.opacity, b.opacity, t), emitProgress: lerp(a.emitProgress, b.emitProgress, t),
      morphProgress: lerp(a.morphProgress, b.morphProgress, t),
      motionFrame: lerp(a.motionFrame, b.motionFrame, t), visualChannels, next: b, transitionMix: artTime,
    });
  }
  let incomingCamera = camera;
  if (transition.type === 'match-position') {
    const hero = (scene: EvaluatedMotionScene) => (transition.portalObjectId && scene.objectsMap.get(transition.portalObjectId))
      || scene.objectsOrdered.find(({ spec }) => spec.isHero) || scene.objectsOrdered[0];
    const first = hero(outgoing);
    const second = hero(incoming);
    if (first && second && first.spec.id !== second.spec.id && second.depth > .01) {
      const { width, height } = incoming.viewport;
      const start = worldToScreen(camera, first.position, first.depth, width, height);
      const end = worldToScreen(camera, second.position, second.depth, width, height);
      const projected = { x: lerp(start.x, end.x, t), y: lerp(start.y, end.y, t) };
      const aligned = screenToWorld(camera, projected, second.depth, width, height);
      incomingCamera = { ...camera, x: camera.x + (second.position.x - aligned.x) / second.depth,
        y: camera.y + (second.position.y - aligned.y) / second.depth };
    }
  }
  const sceneFor = (scene: EvaluatedMotionScene, framing = camera) => ({
    ...scene,
    camera: carriesObjects ? framing : scene.camera,
    objectsMap: new Map<string, TransitionObject>([...Array.from(scene.objectsMap), ...Array.from(persistent)]),
  });
  const outgoingObjects = outgoing.objectsOrdered.filter(({ spec }) => !persistent.has(spec.id));
  const incomingObjects = incoming.objectsOrdered.filter(({ spec }) => !persistent.has(spec.id));
  return {
    outgoing: { ...sceneFor(outgoing), objectsOrdered: outgoingObjects },
    incoming: { ...sceneFor(incoming, incomingCamera), objectsOrdered: incomingObjects },
    persistent: {
      ...sceneFor(incoming),
      camera: transition.type === 'aperture-clip' ? mixCamera(outgoing.camera, incoming.camera, t) : camera,
      objectsMap: new Map<string, TransitionObject>([...Array.from(outgoing.objectsMap), ...Array.from(incoming.objectsMap), ...Array.from(persistent)]),
      objectsOrdered: Array.from(persistent.values()),
    },
    progress: t,
  };
}

export function portalRadius(center: MotionVec2, width: number, height: number, progress: number): number {
  const farX = Math.max(Math.abs(center.x), Math.abs(width - center.x));
  const farY = Math.max(Math.abs(center.y), Math.abs(height - center.y));
  return Math.hypot(farX, farY) * clamp(progress) ** 1.34;
}

type SceneLayers = { background: ReactNode; world: ReactNode; shade?: ReactNode; text: ReactNode };

export function MotionTransition({ id, type, progress, width, height, center, color, outgoing, incoming, blendedWorld, persistentWorld, blendedShade }: {
  id: string; type: ContinuousTransition['type']; progress: number; width: number; height: number; center: MotionVec2;
  color: string; outgoing: SceneLayers; incoming: SceneLayers; blendedWorld: ReactNode; persistentWorld?: ReactNode; blendedShade?: ReactNode;
}) {
  const foreground = ({ shade, text }: SceneLayers) => shade ? <>{shade}{text}</> : text;
  const from = <>{outgoing.background}{outgoing.world}{foreground(outgoing)}</>;
  const to = <>{incoming.background}{incoming.world}{foreground(incoming)}</>;
  if (progress <= 0) return from;
  if (progress >= 1 || type === 'none') return to;
  const fadingOutgoingText = (opacity: number) => {
    const text = <g opacity={opacity}>{outgoing.text}</g>;
    return blendedShade ? <>{blendedShade}{text}</> : text;
  };
  if (type === 'aperture-clip') {
    const { x, y } = center;
    const r = portalRadius(center, width, height, progress);
    const inside = `${id}-aperture`;
    const outside = `${id}-aperture-outside`;
    const hole = `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
    return <g data-motion-transition={type}>
      <defs>
        <clipPath id={inside}><circle cx={x} cy={y} r={r} /></clipPath>
        <clipPath id={outside}><path d={`M0 0H${width}V${height}H0Z${hole}`} clipRule="evenodd" /></clipPath>
      </defs>
      <g clipPath={`url(#${outside})`}>{outgoing.background}{outgoing.world}</g>
      <g clipPath={`url(#${inside})`}>{incoming.background}{incoming.world}</g>
      {persistentWorld}
      <circle cx={x} cy={y} r={r} fill="none" stroke={color} strokeWidth={width * .003} opacity={.85 * Math.sin(Math.PI * progress)} />
      {fadingOutgoingText(1 - progress)}
      <g opacity={progress}>{incoming.text}</g>
    </g>;
  }
  if (type === 'foreground-wipe') {
    const clip = `${id}-foreground`;
    const edge = lerp(-width * .29, width * 1.29, progress);
    const slope = width * .2;
    return <g data-motion-transition={type}>
      <defs><clipPath id={clip}><path d={`M0 0H${edge - slope}L${edge + slope} ${height}H0Z`} /></clipPath></defs>
      {from}
      <g clipPath={`url(#${clip})`}>{to}</g>
      <path d={`M${edge - slope} 0L${edge + slope} ${height}`} stroke={color}
        opacity={.9 * Math.sin(Math.PI * progress)} strokeWidth={width * .09} />
    </g>;
  }
  if (type === 'zoom-through') {
    const clip = `${id}-approach`;
    const radius = portalRadius(center, width, height, progress);
    return <g data-motion-transition={type}>
      <defs><clipPath id={clip}><circle cx={center.x} cy={center.y} r={radius} /></clipPath></defs>
      {outgoing.background}
      <g clipPath={`url(#${clip})`}>{incoming.background}</g>
      {blendedWorld}
      <circle cx={center.x} cy={center.y} r={radius} fill="none" stroke={color} strokeWidth={width * .008}
        opacity={.7 * Math.sin(Math.PI * progress)} />
      {fadingOutgoingText(1 - progress)}
      <g opacity={progress}>{incoming.text}</g>
    </g>;
  }
  if (type === 'iris-portal') {
    const clip = `${id}-portal`;
    const radius = portalRadius(center, width, height, progress);
    const glow = Math.sin(Math.PI * progress);
    return <g data-motion-transition={type}>
      <defs><clipPath id={clip}><circle cx={center.x} cy={center.y} r={radius} /></clipPath></defs>
      {from}
      <g clipPath={`url(#${clip})`}>{to}</g>
      <circle cx={center.x} cy={center.y} r={radius} fill="none" stroke={color} strokeWidth={7 + 14 * glow} opacity={.18 * glow} />
      <circle cx={center.x} cy={center.y} r={radius} fill="none" stroke={color} strokeWidth="2.5" opacity={.9 * glow} />
    </g>;
  }
  if (type === 'layer-occlusion') {
    const ramp = `${id}-veil`;
    const x = lerp(-2.12 * width, width * 2.12, progress);
    return <g data-motion-transition={type}>
      {progress < .5 ? from : to}
      <defs>
        <linearGradient id={ramp}>
          <stop stopColor={color} stopOpacity="0" /><stop offset=".29" stopColor={color} />
          <stop offset=".71" stopColor={color} /><stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g transform={`translate(${x} 0)`}>
        <rect x={-width} y="0" width={3 * width} height={height} fill={`url(#${ramp})`} />
        <path d={`M${-width * .19} ${height}Q${width * .13} ${height * .54} 0 0h${width * .4}Q${width * .62} ${height * .47} ${width * .12} ${height}Z`}
          fill="#EAFDF1" opacity={.11 * Math.sin(Math.PI * progress)} />
        <path d={`M${width * 1.72} 0Q${width * 1.45} ${height * .60} ${width * 1.98} ${height}`} fill="none"
          stroke="#FFE0AF" strokeWidth={width * .023} opacity={.23 * Math.sin(Math.PI * progress)} />
      </g>
    </g>;
  }
  const focus = type === 'focus-shift' ? smoothstep(segmentProgress(progress, .18, .82)) : progress;
  return <g data-motion-transition={type}>
    {outgoing.background}
    <g opacity={progress}>{incoming.background}</g>
    {blendedWorld}
    {fadingOutgoingText(1 - focus)}
    <g opacity={focus}>{incoming.text}</g>
  </g>;
}
