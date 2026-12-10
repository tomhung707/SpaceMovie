// ORIGINAL-INTERNAL TypeScript and SVG artwork. Organic contour interpolation
// was informed by lemomo-ai/lemo-opuscar (MIT), demo/flat.js.
import React, { useId, useState } from 'react';
import { MotionObjectSpecSchema, type MotionObjectKind, type MotionObjectSpec, type MotionVec2 } from '../../../contracts/motion.schema.ts';
import { LimbBeacon } from './explanation-primitives.tsx';
import { GuideProbe, probePoses } from './guide-probe.tsx';
import { clamp, lerp, mulberry32 } from './math.ts';
import { activeProbeState } from './scene-graph.ts';
import { MotionPrimitive, type PrimitiveProps } from './primitives.tsx';
import { HumanSilhouette, TomHungCosmic, TomHungInstrument } from './tomhung-cosmic.tsx';
import { evaluateTomHungPose, tomHungBodyPoint, TOMHUNG_PROP_KINDS, type TomHungPoseInput } from './tomhung-rig.ts';

type ArtProps = PrimitiveProps & {
  kind: MotionObjectKind;
  frame?: number;
  fps?: number;
  poseSpace?: Pick<TomHungPoseInput, 'resolveObject' | 'worldToArt' | 'artToScreen'>;
  heldObject?: { spec: MotionObjectSpec; center: MotionVec2; scale: number };
  debugRig?: boolean;
};
type SurfaceProps = Pick<ArtProps, 'id' | 'seconds' | 'seed' | 'spec'>;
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
];
const cloudBands = [
  'M-108 -57Q-71 -40 -36 -51T47 -51Q68 -45 104 -53',
  'M-115 -33Q-73 -13 -42 -26T30 -34Q68 -32 90 -19',
  'M-113 -8Q-77 -28 -48 -8T12 1Q43 -6 56 11T110 15',
  'M-105 19Q-60 8 -27 28T41 39Q70 27 103 35',
  'M-102 47Q-74 62 -42 47T16 55Q42 68 101 56',
  'M-102 70Q-61 61 -26 74T45 78Q73 72 105 77',
];

function Earth({ id, seconds, seed, spec }: SurfaceProps) {
  const shift = 5 * Math.sin(seconds * .23);
  const rng = mulberry32(seed);
  return <g data-visual-evidence="earth">
    <SphereDefs id={id} colors={['#319EB6', spec.color ?? '#105C85', '#092B59', '#070F29']} light="#78D9FF" />
    <circle r="120" fill={url(`${id}-halo`)} opacity=".85" />
    <g clipPath={url(sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      <g transform={`translate(${shift} 0) rotate(-12)`}>
        {continents.map((outline, i) => {
          const rough = outline.flatMap((p, j): Pair[] => {
            const next = outline[(j + 1) % outline.length];
            return [p, [(p[0] + next[0]) / 2 + (rng() - .5) * 4, (p[1] + next[1]) / 2 + (rng() - .5) * 4]];
          });
          const d = closedContour(rough);
          return <g key={i}>
            <path d={d} stroke="#44BFA9" strokeWidth="7" strokeOpacity=".43" fill="none" />
            <path d={d} fill={i === 2 || i === 6 ? '#C3D8D1' : spec.secondaryColor ?? (i % 2 ? '#51886E' : '#639674')}
              stroke="#9AA66E" strokeWidth="2.5" />
            <path d={d} fill="none" stroke="#EADE9A" strokeWidth=".8" strokeDasharray="7 4 2 7" opacity=".65" />
          </g>;
        })}
        <path d="M-73 -47Q-48 -51 -36 -43M-36 14l19 9 -8 16M4 -8l20 -6 10 13 -16 6M25 -39l9 7 25 -5"
          fill="none" stroke="#D8C384" strokeWidth="5" strokeLinecap="round" opacity=".68" />
      </g>
      <g transform={`translate(${shift * -.65} 0) rotate(-10)`} fill="none" stroke="#D9F9FF" strokeLinecap="round">
        {cloudBands.map((d, i) => <g key={d}>
          <path d={d} strokeWidth={7 + i % 3 * 2} strokeOpacity=".20" />
          <path d={d} strokeWidth="2" strokeOpacity=".63" strokeDasharray={`${32 + i * 4} 8 13 7`} />
        </g>)}
        <path d="M-57 18c17 -6 29 2 22 9c-6 6 -19 2 -15 -2 M54 -24q22 4 21 16q-1 9 -11 7" opacity=".66" strokeWidth="2.5" />
      </g>
      <path d={terminator} fill={url(`${id}-night`)} />
    </g>
    <circle r="99" fill="none" stroke={url(`${id}-limb`)} strokeWidth="3" />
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

function Sun({ id, seconds, seed, spec }: SurfaceProps) {
  const rng = mulberry32(seed);
  const primary = spec.color ?? '#FFB044';
  return <g data-visual-evidence="sun">
    <SphereDefs id={id} colors={['#FFF8C1', '#FFD46B', primary, '#EA4D2A', '#9D252A']} light="#FF8E53" />
    <defs><radialGradient id={`${id}-corona`}>
      <stop offset=".46" stopColor="#FF791D" stopOpacity=".92" /><stop offset=".66" stopColor="#FF9B36" stopOpacity=".29" />
      <stop offset="1" stopColor="#FF5340" stopOpacity="0" />
    </radialGradient></defs>
    <circle r="173" fill={url(`${id}-corona`)} />
    <g fill="none" transform={`rotate(${seconds * 1.3})`}>
      {Array.from({ length: 46 }, (_, i) => {
        const length = 17 + rng() * 48;
        return <path key={i} transform={`rotate(${i * 360 / 46})`} d={`M95 -4Q${115 + length / 3} ${-10 - rng() * 9} ${100 + length} 1`}
          stroke={i % 3 ? '#FF9E58' : '#FFE091'} strokeOpacity={.07 + rng() * .30} strokeWidth={.6 + rng() * 2} />;
      })}
      {[12, 114, 231, 307].map((angle, i) => <path key={angle} transform={`rotate(${angle + 5 * Math.sin(seconds + i)})`}
        d="M91 -25C139 -45 143 6 104 18C127 3 124 -23 98 -18" stroke={i % 2 ? '#FF8356' : '#FFDD85'} strokeWidth="2.4" opacity=".8" />)}
    </g>
    <g clipPath={url(sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
      {Array.from({ length: 150 }, (_, i) => {
        const rad = Math.sqrt(rng()) * 98;
        const a = rng() * tau;
        const r = 2 + rng() * 6.4;
        const color = i % 3 ? '#FFED98' : '#B63825';
        return <g key={i} transform={`translate(${Math.cos(a) * rad} ${Math.sin(a) * rad}) rotate(${a * 55})`}
          opacity={.14 + .19 * (.5 + .5 * Math.sin(seconds * 2 + i))}>
          <path d={`M${-r} 0q${r * .15} ${-r} ${r * 1.35} ${-r * .66}q${r} ${r * .22} ${r * .54} ${r}q${-r * .73} ${r * .67} ${-r * 1.89} ${-r * .34}Z`}
            stroke="#DC552A" strokeWidth=".8" fill={color} />
        </g>;
      })}
    </g>
    <circle r="99" fill="none" stroke="#FFD67E" strokeWidth="1.3" opacity=".78" />
  </g>;
}

function Saturn({ id, seconds, spec }: SurfaceProps) {
  const rings = [[119, '#BB9A7A', 9, .55], [131, '#E3C193', 13, .87], [147, '#EBD4AB', 16, .95],
    [158, '#5C444B', 3, .87], [171, '#C4AC8D', 18, .84], [183, '#F1DEC1', 2, .72], [198, '#ABC5C1', 8, .28]] as const;
  const ringHalf = (front: boolean) => <g transform="rotate(-19) scale(1 .34)" fill="none">
    {rings.map(([r, color, w, opacity]) => <path key={r} d={`M${-r} 0A${r} ${r} 0 0 ${front ? 0 : 1} ${r} 0`}
      stroke={color} strokeWidth={w} opacity={opacity} />)}
    {[116, 128, 136, 145, 151, 165, 177, 186, 194].map((r, i) =>
      <path key={r} d={`M${-r} 0A${r} ${r} 0 0 ${front ? 0 : 1} ${r} 0`}
        stroke={i % 2 ? '#FCE6BC' : '#6B5260'} strokeWidth={i % 3 ? .9 : 1.8} opacity=".64" />)}
    {!front && <path d="M28 -143Q67 -116 85 -67L191 -61L158 -134Z" fill="#150F23" opacity=".59" mask={url(`${id}-ring-shadow`)} />}
  </g>;
  return <g>
    <SphereDefs id={id} colors={['#FFF5D0', '#DFC293', spec.color ?? '#BE955F', '#594150']} light="#FFE0A3" />
    <defs><mask id={`${id}-ring-shadow`} maskUnits="userSpaceOnUse" x="-210" y="-210" width="420" height="420">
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

function Rock({ id, seed, spec, kind, objectMatrix }: SurfaceProps & Pick<ArtProps, 'objectMatrix'> & {
  kind: 'mercury' | 'moon' | 'asteroid';
}) {
  const rng = mulberry32(seed);
  const moon = kind === 'moon';
  const asteroid = kind === 'asteroid';
  const outline = closedContour(Array.from({ length: 15 }, (_, i): Pair => {
    const a = i * tau / 15;
    const r = 75 + rng() * 25;
    return [Math.cos(a) * r, Math.sin(a) * r * .82];
  }));
  const colors = moon ? ['#F1E9DA', '#B6B3BD', spec.color ?? '#777D8F', '#30394C']
    : ['#BBC9CA', '#74899C', spec.color ?? '#4D6277', '#222C45'];
  return <g data-visual-evidence={moon ? kind : undefined}>
    <SphereDefs id={id} colors={colors} light={moon ? '#DCD9F0' : '#BEE2EF'} />
    <defs><clipPath id={`${id}-rock`}><path d={outline} /></clipPath></defs>
    <g clipPath={url(asteroid ? `${id}-rock` : sphere(id))}>
      <circle r="100" fill={url(`${id}-surface`)} />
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
      <path d={terminator} fill={url(`${id}-night`)} opacity=".89" />
    </g>
    {asteroid ? <path d={outline} fill="none" stroke={url(`${id}-limb`)} strokeWidth="3" />
      : <circle r="99" fill="none" stroke={url(`${id}-limb`)} strokeWidth="2.2" />}
    {moon && spec.metadata?.surfaceMarkerColor && <LimbBeacon color={spec.metadata.surfaceMarkerColor}
      angle={spec.metadata.surfaceMarkerAngleDeg ?? 0} radius={100} matrix={objectMatrix} />}
  </g>;
}

function BlackHole({ id, seconds, spec }: SurfaceProps) {
  const streak = (r: number, bend: number) => `M${-r} 2C${-r * .73} ${-bend} ${r * .67} ${-bend * .88} ${r} 0`;
  return <g>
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
    <circle r="154" fill={url(`${id}-lens`)} />
    <g transform="rotate(-18)" fill="none">
      <ellipse rx="92" ry="108" stroke="#C36261" strokeWidth="12" opacity=".14" />
      <path d="M-119 15C-83 5 -94 -80 -19 -99C63 -120 79 -34 119 -18" stroke="#FF9963" strokeWidth="14" opacity=".18" />
      <path d="M-119 15C-83 5 -94 -80 -19 -99C63 -120 79 -34 119 -18" stroke={url(`${id}-disk`)} strokeWidth="3" />
      <path d="M-106 27C-74 16 -72 91 -8 92C52 95 87 58 100 19" stroke="#CC7257" strokeWidth="3" opacity=".59" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d={streak(100 + i * 7, 28 + i * 4)} stroke={url(`${id}-disk`)}
        strokeWidth={i % 3 === 0 ? 3.3 : 1.1} opacity={.31 + .39 * (.5 + .5 * Math.sin(seconds * 2.5 + i))} />)}
      <circle r="63" fill="#04030A" stroke="#ED8055" strokeWidth="7" strokeOpacity=".39" />
      <circle r="63" fill="none" stroke="#FFDE9D" strokeWidth="2.1" />
      <path d="M-63 2A63 63 0 0 1 52 -36" stroke="#FFF6D8" strokeWidth="1.2" />
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={streak(105 + i * 6, -25 - i * 3.8)}
        stroke={url(`${id}-disk`)} strokeWidth={i < 2 ? 5 : i % 3 === 0 ? 2.5 : 1.15}
        opacity={.45 + .34 * (.5 + .5 * Math.sin(seconds * 1.9 + i))} />)}
      <path d="M-103 7C-46 41 54 52 143 14" stroke="#FFDF9C" strokeWidth="1.6" opacity=".78" />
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

function TomHungArtwork({ id, spec, frame = 0, fps = 30, seed, seconds, poseSpace, heldObject, debugRig }: ArtProps) {
  const pose = evaluateTomHungPose({ ...poseSpace, frame, fps, seed, states: spec.tomhungStates });
  const grip = pose.attachment;
  const propKind = grip?.spec.propKind && TOMHUNG_PROP_KINDS[grip.spec.propKind];
  const attached = heldObject?.spec ?? (propKind && MotionObjectSpecSchema.parse({
    id: `${id}-prop`, kind: propKind, metadata: { propLabel: grip?.spec.label },
  }));
  let attachment: React.ReactNode;
  if (grip && attached && grip.release < 1 && tomHungCanHold(attached.kind)) {
    const sphere = attached.kind === 'earth' || attached.kind === 'marble';
    const heldScale = (grip.spec.scale ?? 1) * (sphere ? .29 : .68);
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
    case 'saturn': return <Saturn {...props} />;
    case 'venus': return <Venus {...props} />;
    case 'mercury':
    case 'moon':
    case 'asteroid': return <Rock {...props} kind={kind} />;
    case 'black-hole': return <BlackHole {...props} />;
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
