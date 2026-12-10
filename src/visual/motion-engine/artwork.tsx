// ORIGINAL-INTERNAL TypeScript and SVG artwork. Organic contour interpolation
// was informed by lemomo-ai/lemo-opuscar (MIT), demo/flat.js.
import React, { useId, useState } from 'react';
import { MotionObjectSpecSchema, type MotionObjectKind, type MotionObjectSpec, type MotionVec2 } from '../../../contracts/motion.schema.ts';
import { LimbBeacon, OpticalInset } from './explanation-primitives.tsx';
import { GuideProbe, probePoses } from './guide-probe.tsx';
import { clamp, lerp, mulberry32 } from './math.ts';
import { activeProbeState, type EvaluatedObject } from './scene-graph.ts';
import { MotionPrimitive, type PrimitiveProps } from './primitives.tsx';
import { HumanSilhouette, TomHungCosmic, TomHungInstrument } from './tomhung-cosmic.tsx';
import { evaluateTomHungPose, tomHungBodyPoint, TOMHUNG_PROP_KINDS, type TomHungPoseInput } from './tomhung-rig.ts';

type ArtProps = PrimitiveProps & {
  kind: MotionObjectKind;
  frame?: number;
  fps?: number;
  poseSpace?: Pick<TomHungPoseInput, 'resolveObject' | 'worldToArt' | 'artToScreen' | 'viewportWidth'>;
  heldObject?: { spec: MotionObjectSpec; center: MotionVec2; scale: number };
  insetObject?: EvaluatedObject;
  debugRig?: boolean;
};
type SurfaceProps = Pick<ArtProps, 'id' | 'seconds' | 'seed' | 'spec' | 'visualChannels'>;
const tau = Math.PI * 2;
const url = (id: string) => `url(#${id})`;
const sphere = (id: string) => `${id}-sphere`;
const hex = (seed: number) => (seed >>> 0).toString(16);
export function artworkSeed(id: string): number {
  return Array.from(id).reduce((hash, letter) => Math.imul(hash ^ letter.codePointAt(0)!, 16777619), 2166136261) >>> 0;
}

const terminator = 'M43 -91C104 -59 123 47 59 81C19 110 -39 104 -68 73C7 98 75 25 57 -35Q54 -70 43 -91Z';

function SphereDefs({ id, colors, light = '#BDFCF8' }: { id: string; colors: string[]; light?: string }) {
  return <defs>
    <clipPath id={sphere(id)}><circle r="100" /></clipPath>
    <radialGradient id={`${id}-surface`} cx=".3" cy=".26" r=".76">
      {colors.map((color, index) => <stop key={index} offset={index / (colors.length - 1)} stopColor={color} />)}
    </radialGradient>
    <radialGradient id={`${id}-halo`}>
      <stop offset=".70" stopColor={light} stopOpacity="0" />
      <stop offset=".84" stopColor={light} stopOpacity=".56" />
      <stop offset="1" stopColor={light} stopOpacity="0" />
    </radialGradient>
    <linearGradient id={`${id}-night`} x1="0" y1=".3" x2=".93" y2=".9">
      <stop stopColor="#030B1B" stopOpacity=".02" /><stop offset="1" stopColor="#020611" stopOpacity=".91" />
    </linearGradient>
    <linearGradient id={`${id}-limb`} x1=".13" y1=".12" x2=".82" y2=".92">
      <stop stopColor={light} stopOpacity=".94" /><stop offset=".53" stopColor={light} stopOpacity=".34" />
      <stop offset=".81" stopColor={light} stopOpacity="0" /><stop offset="1" stopColor={light} stopOpacity=".18" />
    </linearGradient>
  </defs>;
}

type Pair = readonly [number, number];
function closedContour(points: readonly Pair[]) {
  const point = (i: number) => points[(i + points.length) % points.length];
  return `M${points[0].join(' ')}${points.map((p, i) => {
    const a = point(i - 1);
    const b = point(i + 1);
    const c = point(i + 2);
    return `C${p[0] + (b[0] - a[0]) / 7} ${p[1] + (b[1] - a[1]) / 7} ${b[0] - (c[0] - p[0]) / 7} ${b[1] - (c[1] - p[1]) / 7} ${b.join(' ')}`;
  }).join('')}Z`;
}

const continents: Pair[][] = [
  [[-92,-55],[-74,-66],[-59,-60],[-42,-64],[-22,-51],[-30,-38],[-47,-31],[-44,-20],[-34,-12],[-36,-2],[-49,-11],[-55,-26],[-74,-29],[-81,-42]],
  [[-40,-6],[-26,-7],[-17,1],[-1,9],[0,23],[-14,35],[-19,55],[-30,67],[-37,57],[-34,42],[-43,23],[-45,6]],
  [[-24,-68],[-7,-81],[6,-75],[-1,-59],[-11,-49],[-24,-55]],
  [[7,-42],[22,-51],[38,-47],[49,-58],[72,-59],[91,-43],[101,-29],[86,-16],[75,-21],[68,-2],[54,-10],[50,-24],[37,-21],[26,-28],[20,-20],[5,-26]],
  [[9,-21],[25,-24],[40,-11],[43,-1],[36,13],[28,17],[25,35],[13,45],[6,30],[-2,3],[-2,-10]],
  [[77,23],[91,17],[101,25],[102,37],[93,50],[79,46],[69,39]],
  [[-83,82],[-57,78],[-36,80],[-12,76],[16,82],[52,75],[80,85],[60,102],[-63,101]],
  [[79,-53],[103,-61],[126,-63],[151,-53],[159,-41],[143,-36],[128,-45],[119,-28],[105,-22],[103,-10],[91,-22],[98,-38]],
  [[124,20],[141,13],[154,19],[166,33],[153,43],[137,46],[119,39],[115,30]],
  [[112,2],[124,1],[131,9],[123,10],[115,7]],
  [[163,44],[169,39],[174,45],[169,53],[160,55]],
  [[136,-22],[144,-31],[148,-28],[145,-18],[139,-13],[135,-17]],
];
const cloudBands = [
  'M-108 -57Q-71 -40 -36 -51T47 -51Q68 -45 104 -53',
  'M-115 -33Q-73 -13 -42 -26T30 -34Q68 -32 90 -19',
  'M-113 -8Q-77 -28 -48 -8T12 1Q43 -6 56 11T110 15',
  'M-105 19Q-60 8 -27 28T41 39Q70 27 103 35',
  'M-102 47Q-74 62 -42 47T16 55Q42 68 101 56',
  'M-102 70Q-61 61 -26 74T45 78Q73 72 105 77',
];

const wrap = (turns: number) => turns - Math.floor(turns);
const earthStripWidth = 400;
const earthTilt = -12;

export function earthSpinPhase(spec: MotionObjectSpec, seconds: number, spinPhase?: number) {
  return spinPhase ?? seconds * (spec.metadata?.axialRotationDegPerSec ?? 24) / 360;
}

export function earthSurfaceMarker(angle: number, phase: number) {
  const longitude = (angle - earthTilt) * tau / 360;
  const latitude = Math.sin(longitude);
  const initialX = Math.cos(longitude);
  const x = (wrap(.5 + initialX / 4 + phase) - .5) * 4;
  const visible = Math.hypot(x, latitude);
  return { angle: Math.atan2(latitude, x) * 360 / tau + earthTilt, radius: visible * 100, opacity: clamp((1.04 - visible) / .04) };
}

function Earth({ id, seconds, seed, spec, visualChannels, objectMatrix }: SurfaceProps & Pick<ArtProps, 'objectMatrix'>) {
  const phase = earthSpinPhase(spec, seconds, visualChannels?.spinPhase);
  const cloudShift = wrap(visualChannels?.cloudPhase ?? seconds * (spec.metadata?.cloudDriftSpeed ?? 2.2) / 100) * 220;
  const nightAngle = (spec.metadata?.dayNightTerminatorDeg ?? 0) + (visualChannels?.bendStrength ?? 0) * 35;
  const rng = mulberry32(seed);
  const terrain = continents.map((outline, i) => {
    const rough = outline.flatMap((p, j): Pair[] => {
      const next = outline[(j + 1) % outline.length];
      return [p, [(p[0] + next[0]) / 2 + (rng() - .5) * 4, (p[1] + next[1]) / 2 + (rng() - .5) * 4]];
    });
    return { path: closedContour(rough), color: i === 2 || i === 6 ? '#C3D8D1' : spec.secondaryColor ?? (i % 2 ? '#51886E' : '#639674') };
  });
  const lights = spec.metadata?.showCityLights ? terrain.slice(0, 6).flatMap((_, i) =>
    continents[i].filter((_, index) => index % 2 === 0).map(([x, y]) => [x * .97, y * .96] as const)) : [];
  const landShift = (wrap(phase + .5) - .5) * earthStripWidth;
  const tiles = [-1, 0, 1];
  const markerAngle = spec.metadata?.surfaceMarkerAngleDeg ?? 0;
  const marker = earthSurfaceMarker(markerAngle, phase);
  return <g data-visual-evidence="earth">
    <SphereDefs id={id} colors={['#319EB6', spec.color ?? '#105C85', '#092B59', '#070F29']} light="#78D9FF" />
    <defs>
      <g id={`${id}-terrain`}>
        {terrain.map(({ path, color }, index) => <g key={index}>
          <path d={path} stroke="#44BFA9" strokeWidth="7" strokeOpacity=".43" fill="none" />
          <path d={path} fill={color} stroke="#9AA66E" strokeWidth="2.5" />
          <path d={path} fill="none" stroke="#EADE9A" strokeWidth=".8" strokeDasharray="7 4 2 7" opacity=".65" />
        </g>)}
      </g>
      {lights.length > 0 && <clipPath id={`${id}-city-night`}><path d={terminator} transform={`rotate(${nightAngle})`} /></clipPath>}
    </defs>
    <circle r="120" fill={url(`${id}-halo`)} opacity=".85" />
    <g clipPath={url(sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      <g transform={`rotate(${earthTilt})`} data-earth-surface="axial">
        {tiles.map((tile) => <use key={tile} href={`#${id}-terrain`} x={landShift + tile * earthStripWidth} />)}
      </g>
      <g transform="rotate(-10)" fill="none" stroke="#D9F9FF" strokeLinecap="round" data-earth-clouds="drift">
        {[-2, -1, 0, 1].map((tile) => <g key={tile} transform={`translate(${cloudShift + tile * 220} 0)`}>
          {cloudBands.map((d, i) => <g key={d}>
          <path d={d} strokeWidth={7 + i % 3 * 2} strokeOpacity=".20" />
          <path d={d} strokeWidth="2" strokeOpacity=".63" strokeDasharray={`${32 + i * 4} 8 13 7`} />
          </g>)}
        </g>)}
      </g>
      <path d={terminator} transform={`rotate(${nightAngle})`} fill={url(`${id}-night`)} />
      {lights.length > 0 && <g clipPath={url(`${id}-city-night`)} fill="#FFE0A1">
        <g transform={`rotate(${earthTilt})`}>
          {tiles.map((tile) => <g key={tile} transform={`translate(${landShift + tile * earthStripWidth} 0)`}>
            {lights.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={.65 + i % 3 * .27} opacity={.36 + i % 4 * .12} />)}
          </g>)}
        </g>
      </g>}
    </g>
    <circle r="99" fill="none" stroke={url(`${id}-limb`)} strokeWidth="3" />
    {spec.metadata?.surfaceMarkerColor && <g opacity={marker.opacity}>
      <LimbBeacon angle={marker.angle} radius={marker.radius} color={spec.metadata.surfaceMarkerColor} matrix={objectMatrix} />
    </g>}
    {spec.variant === 'cutaway' && <g data-motion-cutaway="earth" transform="rotate(24)">
      <defs><clipPath id={`${id}-cutaway`}><path d="M0 -100A100 100 0 0 1 0 100Z" /></clipPath></defs>
      <g clipPath={url(`${id}-cutaway`)} stroke="#301C37" strokeWidth="1.8">
        <circle r="100" fill="#B76741" /><circle r="96" fill="#BA553F" /><circle r="73" fill="#E78A49" />
        <circle r="55" fill="#FFB852" /><circle r="19" fill="#FFF1A1" />
        <path d="M0 -97V97" stroke="#FFE0A3" strokeOpacity=".65" />
      </g>
    </g>}
  </g>;
}

function Sun({ id, seconds, seed, spec, visualChannels }: SurfaceProps) {
  const rng = mulberry32(seed);
  const primary = spec.color ?? '#FFB044';
  const pulse = clamp(visualChannels?.pulse ?? (.5 + .5 * Math.sin(seconds * 2.1)));
  const flare = clamp(visualChannels?.flare ?? pulse ** 2);
  const plasma = (visualChannels?.cloudPhase ?? seconds * .125) * tau;
  const glow = clamp(visualChannels?.glow ?? pulse);
  return <g data-visual-evidence="sun">
    <SphereDefs id={id} colors={['#FFF8C1', '#FFD46B', primary, '#EA4D2A', '#9D252A']} light="#FF8E53" />
    <defs><radialGradient id={`${id}-corona`}>
      <stop offset=".46" stopColor="#FF791D" stopOpacity=".92" /><stop offset=".66" stopColor="#FF9B36" stopOpacity=".29" />
      <stop offset="1" stopColor="#FF5340" stopOpacity="0" />
    </radialGradient></defs>
    <circle r={165 + 13 * pulse} fill={url(`${id}-corona`)} opacity={.76 + glow * .24} />
    <g fill="none" transform={`rotate(${(visualChannels?.spinPhase ?? seconds / 16) * 360})`}>
      {Array.from({ length: 46 }, (_, i) => {
        const length = 17 + rng() * 48;
        return <path key={i} transform={`rotate(${i * 360 / 46})`} d={`M95 -4Q${115 + length / 3} ${-10 - rng() * 9} ${100 + length * (.8 + pulse * .4)} ${7 * Math.sin(plasma + i)}`}
          stroke={i % 3 ? '#FF9E58' : '#FFE091'} strokeOpacity={.07 + rng() * .30 * (.7 + glow * .5)} strokeWidth={.6 + rng() * 2} />;
      })}
      {[12, 114, 231, 307].map((angle, i) => <path key={angle} transform={`rotate(${angle + 5 * Math.sin(seconds + i)})`}
        d={`M91 -25C${139 + 21 * flare} -45 ${143 + 21 * flare} 6 104 18C127 3 124 -23 98 -18`}
        stroke={i % 2 ? '#FF8356' : '#FFDD85'} strokeWidth={1.8 + flare * 1.8} opacity={.4 + flare * .58} />)}
    </g>
    <g clipPath={url(sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      {Array.from({ length: 150 }, (_, i) => {
        const rad = Math.sqrt(rng()) * 98;
        const a = rng() * tau + plasma * (.32 + .68 * (1 - rad / 98));
        const r = 2 + rng() * 6.4;
        const color = i % 3 ? '#FFED98' : '#B63825';
        return <g key={i} transform={`translate(${Math.cos(a) * rad} ${Math.sin(a) * rad}) rotate(${a * 55})`}
          opacity={.14 + .23 * (.5 + .5 * Math.sin(plasma * 2 + i))}>
          <path d={`M${-r} 0q${r * .15} ${-r} ${r * 1.35} ${-r * .66}q${r} ${r * .22} ${r * .54} ${r}q${-r * .73} ${r * .67} ${-r * 1.89} ${-r * .34}Z`}
            stroke="#DC552A" strokeWidth=".8" fill={color} />
        </g>;
      })}
    </g>
    <circle r="99" fill="none" stroke="#FFD67E" strokeWidth="1.3" opacity=".78" />
  </g>;
}

function Spacecraft({ spec, seconds, emitProgress = 1 }: PrimitiveProps) {
  const hull = spec.color ?? '#DCEAF1';
  const dark = spec.secondaryColor ?? '#233D64';
  const light = spec.accentColor ?? '#7DF7EA';
  const thrust = (spec.metadata?.plumeIntensity ?? .65) * emitProgress;
  const trail = (29 + 9 * Math.sin(seconds * 17)) * thrust;
  return <g data-visual-evidence="spacecraft" transform={`rotate(${spec.metadata?.angleDeg ?? 0})`}>
    {thrust > 0 && <path d={`M-56 -8Q-74 -13 ${-66 - trail} 0Q-74 13 -56 8Z`} fill={light} opacity={.68} />}
    <path d="M-42 -19L-23 -67H16L12 -24M-42 19L-23 67H16L12 24" fill={dark} stroke={hull} strokeWidth="2.5" />
    <path d="M-21 -54H14M-25 -40H13M-21 54H14M-25 40H13M-3 -66V-24M-3 66V24" fill="none" stroke={light} opacity=".5" />
    <path d="M-62 -13L-41 -20H41Q72 -16 91 0Q72 16 41 20H-41L-62 13Z" fill={hull} stroke={dark} strokeWidth="2.5" />
    <path d="M12 -11H41Q58 -10 67 0Q58 10 41 11H12Z" fill={dark} stroke={light} strokeWidth="2" />
    <path d="M-41 -9H-26M-41 9H-26" stroke={light} strokeWidth="3" />
  </g>;
}

function CompactStar({ id, spec, seed, seconds, visualChannels }: SurfaceProps) {
  const neutron = spec.kind === 'neutron-star';
  const light = spec.color ?? (neutron ? '#A6D2FF' : '#EDF6FF');
  const core = spec.secondaryColor ?? (neutron ? '#385BCC' : '#839FC9');
  const accent = spec.accentColor ?? (neutron ? '#A995FF' : '#BCD6FF');
  const phase = (visualChannels?.spinPhase ?? seconds * (spec.metadata?.axialRotationDegPerSec ?? (neutron ? 56 : 12)) / 360);
  const glow = .66 + .26 * (visualChannels?.pulse ?? (.5 + .5 * Math.sin(seconds * 2.8)));
  const size = neutron ? 58 : 83;
  const rng = mulberry32(seed);
  return <g data-visual-evidence={spec.kind}>
    <SphereDefs id={id} colors={['#FFFFFF', light, accent, core, '#101C43']} light={accent} />
    <defs><radialGradient id={`${id}-aura`}>
      <stop offset=".22" stopColor={light} stopOpacity=".75" />
      <stop offset=".53" stopColor={accent} stopOpacity=".38" />
      <stop offset="1" stopColor={accent} stopOpacity="0" />
    </radialGradient></defs>
    <circle r={size * 1.94} fill={url(`${id}-aura`)} opacity={glow} />
    {neutron && <g transform={`rotate(${(spec.metadata?.angleDeg ?? 28) + Math.sin(phase * tau) * 31})`} fill="none" stroke={accent}>
      <path d="M-7 -54Q-19 -103 3 -151L9 -55M7 54Q19 103 -3 151L-9 55" fill={light} opacity={glow * .66} />
      {[24, 43, 64].map((h) => <ellipse key={h} rx={h + 18} ry={h * 1.42} opacity=".29" />)}
    </g>}
    <g transform={`scale(${size / 100})`} clipPath={url(sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      <g transform={`rotate(${phase * 360})`}>
        {Array.from({ length: spec.metadata?.particleCount ?? 46 }, (_, index) => {
          const r = 96 * Math.sqrt(rng());
          const angle = rng() * tau;
          return <circle key={index} cx={r * Math.cos(angle)} cy={r * Math.sin(angle)}
            r={1.3 + rng() * 4} fill={index % 3 ? light : core} opacity={.09 + rng() * .22} />;
        })}
      </g>
    </g>
    <circle r={size} fill="none" stroke={light} strokeWidth="1.1" opacity=".79" />
  </g>;
}

function RedGiant({ id, spec, seconds, ...surface }: SurfaceProps) {
  const color = spec.color ?? '#E76040';
  const accent = spec.accentColor ?? '#FFA96C';
  const phase = Math.sin(seconds * .87) * 7;
  return <g data-visual-evidence="red-giant">
    <defs><radialGradient id={`${id}-envelope`}>
      <stop offset=".42" stopColor={color} stopOpacity=".75" />
      <stop offset=".72" stopColor={color} stopOpacity=".21" /><stop offset="1" stopColor={accent} stopOpacity="0" />
    </radialGradient></defs>
    <circle r={176 + phase} fill={url(`${id}-envelope`)} />
    <circle r={119 + phase} fill="none" stroke={accent} strokeWidth="2" strokeDasharray="14 31" opacity=".34" />
    <Sun {...surface} id={`${id}-photosphere`} spec={{ ...spec, color }} seconds={seconds * .52} />
  </g>;
}

function StellarPopulation({ id, spec, seconds, seed, visualChannels }: SurfaceProps) {
  const galaxy = spec.kind === 'elliptical-galaxy';
  const primary = spec.color ?? (galaxy ? '#FBE0B7' : '#B5DBFF');
  const secondary = spec.secondaryColor ?? (galaxy ? '#D29875' : '#8B99EC');
  const accent = spec.accentColor ?? '#FFF2D1';
  const axis = clamp(spec.metadata?.diagramValues?.[0] ?? (galaxy ? .58 : .87), .2, 1);
  const rng = mulberry32(seed);
  const twinkle = spec.metadata?.starTwinkleIntensity ?? (galaxy ? .12 : .55);
  return <g data-visual-evidence={spec.kind} transform={`rotate(${spec.metadata?.angleDeg ?? (galaxy ? -26 : 0)})`}>
    <defs><radialGradient id={`${id}-population`}>
      <stop stopColor={accent} stopOpacity={galaxy ? .98 : .49} /><stop offset=".31" stopColor={primary} stopOpacity=".56" />
      <stop offset=".68" stopColor={secondary} stopOpacity=".23" /><stop offset="1" stopColor={secondary} stopOpacity="0" />
    </radialGradient></defs>
    <ellipse rx={146} ry={146 * axis} fill={url(`${id}-population`)} opacity={.82 + .18 * clamp(visualChannels?.glow ?? .5)} />
    {Array.from({ length: spec.metadata?.particleCount ?? (galaxy ? 144 : 78) }, (_, index) => {
      const radius = (galaxy ? 146 : 110) * rng() ** (galaxy ? 1.7 : .72);
      const angle = rng() * tau;
      const opacity = (.36 + .64 * rng()) * (1 - twinkle * (.5 + .5 * Math.sin(seconds * (1 + index % 5 * .52) + index)));
      const size = .55 + rng() ** 3 * (galaxy ? 2 : 4.6);
      return <circle key={index} cx={Math.cos(angle) * radius} cy={Math.sin(angle) * radius * axis} r={size}
        fill={index % 7 === 0 ? accent : index % 3 === 0 ? secondary : primary} opacity={opacity} />;
    })}
  </g>;
}

function Saturn({ id, seconds, spec, visualChannels, seed }: SurfaceProps) {
  const rings = [[119, '#BB9A7A', 9, .55], [131, '#E3C193', 13, .87], [147, '#EBD4AB', 16, .95],
    [158, '#5C444B', 3, .87], [171, '#C4AC8D', 18, .84], [183, '#F1DEC1', 2, .72], [198, '#ABC5C1', 8, .28]] as const;
  const rng = mulberry32(seed);
  const turns = visualChannels?.spinPhase ?? seconds * .12;
  const glow = clamp(visualChannels?.glow ?? .5);
  const debris = Array.from({ length: 100 }, () => {
    const r = 114 + rng() * 84;
    const a = (rng() + turns * (150 / r) ** 1.5) * tau;
    return { x: r * Math.cos(a), y: r * Math.sin(a), size: 1 + rng() * 2.5, a };
  });
  const shadowAngle = 7 * Math.sin(seconds * .55);
  const ringHalf = (front: boolean) => <g transform="rotate(-19) scale(1 .34)" fill="none">
    {rings.map(([r, color, w, opacity]) => <path key={r} d={`M${-r} 0A${r} ${r} 0 0 ${front ? 0 : 1} ${r} 0`}
      stroke={color} strokeWidth={w} opacity={opacity} />)}
    {[116, 128, 136, 145, 151, 165, 177, 186, 194].map((r, i) =>
      <path key={r} d={`M${-r} 0A${r} ${r} 0 0 ${front ? 0 : 1} ${r} 0`}
        stroke={i % 2 ? '#FCE6BC' : '#6B5260'} strokeWidth={i % 3 ? .9 : 1.8} opacity=".64" />)}
    {debris.map(({ x, y, size, a }, i) => (y >= 0) === front && <path key={i}
      d={`M${x} ${y}l${-Math.sin(a) * size * 2.6} ${Math.cos(a) * size * 2.6}`}
      stroke={i % 3 ? '#FFF0CC' : '#87695E'} strokeWidth={size} opacity={.28 + glow * .45} strokeLinecap="round" />)}
    {!front && <g mask={url(`${id}-ring-shadow`)}>
      <path d="M-6 -43Q21 -114 107 -245L235 -158Q157 -85 80 -24Z" transform={`rotate(${shadowAngle})`}
        fill={url(`${id}-shadow-tone`)} />
    </g>}
  </g>;
  return <g data-visual-evidence="saturn">
    <SphereDefs id={id} colors={['#FFF5D0', '#DFC293', spec.color ?? '#BE955F', '#594150']} light="#FFE0A3" />
    <defs><linearGradient id={`${id}-shadow-tone`} x2="1" y2=".25">
      <stop stopColor="#170E22" stopOpacity=".9" /><stop offset="1" stopColor="#170E22" stopOpacity=".62" />
    </linearGradient><mask id={`${id}-ring-shadow`} maskUnits="userSpaceOnUse" x="-210" y="-210" width="420" height="420">
      {rings.filter(([r]) => r !== 158).map(([r, , width]) =>
        <path key={r} d={`M${-r} 0A${r} ${r} 0 0 1 ${r} 0`} fill="none" stroke="white" strokeWidth={width} />)}
    </mask></defs>
    {ringHalf(false)}
    <g clipPath={url(sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      <g transform="rotate(-19)" fill="none">
        {Array.from({ length: 23 }, (_, i) => {
          const y = i * 8.8 - 98;
          return <path key={i} d={`M-110 ${y - 8}Q${7 * Math.sin(seconds * .24 + i)} ${y + 23} 110 ${y - 8}`}
            stroke={['#FFE7B3', '#8E6461', '#F8D7A0', '#C0875D', '#B3B5A0'][i % 5]} strokeWidth={2 + (i * 3 % 9)}
            opacity={.22 + (i % 4) * .11} />;
        })}
        <path d="M-94 -36Q-10 -11 98 -44" stroke="#A16C53" strokeWidth="9" opacity=".24" />
        <path d="M-98 14Q-12 44 93 18" stroke="#483542" strokeWidth="4" opacity=".55" />
      </g>
      <path d={terminator} fill={url(`${id}-night`)} opacity=".76" />
    </g>
    <circle r="99" fill="none" stroke={url(`${id}-limb`)} strokeWidth="1.9" />
    {ringHalf(true)}
  </g>;
}

function Venus({ id, seconds, spec }: SurfaceProps) {
  return <g>
    <SphereDefs id={id} colors={['#FFEDBE', '#E7C086', spec.color ?? '#B68452', '#624044']} light="#FFD794" />
    <circle r="110" fill={url(`${id}-halo`)} opacity=".66" />
    <g clipPath={url(sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      <g fill="none" transform={`rotate(${-23 + Math.sin(seconds * .32) * 4})`} strokeLinecap="round">
        {Array.from({ length: 15 }, (_, i) => {
          const y = i * 13.7 - 100;
          const d = `M-110 ${y - 22}C-68 ${y - 7} -43 ${y + 26} -8 ${y + 23}S58 ${y - 6} 112 ${y - 14}`;
          return <g key={i}>
            <path d={d} stroke={i % 3 === 0 ? '#A36A51' : i % 2 ? '#FFF0C5' : '#F5CB91'} strokeWidth={5 + i % 4 * 3} opacity=".39" />
            <path d={`${d}M-8 ${y + 23}Q24 ${y + 20} 69 ${y + 24}T111 ${y + 13}`} stroke="#FBE2A7" strokeWidth="1.3"
              strokeDasharray="30 5 10 4" opacity=".67" />
          </g>;
        })}
        <path d="M-73 -48C-51 -8 -16 11 12 -8S45 -42 77 -44M12 -8Q42 -5 95 14" stroke="#FFF4D1" opacity=".65" strokeWidth="6" />
      </g>
      <path d={terminator} fill={url(`${id}-night`)} opacity=".73" />
    </g>
    <circle r="99" fill="none" stroke={url(`${id}-limb`)} strokeWidth="2.2" />
  </g>;
}

function MoonOrbitOverlay({ id, spec, target, objectMatrix, visualChannels }: Pick<ArtProps,
  'id' | 'spec' | 'target' | 'objectMatrix' | 'visualChannels'>) {
  const { showNearFarMarkers, nearSideLabel, farSideLabel, showSelfRotationArc,
    selfRotationDirection = 'ccw', referenceAxisDeg, surfaceMarkerAngleDeg = 0 } = spec.metadata ?? {};
  const inward = target && (target.x || target.y)
    ? Math.atan2(target.y, target.x) * 360 / tau
    : surfaceMarkerAngleDeg + (visualChannels?.spinPhase ?? 0) * 360;
  const clockwise = selfRotationDirection === 'cw';
  const rotationColor = '#B8A9FF';
  return <g data-moon-orbit-overlay="">
    {(showSelfRotationArc || referenceAxisDeg !== undefined) &&
      <g data-moon-reference-axis={referenceAxisDeg ?? 0} transform={`rotate(${referenceAxisDeg ?? 0})`}
        stroke="#E4F6FF" opacity=".57">
        <path d="M8 0H88" strokeWidth="1.7" strokeDasharray="4 5" />
        <path d="M88 -5L97 0L88 5" fill="none" strokeWidth="2" strokeLinejoin="round" />
        <circle r="3.7" fill="#071527" strokeWidth="1.5" />
      </g>}
    {showNearFarMarkers && <>
      <g data-moon-side="near">
        <path d="M93 -26Q108 0 93 26Q99 0 93 -26Z" transform={`rotate(${inward})`}
          fill="#FFD65E" stroke="#071527" strokeWidth="1.4" />
        <LimbBeacon angle={inward} radius={99} color="#FFD65E" matrix={objectMatrix} label={nearSideLabel ?? 'Mặt gần'} />
      </g>
      <g data-moon-side="far">
        <LimbBeacon angle={inward + 180} radius={99} color="#8BBFD7" matrix={objectMatrix} label={farSideLabel ?? 'Mặt xa'} />
      </g>
    </>}
    {showSelfRotationArc && <g data-moon-self-rotation={selfRotationDirection}>
      {selfRotationDirection === 'none' ? <g data-moon-axis-badge="" transform="translate(0 -118)">
        <rect x="-12" y="-9" width="24" height="18" rx="5" fill="#071527" stroke={rotationColor} strokeWidth="1.5" />
        <path d="M-3 -4V4M3 -4V4" stroke={rotationColor} strokeWidth="2.5" strokeLinecap="round" />
      </g> : <>
        <defs><marker id={`${id}-self-rotation-tip`} viewBox="0 0 10 10" refX="8" refY="5"
          markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0 0L10 5L0 10L2 5Z" fill={rotationColor} />
        </marker></defs>
        <path d={clockwise ? 'M-84 -84A119 119 0 0 1 84 -84' : 'M84 -84A119 119 0 0 0 -84 -84'}
          fill="none" stroke={rotationColor} strokeWidth="3.3" strokeLinecap="round" markerEnd={`url(#${id}-self-rotation-tip)`} />
      </>}
    </g>}
  </g>;
}

function Rock({ id, seed, spec, kind, objectMatrix, seconds, visualChannels, target }: SurfaceProps & Pick<ArtProps, 'objectMatrix' | 'target'> & {
  kind: 'mercury' | 'moon' | 'asteroid';
}) {
  const rng = mulberry32(seed);
  const moon = kind === 'moon';
  const asteroid = kind === 'asteroid';
  const hasTumble = spec.motionLayers?.some(({ presetId, enabled }) => enabled && presetId === 'asteroid-tumble');
  const rockRotation = asteroid && !hasTumble ? seconds * 47 : 0;
  const libration = (visualChannels?.bendStrength ?? Math.sin(seconds * 1.2)) * 3;
  const faceRotation = (visualChannels?.spinPhase ?? 0) * 360 + (moon ? libration : 0);
  const phase = (visualChannels?.cloudPhase ?? seconds / 21) * tau;
  const phaseWidth = 100 * Math.cos(phase);
  const nightSide = Math.sin(phase) < 0 ? -1 : 1;
  const outline = closedContour(Array.from({ length: 15 }, (_, i): Pair => {
    const a = i * tau / 15;
    const r = 75 + rng() * 25;
    return [Math.cos(a) * r, Math.sin(a) * r * .82];
  }));
  const colors = moon ? ['#F1E9DA', '#B6B3BD', spec.color ?? '#777D8F', '#30394C']
    : ['#BBC9CA', '#74899C', spec.color ?? '#4D6277', '#222C45'];
  return <g data-visual-evidence={kind} transform={asteroid ? `rotate(${rockRotation}) scale(${hasTumble ? 1 : 1 - .18 * Math.sin(seconds * 1.25) ** 2} 1)` : undefined}>
    <SphereDefs id={id} colors={colors} light={moon ? '#DCD9F0' : '#BEE2EF'} />
    <defs><clipPath id={`${id}-rock`}><path d={outline} /></clipPath></defs>
    <g clipPath={url(asteroid ? `${id}-rock` : sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      <g transform={moon ? `rotate(${faceRotation})` : undefined}>
      {moon && <path d="M-82 24Q-76 -13 -49 -25Q-44 -33 -27 -28T-6 -42Q13 -62 35 -35L48 -10Q32 -4 26 13T1 33Q-25 44 -34 64T-68 54Z"
        fill="#596577" opacity=".62" />}
      {Array.from({ length: asteroid ? 30 : 55 }, (_, i) => {
        const a = rng() * tau;
        const d = 94 * Math.sqrt(rng());
        const r = i < 7 ? 8 + rng() * 15 : 1.2 + rng() * 7.2;
        return <g key={i} transform={`translate(${Math.cos(a) * d} ${Math.sin(a) * d}) rotate(${a * 42})`}
          opacity={.42 + rng() * .40}>
          {i < 5 && !asteroid && Array.from({ length: 7 }, (_, j) =>
            <path key={j} d={`M${r * .66} 0L${r * (1.45 + .3 * (j % 3))} 0`} transform={`rotate(${j * 51 + 9})`}
              stroke={moon ? '#ECE1D8' : '#B3CAD4'} strokeWidth=".8" opacity=".56" />)}
          <ellipse rx={r} ry={r * .73} fill="#273849" stroke="#BBC5CA" strokeWidth={r > 7 ? 1.8 : .55} />
          <ellipse cx={r * .13} cy={r * .12} rx={r * .71} ry={r * .49} fill={moon ? '#9295A0' : '#637989'} />
          <path d={`M${-r} 0Q${-r * .4} ${-r * .94} ${r * .62} ${-r * .53}`} fill="none" stroke="#DFE8DF" opacity=".61" />
        </g>;
      })}
      {asteroid && <path d="M-86 -40L-21 -13 6 12 85 32 56 80 -22 69 -45 19Z" fill="#212837" opacity=".55" />}
      </g>
      {moon ? <path d={`M0 -100A100 100 0 0 1 0 100A${Math.max(.01, Math.abs(phaseWidth))} 100 0 0 ${phaseWidth < 0 ? 1 : 0} 0 -100Z`}
        transform={`scale(${nightSide} 1)`} fill="#080F22" opacity=".81" />
        : <path d={terminator} fill={url(`${id}-night`)} opacity=".89" />}
    </g>
    {asteroid ? <path d={outline} fill="none" stroke={url(`${id}-limb`)} strokeWidth="3" />
      : <circle r="99" fill="none" stroke={url(`${id}-limb`)} strokeWidth="2.2" />}
    {moon && spec.metadata?.surfaceMarkerColor && <LimbBeacon color={spec.metadata.surfaceMarkerColor}
      angle={(spec.metadata.surfaceMarkerAngleDeg ?? 0) + (visualChannels?.spinPhase ?? 0) * 360} radius={100} matrix={objectMatrix} />}
    {moon && (spec.metadata?.showNearFarMarkers || spec.metadata?.showSelfRotationArc || spec.metadata?.referenceAxisDeg !== undefined) &&
      <MoonOrbitOverlay id={id} spec={spec} target={target} objectMatrix={objectMatrix} visualChannels={visualChannels} />}
  </g>;
}

function BlackHole({ id, seconds, spec, seed, visualChannels }: SurfaceProps) {
  const streak = (r: number, bend: number) => `M${-r} 2C${-r * .73} ${-bend} ${r * .67} ${-bend * .88} ${r} 0`;
  const spin = visualChannels?.spinPhase ?? seconds * (spec.metadata?.diskSpinSpeed ?? .29);
  const infall = visualChannels?.trailEmit ?? seconds * .42;
  const shimmer = clamp(visualChannels?.glow ?? (.5 + .5 * Math.sin(seconds * 3)));
  const pulse = clamp(visualChannels?.pulse ?? (.5 + .5 * Math.sin(seconds * 2)));
  const bend = clamp(visualChannels?.bendStrength ?? 0, -1, 1);
  const stretch = clamp(visualChannels?.stretch ?? 0);
  const rng = mulberry32(seed);
  const particles = Array.from({ length: 76 }, (_, i) => {
    const base = rng();
    const offset = rng();
    const progress = wrap(base + infall * (.8 + offset * .45));
    const r = i < 46 ? 83 + base * 105 : 66 + (1 - progress) ** 1.2 * 145;
    const a = tau * (offset + spin * (140 / r) ** .8 + (i < 46 ? 0 : progress * .9));
    const end = a + .08 + offset * .17;
    return { front: Math.sin(a) >= 0, color: i % 3 ? '#FFB578' : '#FFF1B6',
      opacity: i < 46 ? .22 + offset * .6 : .8 * Math.sin(Math.PI * progress) ** .7,
      d: `M${r * Math.cos(a)} ${r * Math.sin(a)}A${r} ${r} 0 0 1 ${r * Math.cos(end)} ${r * Math.sin(end)}` };
  });
  const disk = (front: boolean) => <g transform="scale(1 .39)" data-accretion-plane={front ? 'front' : 'back'}>
    {particles.map((particle, i) => particle.front === front && <path key={i} d={particle.d} stroke={particle.color}
      strokeWidth={i % 4 === 0 ? 3 : 1.6} opacity={particle.opacity} strokeLinecap="round" />)}
  </g>;
  return <g data-visual-evidence="black-hole" transform={`scale(${1 - .12 * stretch} ${1 + .28 * stretch})`}>
    <defs>
      <radialGradient id={`${id}-lens`}>
        <stop offset=".45" stopColor="#160D23" /><stop offset=".62" stopColor="#FF9850" stopOpacity=".44" />
        <stop offset=".73" stopColor="#B64858" stopOpacity=".16" /><stop offset="1" stopColor="#85406B" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}-disk`}>
        <stop stopColor="#7C3547" stopOpacity=".28" /><stop offset=".36" stopColor="#F07E56" stopOpacity=".76" />
        <stop offset=".68" stopColor={spec.color ?? '#FFB05F'} /><stop offset=".84" stopColor="#FFF3B6" />
        <stop offset="1" stopColor="#FFD18A" stopOpacity=".23" />
      </linearGradient>
    </defs>
    <circle r={150 + 12 * pulse} fill={url(`${id}-lens`)} opacity={.8 + shimmer * .2} />
    <g transform="rotate(-18)" fill="none">
      <ellipse rx={92 + 7 * bend} ry={104 + 7 * pulse} stroke="#C36261" strokeWidth={9 + pulse * 8} opacity={.1 + shimmer * .18} />
      <path d="M-119 15C-83 5 -94 -80 -19 -99C63 -120 79 -34 119 -18" stroke="#FF9963" strokeWidth="14" opacity=".18" />
      <path d="M-119 15C-83 5 -94 -80 -19 -99C63 -120 79 -34 119 -18" stroke={url(`${id}-disk`)} strokeWidth="3" />
      <path d="M-106 27C-74 16 -72 91 -8 92C52 95 87 58 100 19" stroke="#CC7257" strokeWidth="3" opacity=".59" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={streak(100 + i * 7, 28 + i * 4)} stroke={url(`${id}-disk`)}
        strokeWidth={i % 3 === 0 ? 3.3 : 1.1} opacity={.31 + .39 * (.5 + .5 * Math.sin(seconds * 2.5 + i))} />)}
      {disk(false)}
      <circle r="63" fill="#04030A" stroke="#ED8055" strokeWidth="7" strokeOpacity=".39" />
      <circle r="63" fill="none" stroke="#FFDE9D" strokeWidth={1.5 + shimmer * 1.8} opacity={.65 + .35 * pulse} />
      <path d="M-63 2A63 63 0 0 1 52 -36" stroke="#FFF6D8" strokeWidth="1.2" />
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={streak(105 + i * 6, -25 - i * 3.8)}
        stroke={url(`${id}-disk`)} strokeWidth={i < 2 ? 5 : i % 3 === 0 ? 2.5 : 1.15}
        opacity={.45 + .34 * (.5 + .5 * Math.sin(seconds * 1.9 + i))} />)}
      <path d="M-103 7C-46 41 54 52 143 14" stroke="#FFDF9C" strokeWidth="1.6" opacity=".78" />
      {disk(true)}
    </g>
  </g>;
}

function Marble({ id, seconds, spec }: SurfaceProps) {
  return <g data-visual-evidence="marble">
    <SphereDefs id={id} colors={['#62D4D5', spec.color ?? '#217694', '#153A77', '#091A43']} light="#A8F8ED" />
    <circle r="110" fill={url(`${id}-halo`)} opacity=".6" />
    <g clipPath={url(sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      <g transform={`rotate(${-27 + 7 * Math.sin(seconds * .36)})`} fill="none">
        {Array.from({ length: 13 }, (_, i) => {
          const k = (i - 6) * 4.2;
          return <path key={i} d={`M-100 ${36 + k}C-83 ${-29 + k} -52 ${-62 + k} -22 ${-33 + k}S-9 ${63 + k} 27 ${48 + k}S52 ${-41 + k} 105 ${-46 + k}`}
            stroke={['#9DFFDB', '#28CED0', '#667EDE', '#113C86'][i % 4]} strokeWidth={i % 4 === 0 ? 5.3 : 2.5}
            opacity={.23 + .13 * (i % 4)} />;
        })}
      </g>
      <path d={terminator} fill={url(`${id}-night`)} opacity=".66" />
      <path d="M-88 -20Q-76 -77 -26 -86Q-51 -68 -65 -42Q-78 -22 -88 -20" fill="#D4FFFB" opacity=".74" />
      <path d="M16 85Q57 76 82 35M-78 49Q-63 74 -35 83" fill="none" stroke="#87E7F9" strokeWidth="5" strokeLinecap="round" opacity=".65" />
      <ellipse cx="-58" cy="-63" rx="16" ry="7" transform="rotate(-35 -58 -63)" fill="#F2FFFC" opacity=".88" />
      <circle cx="-81" cy="-42" r="4.3" fill="#E1FFF5" opacity=".88" />
    </g>
    <circle r="98" fill="none" stroke={url(`${id}-limb`)} strokeWidth="4" />
    <circle r="92" fill="none" stroke="#8BCDFF" strokeWidth="1" opacity=".43" />
  </g>;
}

function Galaxy({ id, spec, seconds, seed, visualChannels }: SurfaceProps) {
  const arms = spec.metadata?.spiralArms ?? 4;
  const spin = visualChannels?.spinPhase ?? seconds * .07;
  const glow = clamp(visualChannels?.glow ?? .6);
  const primary = spec.color ?? '#9A9DFF';
  const accent = spec.accentColor ?? '#FFCC9C';
  const dust = spec.secondaryColor ?? '#211C43';
  const rng = mulberry32(seed);
  const angleAt = (arm: number, radius: number) =>
    arm * tau / arms + Math.log(1 + radius / 21) * 1.72 + spin * tau / (1 + radius / 48);
  const armPath = (arm: number, offset: number) => Array.from({ length: 32 }, (_, i) => {
    const r = 9 + i * 3.15;
    const angle = angleAt(arm, r) + offset;
    return `${i === 0 ? 'M' : 'L'}${r * Math.cos(angle)} ${r * Math.sin(angle)}`;
  }).join('');
  const stars = Array.from({ length: 180 }, (_, i) => {
    const r = 9 + Math.sqrt(rng()) * 101;
    const a = angleAt(i % arms, r) + (rng() - .5) * (.34 + r * .003);
    return { x: r * Math.cos(a), y: r * Math.sin(a), size: .25 + rng() ** 2 * 1.55, opacity: .24 + rng() * .64 };
  });
  return <g data-visual-evidence="galaxy">
    <defs>
      <radialGradient id={`${id}-galactic-halo`}>
        <stop stopColor={accent} stopOpacity=".37" /><stop offset=".3" stopColor={primary} stopOpacity=".31" />
        <stop offset="1" stopColor={primary} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-galactic-core`}>
        <stop stopColor="#FFFAE4" /><stop offset=".22" stopColor="#FFF1BD" />
        <stop offset=".52" stopColor={accent} stopOpacity=".43" /><stop offset="1" stopColor={accent} stopOpacity="0" />
      </radialGradient>
    </defs>
    <g transform="rotate(-22) scale(1 .68)">
      <circle r="123" fill={url(`${id}-galactic-halo`)} />
      {Array.from({ length: arms }, (_, arm) => <g key={arm} fill="none" strokeLinecap="round">
        <path d={armPath(arm, 0)} stroke={primary} strokeWidth="18" opacity=".22" />
        <path d={armPath(arm, -.1)} stroke={primary} strokeWidth="6" opacity=".31" />
        <path d={armPath(arm, .18)} stroke={dust} strokeWidth="5" opacity=".72" />
        <path d={armPath(arm, .27)} stroke={dust} strokeWidth="1.8" strokeDasharray="3 8" opacity=".63" />
      </g>)}
      {stars.map(({ x, y, size, opacity }, i) => <circle key={i} cx={x} cy={y} r={size}
        opacity={opacity} fill={i % 7 === 0 ? accent : i % 3 === 0 ? '#FFFFFF' : primary} />)}
      <ellipse rx={30 + glow * 4} ry="25" fill={url(`${id}-galactic-core`)} />
    </g>
  </g>;
}

function Comet({ id, spec, seconds, seed, visualChannels, travelAngleDeg }: SurfaceProps & Pick<ArtProps, 'travelAngleDeg'>) {
  const angle = spec.metadata?.tailAngleDeg ?? (travelAngleDeg !== undefined ? travelAngleDeg + 180 : 155);
  const phase = visualChannels?.trailEmit ?? seconds * .8;
  const rng = mulberry32(seed);
  const ion = spec.accentColor ?? '#74E9FF';
  const dust = spec.secondaryColor ?? '#FFC798';
  const outline = closedContour(Array.from({ length: 12 }, (_, i): Pair => {
    const a = i * tau / 12;
    const r = 15 + rng() * 8;
    return [r * Math.cos(a), .8 * r * Math.sin(a)];
  }));
  return <g data-visual-evidence="comet">
    <defs>
      <linearGradient id={`${id}-ions`}><stop stopColor={ion} stopOpacity=".78" /><stop offset="1" stopColor={ion} stopOpacity="0" /></linearGradient>
      <linearGradient id={`${id}-dust`}><stop stopColor={dust} stopOpacity=".75" /><stop offset="1" stopColor={dust} stopOpacity="0" /></linearGradient>
      <radialGradient id={`${id}-coma`}><stop stopColor="#EDFFFF" /><stop offset=".4" stopColor={ion} stopOpacity=".6" />
        <stop offset="1" stopColor={ion} stopOpacity="0" /></radialGradient>
    </defs>
    <g transform={`rotate(${angle})`} data-comet-tail="direction">
      <path d="M0 -13Q88 -19 235 -31Q136 11 0 16Z" fill={url(`${id}-ions`)} />
      <path d="M0 -5Q106 1 202 66Q151 57 72 32L0 17Z" fill={url(`${id}-dust`)} />
      {Array.from({ length: 52 }, (_, i) => {
        const speed = rng();
        const width = rng() - .5;
        const t = wrap(i / 52 + phase * (.58 + speed * .52));
        const dusty = i % 3 === 0;
        const x = 12 + t * (dusty ? 182 : 217);
        const y = dusty ? 49 * t ** 1.65 + width * (7 + 40 * t) : -16 * t + width * (8 + 27 * t);
        return <path key={i} d={`M${x} ${y}l${3 + speed * 12} ${dusty ? 2 : -1}`}
          stroke={dusty ? dust : ion} strokeWidth={.7 + speed} strokeLinecap="round" opacity={Math.sin(Math.PI * t) * .81} />;
      })}
    </g>
    <circle r="43" fill={url(`${id}-coma`)} />
    <path d={outline} transform={`rotate(${seconds * 32})`} fill={spec.color ?? '#4F5669'} stroke="#CDEEF3" strokeWidth="1.3" />
  </g>;
}

export function NebulaFlow({ id, spec, seconds, seed, visualChannels }: SurfaceProps) {
  const drift = (visualChannels?.cloudPhase ?? seconds * .034) * tau;
  const glow = clamp(visualChannels?.glow ?? .62);
  const rng = mulberry32(seed);
  const colors = [spec.color ?? '#7E71D6', spec.secondaryColor ?? '#376EAD', spec.accentColor ?? '#D38CAF'];
  return <g data-visual-evidence="nebula-flow">
    <defs>{colors.map((color, i) => <radialGradient key={i} id={`${id}-gas-${i}`}>
      <stop stopColor={color} stopOpacity=".62" /><stop offset=".5" stopColor={color} stopOpacity=".26" />
      <stop offset="1" stopColor={color} stopOpacity="0" />
    </radialGradient>)}</defs>
    {Array.from({ length: 13 }, (_, i) => {
      const x = -85 + i * 14 + Math.sin(drift + i * .85) * (9 + i % 3 * 5);
      const y = 34 * Math.sin(i * .67) + Math.cos(drift * .74 + i) * 13;
      return <ellipse key={i} cx={x} cy={y} rx={36 + rng() * 43} ry={18 + rng() * 26}
        transform={`rotate(${-33 + i * 4} ${x} ${y})`} fill={url(`${id}-gas-${i % colors.length}`)} opacity={.6 + glow * .4} />;
    })}
    {Array.from({ length: 40 }, (_, i) => {
      const x = (rng() - .5) * 238 + 13 * Math.sin(drift + i * .27);
      const y = (rng() - .5) * 130 + 8 * Math.cos(drift * .9 + i * .4);
      return <circle key={i} cx={x} cy={y} r={.36 + rng() * 1.4} fill={colors[i % colors.length]} opacity={.25 + rng() * .42} />;
    })}
  </g>;
}

const artLabels = {
  earth: 'Earth', sun: 'Sun', saturn: 'Saturn', venus: 'Venus', mercury: 'Mercury', 'black-hole': 'Black hole', marble: 'Marble',
} as const;

export function OriginalAssetSpecimenSvg({ seconds = 1, className, interactive = true }: {
  seconds?: number; className?: string; interactive?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [selected, setSelected] = useState<string>();
  const cells = [...Object.entries(artLabels), ...probePoses.map((pose) => ['guide-probe-v1', pose] as const)];
  return <svg className={className} viewBox="0 0 1200 835" width="100%" aria-label="Cosmic Motion original asset specimens">
    <defs><linearGradient id={`${id}-paper`} x2="0" y2="1"><stop stopColor="#102B33" /><stop offset="1" stopColor="#0B151F" /></linearGradient></defs>
    <rect width="1200" height="835" rx="18" fill={url(`${id}-paper`)} />
    <text x="38" y="57" fill="#FFF0D5" fontFamily="Segoe UI, Arial, sans-serif" fontSize="28" fontWeight="700">Planet and probe specimens</text>
    {cells.map(([kind, label], i) => {
      const col = i < 7 ? i % 4 : (i - 7) % 4;
      const row = i < 7 ? Math.floor(i / 4) : 2 + Math.floor((i - 7) / 4);
      const x = 38 + col * 284;
      const y = 77 + row * 185;
      const active = selected === label;
      const activate = () => setSelected(active ? undefined : label);
      const spec = MotionObjectSpecSchema.parse({
        id: label, kind, baseRadius: 100,
        ...(kind === 'guide-probe-v1' ? { probeStates: [{ frame: 0, pose: label }] } : {}),
      });
      return <g key={label} id={kind === 'guide-probe-v1' ? undefined : `asset-${kind}`} transform={`translate(${x} ${y})`} role={interactive ? 'button' : undefined}
        aria-label={kind === 'guide-probe-v1' ? `Guide probe ${label}` : label} aria-pressed={interactive ? active : undefined}
        tabIndex={interactive ? 0 : undefined} style={{ cursor: interactive ? 'pointer' : undefined }}
        onClick={interactive ? activate : undefined} onKeyDown={interactive ? (event) => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); }
        } : undefined}>
        <rect width="270" height="171" rx="10" fill={active ? '#183D44' : '#081820'} stroke={active ? '#F3C275' : '#254653'} />
        <g transform={`translate(${kind === 'guide-probe-v1' ? 117 : 135} 77) scale(${active ? .60 : .52})`}>
          <MotionArtwork id={`${id}-${i}`} kind={spec.kind} spec={spec} seconds={seconds + (active ? .35 : 0)}
            frame={label === 'react' ? 4 : label === 'turn' ? 8 : 30} fps={30} seed={artworkSeed(`${kind}-${hex(i)}`)}
            target={kind === 'guide-probe-v1' ? { x: 189, y: label === 'look' ? -75 : 4 } : undefined} />
        </g>
        <text x="135" y="152" fill={active ? '#FFE4AA' : '#DBEBE8'} textAnchor="middle" fontFamily="Segoe UI, Arial, sans-serif"
          fontSize="17" fontWeight="600">{kind === 'guide-probe-v1' ? `Guide probe · ${label}` : label}</text>
      </g>;
    })}
  </svg>;
}

export function tomHungCanHold(kind: MotionObjectKind) {
  return Object.values(TOMHUNG_PROP_KINDS).some((prop) => prop === kind);
}

function TomHungArtwork({ id, spec, frame = 0, fps = 30, seed, seconds, poseSpace, heldObject, debugRig, motionFrame, target }: ArtProps) {
  const pose = evaluateTomHungPose({ ...poseSpace, frame, fps, seed, states: spec.tomhungStates,
    ambientFrame: spec.persistMotionPhase ? motionFrame : frame, fallbackTarget: target });
  const grip = pose.attachment;
  const propKind = grip?.spec.propKind && TOMHUNG_PROP_KINDS[grip.spec.propKind];
  const attached = heldObject?.spec ?? (propKind && MotionObjectSpecSchema.parse({
    id: `${id}-prop`, kind: propKind, metadata: { propLabel: grip?.spec.label },
  }));
  let attachment: React.ReactNode;
  if (grip && attached && grip.release < 1 && tomHungCanHold(attached.kind)) {
    const sphere = attached.kind === 'earth' || attached.kind === 'marble';
    const heldScale = (grip.spec.scale ?? 1) * (sphere ? .29 : .68) * pose.scale;
    const inHand = tomHungBodyPoint(pose, grip.grip);
    const sphereLift = grip.spec.hand === 'both' ? 18 : 32;
    const start = { x: inHand.x, y: inHand.y - (sphere ? sphereLift * (grip.spec.scale ?? 1) : 0) };
    const end = heldObject?.center ?? { x: start.x + (pose.gestureHand === 'left' ? -86 : 86), y: start.y + 52 };
    const t = grip.release;
    const x = lerp(start.x, end.x, t);
    const y = lerp(start.y, end.y, t) - Math.sin(Math.PI * t) * 42;
    const scale = lerp(heldScale, heldObject?.scale ?? heldScale, t);
    const handedness = grip.spec.hand === 'left' && !sphere && !heldObject ? -1 : 1;
    attachment = <g data-tomhung-attachment={attached.kind} data-tomhung-attachment-hand={grip.spec.hand}
      transform={`translate(${x} ${y}) scale(${scale * handedness} ${scale})`}
      opacity={heldObject ? 1 - clamp((t - .75) / .25) : 1 - t ** 4}>
      <MotionArtwork id={`${id}-held`} kind={attached.kind} spec={attached} seconds={seconds} seed={artworkSeed(attached.id)} />
    </g>;
  }
  return <TomHungCosmic id={id} pose={pose} seed={seed} seconds={seconds} isHero={spec.isHero} debugRig={debugRig} attachment={attachment} />;
}

export function MotionArtwork(props: ArtProps) {
  const { id, kind, spec, seconds, frame = 0, fps = 30, target } = props;
  switch (kind) {
    case 'earth': return <Earth {...props} />;
    case 'sun': return <Sun {...props} />;
    case 'red-giant': return <RedGiant {...props} />;
    case 'neutron-star':
    case 'white-dwarf': return <CompactStar {...props} />;
    case 'elliptical-galaxy':
    case 'star-cluster': return <StellarPopulation {...props} />;
    case 'spacecraft': return <Spacecraft {...props} />;
    case 'optical-inset': {
      const inset = props.insetObject;
      return <OpticalInset {...props}>
        {inset && inset.spec.kind !== 'optical-inset' && inset.spec.kind !== 'tomhung-cosmic-v1' && <MotionArtwork
          id={`${id}-detail`} kind={inset.spec.kind} spec={inset.spec} seconds={inset.seconds}
          seed={artworkSeed(inset.spec.id)} visualChannels={inset.visualChannels} />}
      </OpticalInset>;
    }
    case 'saturn': return <Saturn {...props} />;
    case 'venus': return <Venus {...props} />;
    case 'mercury':
    case 'moon':
    case 'asteroid': return <Rock {...props} kind={kind} />;
    case 'black-hole': return <BlackHole {...props} />;
    case 'galaxy': return <Galaxy {...props} />;
    case 'comet': return <Comet {...props} />;
    case 'nebula-flow': return <NebulaFlow {...props} />;
    case 'marble': return <Marble {...props} />;
    case 'guide-probe-v1': {
      const state = activeProbeState(spec, frame);
      return <GuideProbe id={id} seconds={seconds} state={state} elapsed={(frame - (state?.frame ?? 0)) / fps} target={target} />;
    }
    case 'tomhung-cosmic-v1': return <TomHungArtwork {...props} />;
    case 'human-silhouette': return <HumanSilhouette spec={spec} />;
    case 'prop-pointer':
    case 'prop-magnifying-glass':
    case 'prop-ruler':
    case 'prop-telescope':
    case 'prop-notebook': return <TomHungInstrument kind={kind} spec={spec} />;
    default: return <MotionPrimitive {...props} />;
  }
}

export function MorphArtwork({ targetKind, progress, targetSpec, targetSurfaceRadius, ...props }: ArtProps & {
  targetKind?: MotionObjectKind; progress: number; targetSpec?: MotionObjectSpec; targetSurfaceRadius?: number;
}) {
  if (!targetKind || progress <= 0) return <MotionArtwork {...props} />;
  const incoming = { ...props, id: `${props.id}-next`, kind: targetKind, spec: targetSpec ?? props.spec, surfaceRadius: targetSurfaceRadius };
  if (progress >= 1) return <MotionArtwork {...incoming} />;
  // Spherical assets share the same core silhouette. A feathered radial mask
  // reveals the incoming surface and atmosphere without making the core translucent.
  const spheres: MotionObjectKind[] = ['earth', 'marble', 'moon', 'mercury', 'sun', 'venus'];
  if (spheres.includes(props.kind) && spheres.includes(targetKind)) {
    const radius = 185 * progress;
    const gradient = `${props.id}-morph-gradient`;
    const mask = `${props.id}-morph-surface`;
    return <g data-motion-morph={`${props.kind}:${targetKind}`}>
      <defs>
        <radialGradient id={gradient}><stop offset=".48" stopColor="white" /><stop offset="1" stopColor="white" stopOpacity="0" /></radialGradient>
        <mask id={mask} x="-200" y="-200" width="400" height="400" maskUnits="userSpaceOnUse">
          <rect x="-200" y="-200" width="400" height="400" fill="white" opacity={progress ** 3} />
          <circle r={radius} fill={`url(#${gradient})`} />
        </mask>
      </defs>
      <g opacity={1 - progress ** 3}><MotionArtwork {...props} /></g>
      <g mask={`url(#${mask})`}><MotionArtwork {...incoming} /></g>
    </g>;
  }
  return <g data-motion-morph={`${props.kind}:${targetKind}`}>
    <g opacity={1 - progress} transform={`scale(${1 - .12 * progress})`}><MotionArtwork {...props} /></g>
    <g opacity={progress} transform={`scale(${.88 + .12 * progress})`}><MotionArtwork {...incoming} /></g>
  </g>;
}
