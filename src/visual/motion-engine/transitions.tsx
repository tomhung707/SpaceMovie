// ORIGINAL-INTERNAL SVG transitions. Portal and scale handoff concepts inspired
// by lemomo-ai/lemo-opuscar (MIT), styles/flat-space-explainer/demo/scenes.js.
import React, { type ReactNode } from 'react';
import type { ContinuousTransition, MotionVec2 } from '../../../contracts/motion.schema.ts';
import { mixCamera, type Affine } from './camera.ts';
import { clamp, easeInOutCubic, lerp, logSpaceLerp, segmentProgress, smoothstep } from './math.ts';
import type { EvaluatedMotionScene, EvaluatedObject } from './scene-graph.ts';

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
  const t = smoothstep(clamp(progress));
  const carriesObjects = ['match-cut', 'camera-zoom', 'scale-handoff', 'morph'].includes(transition.type);
  const ids = carriesObjects ? (transition.persistObjectIds ?? incoming.objectsOrdered.map(({ spec }) => spec.id)) : [];
  const cameraTime = transition.type === 'camera-zoom' ? easeInOutCubic(clamp(progress)) : t;
  const camera = carriesObjects ? mixCamera(outgoing.camera, incoming.camera, cameraTime) : incoming.camera;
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
    persistent.set(id, {
      ...a, spec, matrix, layer, depth: layer.depth, position: { x: matrix[4], y: matrix[5] },
      opacity: lerp(a.opacity, b.opacity, t), emitProgress: lerp(a.emitProgress, b.emitProgress, t),
      morphProgress: lerp(a.morphProgress, b.morphProgress, t), next: b, transitionMix: artTime,
    });
  }
  const sceneFor = (scene: EvaluatedMotionScene) => ({
    ...scene,
    camera: carriesObjects ? camera : scene.camera,
    objectsMap: new Map<string, TransitionObject>([...Array.from(scene.objectsMap), ...Array.from(persistent)]),
  });
  const outgoingObjects = outgoing.objectsOrdered.filter(({ spec }) => !persistent.has(spec.id));
  const incomingObjects = incoming.objectsOrdered.filter(({ spec }) => !persistent.has(spec.id));
  return {
    outgoing: { ...sceneFor(outgoing), objectsOrdered: outgoingObjects },
    incoming: { ...sceneFor(incoming), objectsOrdered: incomingObjects },
    persistent: {
      ...sceneFor(incoming),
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

type SceneLayers = { background: ReactNode; world: ReactNode; text: ReactNode };

export function MotionTransition({ id, type, progress, width, height, center, color, outgoing, incoming, blendedWorld }: {
  id: string; type: ContinuousTransition['type']; progress: number; width: number; height: number; center: MotionVec2;
  color: string; outgoing: SceneLayers; incoming: SceneLayers; blendedWorld: ReactNode;
}) {
  const from = <>{outgoing.background}{outgoing.world}{outgoing.text}</>;
  const to = <>{incoming.background}{incoming.world}{incoming.text}</>;
  if (progress <= 0) return from;
  if (progress >= 1 || type === 'none') return to;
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
  return <g data-motion-transition={type}>
    {outgoing.background}
    <g opacity={progress}>{incoming.background}</g>
    {blendedWorld}
    <g opacity={1 - progress}>{outgoing.text}</g>
    <g opacity={progress}>{incoming.text}</g>
  </g>;
}
