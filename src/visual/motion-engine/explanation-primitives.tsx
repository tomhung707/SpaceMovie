// ORIGINAL-INTERNAL SVG artwork for scientific explanations.
import React from 'react';
import type { Affine } from './camera.ts';
import { clamp, lerp, mulberry32, segmentProgress, smoothstep } from './math.ts';
import type { PrimitiveProps } from './primitives.tsx';

const radians = Math.PI / 180;
const ink = '#071527';

function DiagramLabel({ children, x = 0, y, color = '#F1FBFF', anchor = 'middle', maxWidth, fontSize = 23 }: {
  children: string; x?: number; y: number; color?: string; anchor?: 'start' | 'middle' | 'end'; maxWidth?: number; fontSize?: number;
}) {
  const fit = maxWidth !== undefined && children.length * (fontSize * 13 / 23) > maxWidth;
  return <text x={x} y={y} textAnchor={anchor} fill={color} stroke={ink} strokeWidth={fontSize < 23 ? 2.5 : 4} strokeLinejoin="round"
    paintOrder="stroke" fontFamily="Segoe UI, Arial, sans-serif" fontSize={fontSize} fontWeight="650"
    textLength={fit ? maxWidth : undefined} lengthAdjust={fit ? 'spacingAndGlyphs' : undefined}>{children}</text>;
}

export function OpticalInset({ id, spec, target, children }: PrimitiveProps & { children?: React.ReactNode }) {
  const radius = 82;
  const clip = `${id}-optical-field`;
  const accent = spec.accentColor ?? '#79EADB';
  const field = spec.metadata?.fovDeg ?? 42;
  const zoom = clamp(42 / field, .44, 2.4);
  const detail = spec.metadata?.viewLabel;
  const distance = target ? Math.hypot(target.x, target.y) : 0;
  return <g data-visual-evidence="optical-inset">
    <defs><clipPath id={clip}><circle r={radius} /></clipPath></defs>
    {target && distance > radius && <path d={`M${target.x * radius / distance} ${target.y * radius / distance}L${target.x} ${target.y}`}
      fill="none" stroke={accent} strokeWidth="2" strokeDasharray="4 7" opacity=".62" />}
    <g clipPath={`url(#${clip})`}>
      <circle r={radius} fill={spec.secondaryColor ?? ink} />
      {children ? <g transform={`scale(${.7 * zoom})`}>{children}</g>
        : <g fill="none" stroke={spec.color ?? accent} opacity=".65">
          <circle r={29 * zoom} /><path d="M-51 0H51M0 -51V51" strokeDasharray="3 5" />
        </g>}
      <path d="M-102 23L34 -84h35L-92 53Z" fill={accent} opacity=".12" />
    </g>
    <circle r={radius} fill="none" stroke={accent} strokeWidth="5" />
    <circle r={radius + 7} fill="none" stroke={accent} strokeWidth="1" strokeDasharray="3 8" />
    {detail && <DiagramLabel y={117} maxWidth={215}>{detail.normalize('NFC')}</DiagramLabel>}
  </g>;
}

export function SpacetimeGrid({ spec, target, masses, visualChannels }: PrimitiveProps) {
  const divisions = spec.metadata?.rulerTicks ?? 11;
  const points = Array.from({ length: divisions }, (_, i) => lerp(-106, 106, i / (divisions - 1)));
  const attractors = masses?.length ? masses : [{ center: target ?? { x: 0, y: 0 }, radius: 38 }];
  const strength = clamp((spec.metadata?.diagramValues?.[0] ?? .72) + (visualChannels?.bendStrength ?? 0) * .1);
  const gridLine = (axis: 'x' | 'y', fixed: number) => Array.from({ length: 41 }, (_, i) => {
    const along = lerp(-106, 106, i / 40);
    const x = axis === 'x' ? fixed : along;
    const y = axis === 'x' ? along : fixed;
    const depression = attractors.reduce((total, { center, radius }) => {
      const spread = clamp(radius, 12, 95);
      const distance = (x - center.x) ** 2 + (y - center.y) ** 2;
      return total + Math.exp(-distance / (2 * spread ** 2)) * spread;
    }, 0);
    return `${i === 0 ? 'M' : 'L'}${x} ${y * .62 + Math.min(94, depression) * strength}`;
  }).join('');
  return <g data-visual-evidence="spacetime-grid" fill="none" stroke={spec.color ?? '#72DAF5'} strokeWidth="1.25">
    {points.map((fixed, i) => <g key={i} opacity={i % 2 ? .39 : .7}>
      <path d={gridLine('x', fixed)} /><path d={gridLine('y', fixed)} />
    </g>)}
  </g>;
}

export function DensityCutaway({ id, spec }: PrimitiveProps) {
  const cut = `${id}-cut`;
  const radii = [...(spec.metadata?.diagramValues?.length ? spec.metadata.diagramValues : [.81, .58, .34])]
    .map((value) => clamp(value, .07, .97)).sort((a, b) => b - a);
  const colors = [spec.color ?? '#568BDE', spec.secondaryColor ?? '#EAA46C', spec.accentColor ?? '#FDE2A0'];
  const angle = spec.metadata?.angleDeg ?? 0;
  return <g data-visual-evidence="density-cutaway" transform={`rotate(${angle})`}>
    <defs>
      <radialGradient id={`${id}-shell`} cx=".34" cy=".29"><stop stopColor={colors[0]} /><stop offset="1" stopColor={ink} /></radialGradient>
      <clipPath id={cut}><path d="M0 0L0 -107A107 107 0 0 1 107 0Z" /></clipPath>
    </defs>
    <circle r={100} fill={`url(#${id}-shell)`} stroke={colors[0]} strokeWidth="2" />
    <g clipPath={`url(#${cut})`}>
      <circle r={100} fill={colors[0]} />
      {radii.map((fraction, index) => <circle key={index} r={fraction * 100}
        fill={colors[(index + 1) % colors.length]} stroke={ink} strokeWidth="2.3" />)}
    </g>
    <path d="M0 -100V0H100" fill="none" stroke={colors[2]} strokeWidth="1.7" />
  </g>;
}

export function WaterTank({ id, spec, seconds }: PrimitiveProps) {
  const [fill = .62, density = .72] = spec.metadata?.diagramValues ?? [];
  const waterline = lerp(78, -78, clamp(fill));
  const color = spec.color ?? '#3BBFE4';
  const glass = spec.accentColor ?? '#A9EDF7';
  const caption = spec.metadata?.conceptualLabel ?? (spec.variant === 'conceptual' ? 'Minh họa khái niệm' : undefined);
  const captionWidth = caption ? clamp(caption.length * 9 + 24, 72, 194) : 0;
  const clip = `${id}-tank`;
  const wave = 3 * Math.sin(seconds * 2.3);
  const surface = `M-105 ${waterline}Q-52 ${waterline + wave} 0 ${waterline}T105 ${waterline}`;
  const sampleY = density >= 1 ? 58 : clamp(waterline + (clamp(density) - .5) * 34 + wave * .5, -69, 61);
  return <g data-visual-evidence="water-tank">
    <defs>
      <clipPath id={clip}><rect x="-105" y="-80" width="210" height="160" rx="9" /></clipPath>
      <linearGradient id={`${id}-liquid`} x2="0" y2="1"><stop stopColor={color} stopOpacity=".32" />
        <stop offset="1" stopColor={color} stopOpacity=".65" /></linearGradient>
    </defs>
    <rect x="-105" y="-80" width="210" height="160" rx="9" fill={ink} opacity=".7" />
    <g clipPath={`url(#${clip})`}>
      <path d={`${surface}V80H-105Z`} fill={`url(#${id}-liquid)`} />
      <path d={surface} fill="none" stroke={color} strokeWidth="2.2" />
      {spec.variant !== 'empty' && <rect x="-22" y={sampleY - 17} width="44" height="34" rx="6"
        fill={spec.secondaryColor ?? '#FFBA73'} stroke={glass} strokeWidth="1.5" />}
      <path d="M-95 -72V71M95 -72V71" stroke={glass} opacity=".38" />
    </g>
    <rect x="-105" y="-80" width="210" height="160" rx="9" fill="none" stroke={glass} strokeWidth="2.6" />
    {[-53, -27, 0, 27, 53].map((tick) => <path key={tick} d={`M84 ${tick}h13`} stroke={glass} opacity=".69" />)}
    {caption && <g data-tank-caption="conceptual">
      <rect x={-captionWidth / 2} y="-108" width={captionWidth} height="25" rx="12.5"
        fill={ink} fillOpacity=".94" stroke={glass} strokeOpacity=".55" />
      <DiagramLabel y={-90} color={glass} maxWidth={captionWidth - 20} fontSize={17}>{caption}</DiagramLabel>
    </g>}
  </g>;
}

export function ClockDial({ spec, seconds, visualChannels }: PrimitiveProps) {
  const ticks = spec.metadata?.rulerTicks ?? 12;
  const offset = spec.metadata?.angleOffsetDeg ?? 0;
  const rate = spec.metadata?.axialRotationDegPerSec ?? (spec.metadata?.angleDeg === undefined ? 30 : 0);
  const angle = offset + (visualChannels?.counterProgress === undefined
    ? (spec.metadata?.angleDeg ?? 0) + seconds * rate
    : visualChannels.counterProgress * (spec.metadata?.angleDeg ?? 360));
  const frame = spec.color ?? '#BCD9F3';
  const accent = spec.accentColor ?? '#FFD27E';
  return <g data-visual-evidence="clock-dial" data-dial-angle={angle}>
    <circle r="94" fill={spec.secondaryColor ?? ink} stroke={frame} strokeWidth="3.5" />
    <circle r="75" fill="none" stroke={frame} strokeOpacity=".22" />
    {Array.from({ length: ticks }, (_, index) => <path key={index}
      d={`M0 -85v${index * 4 % ticks === 0 ? 14 : 7}`} transform={`rotate(${index * 360 / ticks})`}
      stroke={frame} strokeWidth="2.6" strokeLinecap="round" />)}
    <path d="M0 17V-66" transform={`rotate(${angle})`} stroke={accent} strokeWidth="5" strokeLinecap="round" />
    <circle r="6" fill={accent} />
  </g>;
}

export function OceanCutaway({ id, spec, seconds }: PrimitiveProps) {
  const freeze = spec.metadata?.freezeProgress ?? 1;
  const boundary = -56 + 20 * freeze;
  const current = spec.color ?? '#69DAEF';
  const heat = spec.accentColor ?? '#FFC877';
  const surface = 'M-136 -57L-102 -69 -77 -64 -50 -77 -22 -61 3 -72 31 -64 58 -75 86 -60 108 -68 136 -57';
  return <g data-visual-evidence="ocean-cutaway" data-cutaway-layers="ice,liquid">
    <defs>
      <linearGradient id={`${id}-ocean`} x2="0" y2="1">
        <stop stopColor="#187995" /><stop offset=".43" stopColor="#104771" /><stop offset="1" stopColor="#091B39" />
      </linearGradient>
      <linearGradient id={`${id}-ice`} x2="0" y2="1">
        <stop stopColor="#E8FDFF" /><stop offset="1" stopColor="#79C8EE" />
      </linearGradient>
      <clipPath id={`${id}-basin`}><rect x="-136" y="-78" width="272" height="181" rx="12" /></clipPath>
    </defs>
    <rect x="-136" y="-78" width="272" height="181" rx="12" fill="#0B2947" stroke="#4D8FAD" strokeWidth="2" />
    <g clipPath={`url(#${id}-basin)`}>
      <rect x="-136" y={boundary} width="272" height={103 - boundary} fill={`url(#${id}-ocean)`} />
      <g fill="none" stroke={current} strokeLinecap="round">
        <path d={`M-136 ${boundary}Q-105 ${boundary - 8} -70 ${boundary}T0 ${boundary}T70 ${boundary}T140 ${boundary}`}
          strokeWidth="2" opacity={1 - freeze} />
        {[4, 27, 51].map((y, i) =>
          <path key={y} d={`M-140 ${y + 8}C-100 ${y - 14} -65 ${y + 17} -24 ${y + 3}S58 ${y - 13} 91 ${y + 2}S128 ${y + 13} 144 ${y}`}
            strokeWidth="2.5" opacity=".48" strokeDasharray="24 9 6 9" strokeDashoffset={(i % 2 ? 1 : -1) * seconds * 19} />)}
      </g>
      <g opacity={freeze}>
        <path d={`${surface}V${boundary}H-136Z`} fill={`url(#${id}-ice)`} />
        <path d={`M-102 -69L-90 ${boundary} -68 -55 -50 -77M-22 -61L-4 ${boundary} 14 -59 31 -64M58 -75L69 ${boundary} 87 -47 108 -68`}
          fill="none" stroke="#407BA8" strokeOpacity=".52" strokeWidth="2" />
        <path d={`M-136 ${boundary}H136`} stroke={heat} strokeOpacity=".25" strokeWidth="14" />
        <path d={`M-136 ${boundary}H136`} stroke="#D1FCFF" strokeWidth="2.5" />
      </g>
      <path d="M-136 77L-91 83 -51 74 -6 80 39 76 82 86 136 73V103H-136Z" fill="#11243C" stroke="#336179" strokeWidth="2" />
      <g fill="none" stroke={heat} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity={freeze}>
        {[-103, 103].map((x) => <g key={x} transform={`translate(${x} ${3 * Math.sin(seconds * 2 + x)})`}>
          <path d="M-12 62V-15Q-12 -24 0 -24Q12 -24 12 -15V17m-6 -7 6 7 6 -7" />
        </g>)}
      </g>
    </g>
    {freeze >= .6 && <DiagramLabel y={boundary - 6}>Băng biển</DiagramLabel>}
    <DiagramLabel y={26} maxWidth={178}>Nước lỏng</DiagramLabel>
  </g>;
}

export function HydrothermalVent({ id, spec, seconds, seed }: PrimitiveProps) {
  const intensity = spec.metadata?.plumeIntensity ?? .85;
  const showOrganisms = spec.metadata?.showOrganisms !== false;
  const warm = spec.accentColor ?? '#FFAB70';
  const organism = spec.secondaryColor ?? '#C8F881';
  const rng = mulberry32(seed);
  return <g data-visual-evidence="hydrothermal-vent" data-vent-organisms={showOrganisms ? '1' : undefined}>
    <defs>
      <linearGradient id={`${id}-deep`} x2="0" y2="1">
        <stop stopColor="#16415B" /><stop offset=".8" stopColor={spec.color ?? '#091A31'} />
      </linearGradient>
      <linearGradient id={`${id}-basalt`}>
        <stop stopColor="#577083" /><stop offset=".43" stopColor="#344357" /><stop offset="1" stopColor="#131C30" />
      </linearGradient>
      <linearGradient id={`${id}-minerals`} x2="0" y2="1">
        <stop stopColor={warm} stopOpacity="0" /><stop offset=".72" stopColor={warm} stopOpacity=".52" />
        <stop offset="1" stopColor="#FFF0BE" stopOpacity=".94" />
      </linearGradient>
    </defs>
    <rect x="-136" y="-98" width="272" height="196" rx="12" fill={`url(#${id}-deep)`} stroke="#41677B" strokeWidth="2" />
    <path d="M-125 68Q-84 51 -56 61T12 62Q44 65 69 58T126 68V86H-125Z" fill="#1C3045" stroke="#3A5062" strokeWidth="2" />
    <g opacity={intensity}>
      <path d={`M-14 -24C-14 -43 ${-44 + 11 * Math.sin(seconds)} -61 -31 -84H34C48 -61 4 -41 13 -23Z`}
        fill={`url(#${id}-minerals)`} />
      {Array.from({ length: 22 }, (_, i) => {
        const phase = (rng() + seconds * .46 % 1 + 1) % 1;
        const spread = rng() - .5;
        return <circle key={i} cx={spread * (14 + 87 * phase) + 8 * phase * Math.sin(seconds * 2 + i)}
          cy={-23 - phase * 65} r={1.7 + 1.9 * rng()} fill={warm} opacity={(1 - phase) * .9} />;
      })}
    </g>
    <path d="M-55 72L-34 51 -30 22 -18 6 -21 -18 -12 -26 10 -27 24 -18 22 -1 31 17 30 39 47 61 56 72Z"
      fill={`url(#${id}-basalt)`} stroke="#6D7B87" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M-14 -20Q0 -27 17 -21Q14 -14 -2 -15Z" fill="#101927" stroke={warm} strokeWidth="2" />
    <path d="M-39 60L-23 45 -18 18 -7 7 -4 -9M21 60L12 39 16 24 8 13" fill="none" stroke="#B19D8D" opacity=".58" strokeWidth="2" />
    {showOrganisms && <g fill={organism} stroke={organism} strokeLinecap="round">
      {[-87, -63, -39, 35, 52, 73, 94].map((x, i) => {
        const y = 54 - (i % 3) * 9 + 2 * Math.sin(seconds * 2 + i);
        return <g key={x} transform={`translate(${x} ${y}) rotate(${i * 57})`}>
          <ellipse rx="10" ry="7" stroke="none" opacity=".23" />
          <path d="M-4 0Q0 -3 4 0" fill="none" strokeWidth="4" />
        </g>;
      })}
    </g>}
  </g>;
}

export function TangentArrow({ spec, visualChannels }: PrimitiveProps) {
  const angle = spec.metadata?.angleDeg ?? 0;
  const length = spec.metadata?.lengthPx === undefined ? 126 : spec.metadata.lengthPx * 100 / spec.baseRadius;
  const head = Math.min(20, length * .42);
  const label = spec.metadata?.velocityLabel ?? spec.label;
  const color = spec.color ?? '#FFD77E';
  return <g data-visual-evidence="tangent-arrow">
    <g transform={`rotate(${angle})`} strokeLinecap="round">
      <path d={`M${length} 0h${Math.max(31, Math.min(72, length * .42))}`} fill="none"
        stroke={color} strokeWidth="3" strokeDasharray="8 8" opacity=".72" />
      <path d={`M0 0H${length - head / 2}`} stroke={ink} strokeWidth="13" />
      <path d={`M0 0H${length - head / 2}`} stroke={color} strokeWidth="6" />
      {visualChannels?.trailEmit !== undefined && <path d={`M0 0H${length - head / 2}`} pathLength={1}
        stroke="#FFFBDF" strokeWidth="3" strokeDasharray=".2 .8" strokeDashoffset={-visualChannels.trailEmit}
        opacity={.45 + .5 * clamp(visualChannels.pulse ?? .5)} />}
      <circle cx={length - head / 2} r={head * .86} fill={color} opacity=".23" />
      <path d={`M${length} 0l${-head} ${head * .63}v${-head * 1.26}Z`} fill={color}
        stroke="#FFF2C6" strokeWidth="1.6" strokeLinejoin="round" />
      <circle r="5" fill="#FFF2C6" stroke={ink} strokeWidth="2" />
    </g>
    {label && <DiagramLabel x={Math.cos(angle * radians) * length / 2}
      y={Math.sin(angle * radians) * length / 2 - 20} maxWidth={240} color={color}>{label}</DiagramLabel>}
  </g>;
}

export function GravityWaveRing({ spec, emitProgress = 1, visualChannels }: PrimitiveProps) {
  const progress = clamp(emitProgress);
  const color = spec.color ?? '#7DDBFF';
  const radius = 110 * progress;
  const label = spec.metadata?.speedLabel ?? spec.label ?? 'c';
  return <g data-visual-evidence="gravity-wave-ring" fill="none">
    {[.59, .79, 1].map((fraction, i) => <circle key={fraction} r={radius * fraction} stroke={color}
      strokeWidth={i === 2 ? 4 : 2} opacity={Math.min(1, progress * 10) * (.27 + i * .28)} />)}
    <circle r={radius} stroke={color} strokeWidth="13" opacity={.17 * progress} />
    {visualChannels?.spinPhase !== undefined && <circle r={radius * (visualChannels.spinPhase - Math.floor(visualChannels.spinPhase))}
      stroke={color} strokeWidth="3" opacity={clamp(visualChannels.pulse ?? .5) * progress} />}
    <g transform={`translate(${radius * Math.SQRT1_2} ${-radius * Math.SQRT1_2})`} opacity={Math.min(1, progress * 8)}>
      <circle r="5" fill="#F1FBFF" stroke={ink} strokeWidth="2" />
      <DiagramLabel y={-11} maxWidth={190}>{label}</DiagramLabel>
    </g>
  </g>;
}

export function DistanceTrack({ spec, emitProgress = 1 }: PrimitiveProps) {
  const progress = clamp(emitProgress);
  const half = spec.metadata?.lengthPx === undefined ? 114 : spec.metadata.lengthPx * 50 / spec.baseRadius;
  const x = -half + 2 * half * progress;
  const labelHalf = Math.max(half, 86);
  const color = spec.color ?? '#9DEBFF';
  const accent = spec.accentColor ?? '#FFD083';
  const { startLabel, endLabel, distanceLabel = spec.label } = spec.metadata ?? {};
  return <g data-visual-evidence="distance-track" data-ruler-visible="1">
    <path d={`M${-half} -13V13M${-half} 0H${half}M${half} -13V13`} fill="none" stroke={color} strokeWidth="3" />
    {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${half * ((i + 1) / 5 - 1)} 0v${i === 4 ? 13 : 8}`}
      stroke={color} strokeWidth="2" />)}
    <path d={`M${-half} 0H${x}`} stroke={accent} strokeWidth="4" />
    <circle cx={x} r="6" fill={accent} stroke={ink} strokeWidth="2" />
    {distanceLabel && <DiagramLabel y={-20} color={accent} maxWidth={240}>{distanceLabel}</DiagramLabel>}
    {startLabel && <DiagramLabel x={-labelHalf} y={38} anchor="start" maxWidth={labelHalf - 4}>{startLabel}</DiagramLabel>}
    {endLabel && <DiagramLabel x={labelHalf} y={38} anchor="end" maxWidth={labelHalf - 4}>{endLabel}</DiagramLabel>}
  </g>;
}

export function ObserverViewpoint({ id, spec, target }: PrimitiveProps) {
  const angle = spec.metadata?.angleDeg ?? (target ? Math.atan2(target.y, target.x) / radians : 0);
  const half = (spec.metadata?.fovDeg ?? 36) * radians / 2;
  const length = spec.metadata?.lengthPx !== undefined ? spec.metadata.lengthPx * 100 / spec.baseRadius
    : target ? Math.hypot(target.x, target.y) : 150;
  const x = length * Math.cos(half);
  const y = length * Math.sin(half);
  const color = spec.color ?? '#89DFFB';
  const label = spec.metadata?.viewLabel ?? spec.label;
  return <g data-visual-evidence="observer-viewpoint">
    <defs><linearGradient id={`${id}-fov`}>
      <stop stopColor={color} stopOpacity=".38" /><stop offset="1" stopColor={color} stopOpacity=".12" />
    </linearGradient></defs>
    <g transform={`rotate(${angle})`}>
      <path d={`M0 0L${x} ${-y}A${length} ${length} 0 0 1 ${x} ${y}Z`} fill={`url(#${id}-fov)`}
        stroke={color} strokeWidth="2" strokeOpacity=".7" />
      <path d={`M0 0H${length}`} stroke={color} strokeWidth="1.5" strokeDasharray="6 7" />
      <path d="M-13 0Q0 -14 13 0Q0 14 -13 0Z" fill={ink} stroke={color} strokeWidth="2.4" />
      <circle r="3.4" fill={color} />
    </g>
    {label && <DiagramLabel x={Math.cos(angle * radians) * length * .55}
      y={Math.sin(angle * radians) * length * .55 - 14} maxWidth={220}>{label}</DiagramLabel>}
  </g>;
}

export function LimbBeacon({ angle, color, radius, matrix, label }: {
  angle: number; color: string; radius: number; matrix?: Affine; label?: string;
}) {
  const dx = Math.cos(angle * radians);
  const dy = Math.sin(angle * radians);
  const rotation = matrix ? Math.atan2(matrix[1] * dx + matrix[3] * dy, matrix[0] * dx + matrix[2] * dy) / radians : angle;
  const rounded = Math.round(rotation * 1e6) / 1e6;
  const normalized = Number(((rounded % 360 + 360) % 360).toFixed(6));
  const slant = matrix ? Math.atan2(matrix[1], matrix[0]) / radians : 0;
  return <g data-surface-marker-angle={String(normalized)} transform={`translate(${radius * dx} ${radius * dy})`}>
    <g transform={`rotate(${angle})`}>
      <circle r="12" fill={color} opacity=".24" />
      <path d="M0 0H29M28 0V-14L14 -9V0Z" fill={color} stroke={ink} strokeWidth="5" strokeLinejoin="round" paintOrder="stroke" />
      <circle r="5" fill={color} stroke={ink} strokeWidth="2.5" />
      <circle r="2" fill="#FFFFFF" />
    </g>
    {label && <g transform={`rotate(${-slant})`}>
      <DiagramLabel x={Math.cos(rotation * radians) * 36} y={Math.sin(rotation * radians) * 36 - 11} maxWidth={180}>
        {label}
      </DiagramLabel>
    </g>}
  </g>;
}

export function SurfaceMarker({ spec, objectMatrix, surfaceRadius, surfaceMarker }: PrimitiveProps) {
  const { angleOffsetDeg = 0, markerColor = spec.color ?? '#FFD65E', markerLabel = spec.label } = spec.metadata ?? {};
  return <g data-visual-evidence="surface-marker" opacity={surfaceMarker?.opacity}>
    <LimbBeacon angle={surfaceMarker?.angle ?? angleOffsetDeg} color={markerColor}
      radius={surfaceMarker?.radius ?? surfaceRadius ?? 100} matrix={objectMatrix} label={markerLabel} />
  </g>;
}

const barPalette = ['#FFD98B', '#79DFFA', '#C0AFF8', '#7DEBCB', '#F6A68D', '#90B5FC', '#E6C995', '#F5A6CB', '#A8D88C', '#B1C5D9'];

function SemanticBarChart({ spec, progress }: { spec: PrimitiveProps['spec']; progress: number }) {
  const { bars = [], chartUnit } = spec.metadata ?? {};
  const baseline = 63;
  const chartHeight = 120;
  const maxValue = Math.max(0, ...bars.map(({ value }) => value));
  const valid = maxValue > 0 && bars.every(({ value }) => Number.isFinite(value) && value >= 0);
  const slotWidth = 232 / Math.max(1, bars.length);
  return <g data-visual-evidence="diagram-graph" data-diagram-kind="bar-chart">
    <line x1="-116" x2="116" y1={baseline} y2={baseline} stroke="#9DB4D8" strokeOpacity=".65" strokeWidth="1.4" />
    {chartUnit && <DiagramLabel y={-89} maxWidth={220} fontSize={16}>{chartUnit}</DiagramLabel>}
    {valid && bars.map((bar, index) => {
      const x = -116 + (index + .5) * slotWidth;
      const width = slotWidth * .68;
      const height = (bar.value / maxValue) * chartHeight * progress;
      const top = baseline - height;
      return <g key={index}>
        <rect data-diagram-bar="" x={x - width / 2} y={top} width={width} height={height}
          rx={Math.min(3, width * .12)} fill={bar.color ?? barPalette[index % barPalette.length]} />
        <DiagramLabel x={x} y={top - 7} maxWidth={slotWidth - 4} fontSize={16}>{bar.display ?? String(bar.value)}</DiagramLabel>
        <DiagramLabel x={x} y={baseline + 20} maxWidth={slotWidth - 4} fontSize={15}>{bar.label}</DiagramLabel>
      </g>;
    })}
  </g>;
}

export function DiagramGraph({ id, spec, seconds, motionFrame, visualChannels }: PrimitiveProps) {
  const metadata = spec.metadata;
  const kind = metadata?.diagramKind ?? 'line-graph';
  const progress = clamp(visualChannels?.drawProgress ?? segmentProgress(motionFrame ?? seconds * 30, 0, metadata?.drawOnDurationFrames ?? 60));
  const legacyBars = metadata?.diagramValues;
  if (metadata?.bars !== undefined || kind === 'bar-chart' &&
    (!legacyBars?.some((value) => value !== 0) || !legacyBars.every(Number.isFinite))) {
    return <SemanticBarChart spec={spec} progress={visualChannels?.drawProgress === undefined ? smoothstep(progress) : progress} />;
  }
  const values = metadata?.diagramValues?.length ? metadata.diagramValues : [2, 4, 3, 7, 6, 9];
  const range = Math.max(1, ...values.map(Math.abs));
  const normalized = values.map((value) => value / range);
  const low = Math.min(0, ...normalized);
  const high = Math.max(0, ...normalized);
  const yAt = (value: number) => 63 - (value - low) / Math.max(.001, high - low) * 120;
  const baseline = yAt(0);
  const phase = visualChannels?.spinPhase ?? seconds * .55;
  const travel = visualChannels?.trailEmit ?? seconds * .7;
  const pulse = clamp(visualChannels?.pulse ?? .6);
  const color = spec.color ?? '#79DFFA';
  const accent = spec.accentColor ?? '#FFD98B';
  const graphPath = kind === 'wave-pulse' ? Array.from({ length: 65 }, (_, i) => {
    const x = i / 64;
    const y = -Math.sin((x * 2.5 - phase) * Math.PI * 2) * (34 + 15 * Math.cos((x - phase) * Math.PI * 2));
    return `${i ? 'L' : 'M'}${-116 + x * 232} ${y}`;
  }).join('') : normalized.map((value, i) =>
    `${i ? 'L' : 'M'}${normalized.length < 2 ? 0 : -116 + i * 232 / (normalized.length - 1)} ${yAt(value)}`).join('');
  return <g data-visual-evidence="diagram-graph" data-diagram-kind={kind}>
    <defs><marker id={`${id}-vector-tip`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto">
      <path d="M0 0L10 5L0 10L2.5 5Z" fill={accent} />
    </marker></defs>
    {kind !== 'orbit-diagram' && <g fill="none" stroke={color}>
      {[0, 1, 2, 3, 4].map((index) => <path key={index} d={`M-116 ${-57 + index * 30}H116`} opacity=".24" />)}
      <path d={`M-116 -63V63M-116 ${kind === 'wave-pulse' ? 0 : baseline}H116`} opacity=".55" strokeWidth="1.4" />
    </g>}
    {(kind === 'line-graph' || kind === 'wave-pulse') && <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={graphPath} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - progress} stroke={color} strokeWidth="12" opacity={.12 + pulse * .12} />
      <path d={graphPath} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - progress} stroke={accent} strokeWidth="3.5" />
      {kind === 'line-graph' && normalized.map((value, i) => {
        const step = normalized.length < 2 ? .5 : i / (normalized.length - 1);
        return <circle key={i} cx={normalized.length < 2 ? 0 : -116 + step * 232} cy={yAt(value)} r="3.8" fill={accent}
          opacity={clamp((progress - Math.max(0, step - .03)) * 33.34)} />;
      })}
    </g>}
    {kind === 'bar-chart' && normalized.map((value, i) => {
      const width = 232 / normalized.length;
      const t = segmentProgress(progress, .28 * i / normalized.length, 1);
      const end = baseline + (yAt(value) - baseline) * t;
      return <rect key={i} x={-116 + (i + .13) * width} y={Math.min(baseline, end)}
        width={width * .74} height={Math.abs(end - baseline)} rx={Math.min(3, width * .12)} fill={i % 2 ? color : accent} />;
    })}
    {kind === 'vector-flow' && [-40, 0, 40].map((y, i) => {
      const x = -104 + progress * (190 - i * 22);
      const d = `M-104 ${y}Q-20 ${y + 18} ${x} ${y - 14 * progress}`;
      return <g key={y} fill="none" strokeLinecap="round" opacity={clamp(progress * 6)}>
        <path d={d} stroke={color} strokeWidth="11" opacity={.12 + pulse * .22} />
        <path d={d} stroke={color} strokeWidth="3" markerEnd={`url(#${id}-vector-tip)`} />
        <path d={d} pathLength={1} strokeDasharray=".15 .85" strokeDashoffset={-travel - i * .2}
          stroke={accent} strokeWidth="3.5" />
      </g>;
    })}
    {kind === 'orbit-diagram' && <g transform="rotate(-20)">
      <ellipse rx="103" ry="50" fill="none" stroke={color} strokeWidth="2" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - progress} />
      <circle r="15" fill={accent} />
      <circle cx={103 * Math.cos(phase * Math.PI * 2)} cy={50 * Math.sin(phase * Math.PI * 2)}
        r="6" fill={color} opacity={progress} />
    </g>}
  </g>;
}

export function SplitPanel({ spec }: PrimitiveProps) {
  const { orientation, leftTitle, rightTitle } = spec.metadata ?? {};
  const stacked = orientation === 'vertical';
  const x = stacked ? 124 : 140;
  const y = stacked ? 116 : 84;
  const pane = (second: boolean, title?: string) => {
    const left = !stacked && second ? 0 : -x;
    const top = stacked && second ? 0 : -y;
    const width = stacked ? x * 2 : x;
    const height = stacked ? y : y * 2;
    return <g>
      <rect x={left} y={top} width={width} height={height} fill={second ? spec.secondaryColor ?? '#E2BBFF' : spec.color ?? '#7ADBF9'} opacity=".11" />
      {title && <DiagramLabel x={left + width / 2} y={top + 28} maxWidth={width - 12}>{title}</DiagramLabel>}
    </g>;
  };
  return <g data-visual-evidence="split-panel">
    {pane(false, leftTitle)}
    {pane(true, rightTitle)}
    <rect x={-x} y={-y} width={2 * x} height={2 * y} fill="none" stroke="#8FB1C7" strokeWidth="2" rx="4" />
    <path d={stacked ? `M${-x} 0H${x}` : `M0 ${-y}V${y}`} stroke={spec.accentColor ?? '#D9F1FB'} strokeWidth="2" />
  </g>;
}
