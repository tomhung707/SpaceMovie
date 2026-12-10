// ORIGINAL-INTERNAL SVG diagram primitives.
import React from 'react';
import type { MotionObjectSpec, MotionVec2 } from '../../../contracts/motion.schema.ts';
import type { Affine } from './camera.ts';
import type { MotionVisualChannels } from './motion-library.ts';
import {
  ClockDial, DensityCutaway, DiagramGraph, DistanceTrack, GravityWaveRing, HydrothermalVent, ObserverViewpoint, OceanCutaway,
  SpacetimeGrid, SplitPanel, SurfaceMarker, TangentArrow, WaterTank,
} from './explanation-primitives.tsx';
import { clamp, mulberry32, segmentProgress } from './math.ts';

const tau = Math.PI * 2;
const font = 'Segoe UI, Arial, sans-serif';

export type PrimitiveProps = {
  id: string;
  spec: MotionObjectSpec;
  seconds: number;
  seed: number;
  target?: MotionVec2;
  masses?: { center: MotionVec2; radius: number }[];
  emitProgress?: number;
  objectMatrix?: Affine;
  surfaceRadius?: number;
  motionFrame?: number;
  visualChannels?: MotionVisualChannels;
  travelAngleDeg?: number;
  surfaceMarker?: { angle: number; radius: number; opacity: number };
};

function PhotonStream({ id, spec, seconds, target, emitProgress = 1 }: PrimitiveProps) {
  const primary = spec.color ?? '#74F4E2';
  const length = target ? Math.hypot(target.x, target.y) : 298;
  const rotation = target ? Math.atan2(target.y, target.x) * 180 / Math.PI : 0;
  if (spec.metadata?.beamStyle === 'ray') {
    const core = `${id}-ray-core`;
    return <g data-visual-evidence="photon-stream" data-beam-style="ray" transform={`rotate(${rotation})`}>
      <defs><linearGradient id={core} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={length} y2="0">
        <stop stopColor={primary} stopOpacity=".65" /><stop offset=".32" stopColor="#E3FFF7" />
        <stop offset="1" stopColor={primary} stopOpacity=".7" />
      </linearGradient></defs>
      <g fill="none" strokeLinecap="round" opacity={emitProgress}>
        <path d={`M0 0H${length}`} stroke={primary} strokeWidth="18" opacity=".1" />
        <path d={`M0 0H${length}`} stroke={primary} strokeWidth="9" opacity=".24" />
        <path d={`M0 0H${length}`} stroke={`url(#${core})`} strokeWidth="2.8" />
      </g>
      {Array.from({ length: 8 }, (_, i) => {
        const phase = (i / 8 + seconds * .46 % 1 + 1) % 1;
        const alpha = segmentProgress(emitProgress, i / 9, (i + 1) / 9);
        return <g key={i} data-ray-pulse="" transform={`translate(${phase * length} 0)`} opacity={alpha}>
          <ellipse rx="9" ry="4.5" fill={primary} opacity=".22" />
          <ellipse rx="5.5" ry="2.2" fill="#E3FFF7" />
        </g>;
      })}
    </g>;
  }
  const wave = (x: number, phase = 0) => Math.sin(tau * (x * 4 - seconds * 1.8) + phase) * Math.sin(Math.PI * x) * 13;
  const path = (phase: number) => Array.from({ length: 65 }, (_, i) => {
    const x = i / 64;
    return `${i ? 'L' : 'M'}${x * length} ${wave(x, phase)}`;
  }).join('');
  return <g data-visual-evidence="photon-stream" transform={`rotate(${rotation})`}>
    <defs><linearGradient id={`${id}-wave`}><stop stopColor={primary} stopOpacity=".27" /><stop offset=".48" stopColor={primary} />
      <stop offset="1" stopColor="#C3FFF4" stopOpacity=".55" /></linearGradient></defs>
    <path d={`M0 0H${length}`} fill="none" stroke={primary} strokeOpacity=".27" strokeDasharray="5 12" />
    <path d={path(Math.PI)} fill="none" stroke={primary} strokeWidth="1.3" strokeOpacity={.29 * emitProgress} />
    <path d={path(0)} fill="none" stroke={`url(#${id}-wave)`} strokeWidth="2.4" strokeOpacity={emitProgress} />
    {Array.from({ length: 8 }, (_, i) => {
      const x = (i / 8 + seconds * .46 % 1 + 1) % 1;
      const alpha = segmentProgress(emitProgress, i / 9, (i + 1) / 9);
      return <g key={i} transform={`translate(${x * length} ${wave(x)})`} opacity={alpha}>
        <circle r="9" fill={primary} opacity=".15" /><circle r="3.7" fill="#E3FFF7" />
      </g>;
    })}
  </g>;
}

function OrbitRing({ id, spec, seconds }: PrimitiveProps) {
  const color = spec.color ?? '#8BF6D9';
  const direction = spec.metadata?.orbitalDirection;
  const horizon = spec.variant === 'horizon-sphere';
  const glass = `${id}-horizon-glass`;
  return <g data-visual-evidence="orbit-ring" fill="none" stroke={color}>
    {horizon ? <g data-orbit-variant="horizon-sphere">
      <defs><radialGradient id={glass} cx=".42" cy=".36" r=".66">
        <stop stopColor="#B4F6FF" stopOpacity=".19" />
        <stop offset=".65" stopColor="#2D83C1" stopOpacity=".08" />
        <stop offset="1" stopColor="#62DEF1" stopOpacity=".48" />
      </radialGradient></defs>
      <circle r="100" fill={`url(#${glass})`} stroke="#62DEF1" strokeWidth="2.3" />
      <circle r="96.5" stroke="#62DEF1" strokeWidth="1.2" opacity=".55" />
      <ellipse rx="100" ry="46" stroke="#62DEF1" opacity=".36" />
      <ellipse rx="44" ry="100" stroke="#62DEF1" opacity=".27" transform="rotate(24)" />
      <path d="M-16 0H16M0 -16V16" stroke="#62DEF1" opacity=".4" />
      <circle r="3.4" fill="#C5F8FF" stroke="none" />
    </g> : <>
      <ellipse rx="100" ry="46" strokeWidth="1.2" opacity=".34" />
      <ellipse rx="100" ry="46" strokeWidth="2.5" strokeDasharray="15 9 2 9" strokeDashoffset={-seconds * 12} opacity=".74" />
    </>}
    {direction && <g data-orbital-direction={direction} transform={`translate(0 -46) rotate(${direction === 'cw' ? 0 : 180})`}
      fill={spec.accentColor ?? (horizon ? '#62DEF1' : color)}>
      <path d="M8 0L-7 -5L-4 0L-7 5Z" strokeWidth="5" strokeLinejoin="round" opacity=".23" />
      <path d="M8 0L-7 -5L-4 0L-7 5Z" stroke="#071527" strokeWidth="1" />
    </g>}
  </g>;
}

function GravityGrid({ spec, masses = [] }: PrimitiveProps) {
  const color = spec.color ?? '#5FD6CA';
  const project = (x: number, y: number) => {
    let dx = 0;
    let dy = 0;
    for (const { center, radius } of masses) {
      const distance = Math.hypot(x - center.x, y - center.y);
      const pinch = .18 * Math.exp(-(distance ** 2) / (1 + 5 * radius ** 2));
      dx += (center.x - x) * pinch;
      dy += (center.y - y) * pinch + radius * .64 * Math.exp(-distance / (radius * .86 + 1));
    }
    return `${x + dx} ${y + dy}`;
  };
  return <g data-visual-evidence="gravity-grid" fill="none" stroke={color} strokeWidth="1" opacity=".54">
    {Array.from({ length: 30 }, (_, i) => {
      const horizontal = i < 15;
      const line = (i % 15 - 7) * 17;
      const d = Array.from({ length: 45 }, (_, j) => {
        const run = (j - 22) * (horizontal ? 7.8 : 6);
        return `${j ? 'L' : 'M'}${horizontal ? project(run, line) : project(line, run)}`;
      }).join('');
      return <path key={i} d={d} strokeOpacity={1 - Math.abs(i % 15 - 7) / 10} />;
    })}
  </g>;
}

function Particles({ spec, seconds, seed, emitProgress = 1 }: PrimitiveProps) {
  const random = mulberry32(seed);
  const count = spec.metadata?.particleCount ?? 56;
  const mode = spec.metadata?.particleMode ?? 'ambient-drift';
  const color = spec.color ?? '#ABE8DF';
  return <g>
    {Array.from({ length: count }, (_, i) => {
      const phase = random();
      const lane = random() - .5;
      const scatter = random();
      const size = (i % 13 ? 1.1 : 3.6) + 1.2 * random();
      const xCycle = (phase + (seconds * (mode === 'photon-stream' ? .21 : .024)) % 1 + 1) % 1;
      let x = (xCycle - .5) * 325;
      let y = lane * 225 + 8 * Math.sin(seconds + phase * tau);
      if (mode === 'photon-stream') {
        x = xCycle * 320;
        y = lane * 12 + Math.sin(x * .056 - seconds * 8) * 15;
      } else if (mode === 'disk-swirl' || mode === 'ring-debris') {
        const radius = 64 + scatter * (mode === 'disk-swirl' ? 80 : 53);
        const theta = phase * tau + seconds * (mode === 'disk-swirl' ? 81 : 22) / radius;
        x = Math.cos(theta) * radius;
        y = Math.sin(theta) * radius * .37 + lane * 7;
      }
      const fade = mode === 'ambient-drift' || mode === 'photon-stream' ? Math.sin(Math.PI * xCycle) : 1;
      const opacity = (.22 + .61 * random()) * fade * segmentProgress(emitProgress, i / count, (i + 1) / count);
      return <ellipse key={i} cx={x} cy={y} rx={mode === 'disk-swirl' ? 2 * size : size} ry={size}
        fill={i % 5 ? color : spec.accentColor ?? '#FFD08A'} opacity={opacity} />;
    })}
  </g>;
}

const icons = {
  clock: 'M0 -68A68 68 0 1 0 0 68A68 68 0 1 0 0 -68ZM0 -50v8M50 0h-8M0 50v-8M-50 0h8M0 -28V0l19 16',
  thermometer: 'M-15 31V-53a15 15 0 0 1 30 0v84a30 30 0 1 1 -30 0ZM0 -19v69M29 -42h18M29 -20h13M29 3h18',
  waves: 'M-69 -30C-47 -65 -23 -65 0 -30S47 4 69 -30M-69 0C-47 -35 -23 -35 0 0S47 34 69 0M-69 30C-47 -5 -23 -5 0 30S47 64 69 30',
  ruler: 'M-68 -26H68V26H-68ZM-48 -26v19M-24 -26v31M0 -26v19M24 -26v31M48 -26v19',
  prism: 'M0 -57L58 43H-58ZM-76 9h39M13 15l65 -27M13 15l65 -8M13 15l65 13',
  atom: 'M-69 0a69 22 0 1 0 138 0a69 22 0 1 0 -138 0ZM0 -6a6 6 0 1 0 0 12a6 6 0 1 0 0 -12Z',
  gravity: 'M-70 -37Q-40 -47 -22 -27T22 -27Q43 -45 70 -37M-70 -15Q-40 -23 -20 9T20 9Q44 -21 70 -15M-70 16Q-45 5 -24 31T24 31Q49 7 70 16M-47 -52Q-30 13 -43 55M0 -47v84M47 -52Q30 13 43 55',
};

export function MotionPrimitive(props: PrimitiveProps & { kind: MotionObjectSpec['kind'] }) {
  const { spec, id, seconds, target } = props;
  const color = spec.color ?? '#8BF6D9';
  switch (props.kind) {
    case 'ocean-cutaway': return <OceanCutaway {...props} />;
    case 'hydrothermal-vent': return <HydrothermalVent {...props} />;
    case 'tangent-arrow': return <TangentArrow {...props} />;
    case 'gravity-wave-ring': return <GravityWaveRing {...props} />;
    case 'distance-track': return <DistanceTrack {...props} />;
    case 'observer-viewpoint': return <ObserverViewpoint {...props} />;
    case 'surface-marker': return <SurfaceMarker {...props} />;
    case 'split-panel': return <SplitPanel {...props} />;
    case 'diagram-graph': return <DiagramGraph {...props} />;
    case 'spacetime-grid': return <SpacetimeGrid {...props} />;
    case 'density-cutaway': return <DensityCutaway {...props} />;
    case 'water-tank': return <WaterTank {...props} />;
    case 'clock-dial': return <ClockDial {...props} />;
    case 'photon-stream': return <PhotonStream {...props} />;
    case 'gravity-grid': return <GravityGrid {...props} />;
    case 'particle-field': return <Particles {...props} />;
    case 'orbit-ring': return <OrbitRing {...props} />;
    case 'scale-ruler': {
      const length = (spec.metadata?.rulerLengthPx ?? spec.baseRadius * 2.4) * 100 / spec.baseRadius;
      const ticks = spec.metadata?.rulerTicks ?? 9;
      const label = spec.metadata?.rulerLabel ?? spec.metadata?.scaleLabel;
      return <g data-visual-evidence="scale-ruler" data-ruler-visible="1" stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="square">
        <path d={`M${-length / 2} -18v36m0 -18H${length / 2}m0 -18v36`} />
        {Array.from({ length: ticks - 2 }, (_, i) => <path key={i}
          d={`M${length * ((i + 1) / (ticks - 1) - .5)} 0v${i % 2 ? 12 : 7}`} />)}
        {label && <text y="43" fill={color} stroke="#071527" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke"
          textAnchor="middle" fontFamily={font} fontSize="23" fontWeight="650">{label}</text>}
      </g>;
    }
    case 'leader-line': {
      const point = target ?? { x: 120, y: -52 };
      return <g stroke={color} strokeWidth="2" fill="none">
        <path d={`M0 0H${point.x * .54}L${point.x} ${point.y}`} />
        <circle cx={point.x} cy={point.y} r="6" />
      </g>;
    }
    case 'science-icon': {
      const kind = spec.metadata?.iconKind ?? 'atom';
      return <g fill="none" stroke={color} strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={icons[kind]} />
        {kind === 'atom' && [-60, 60].map((angle) => <path key={angle} d={icons.atom} transform={`rotate(${angle})`} />)}
      </g>;
    }
    default: {
      const variant = spec.variant;
      const path = variant === 'diamond' ? 'M0 -89L84 0L0 89L-84 0Z'
        : variant === 'triangle' ? 'M0 -91L86 55H-86Z'
          : variant === 'wave' ? 'M-91 33Q-55 -42 -16 8Q23 58 42 18T91 -12L66 50Q22 102 -19 50T-91 54Z'
            : 'M-74 -54L-17 -90L58 -70L91 -5L65 65L-12 87L-82 39Z';
      return <g>
        <defs><linearGradient id={`${id}-shape`} x2="1" y2="1"><stop stopColor={color} stopOpacity=".84" />
          <stop offset="1" stopColor={spec.secondaryColor ?? '#1B3B5A'} stopOpacity=".25" /></linearGradient></defs>
        <path d={path} fill={`url(#${id}-shape)`} stroke={spec.accentColor ?? color} strokeWidth="2.9" />
        <path d={path} transform={`scale(${clamp(.73 + Math.sin(seconds) * .025)})`} fill="none" stroke={color} strokeWidth="1.3" opacity=".54" />
      </g>;
    }
  }
}
