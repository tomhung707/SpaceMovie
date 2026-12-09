
import React from 'react';
import type { CosmicBodySpec, CosmicSceneSpec } from '../../../contracts/brief.schema.ts';
import { clamp, ease } from '../rigs/geometry.ts';
import { diagramFont, plotHeight, plotWidth, starSample, type DiagramTheme } from './scene.ts';

function labelEms(text: string) {
  return Array.from(text.normalize('NFC')).reduce((total, glyph) =>
    total + (/\s/u.test(glyph) ? 0.34 : /[ilI1:.,']/u.test(glyph) ? 0.35
      : /[MW@%mw]/u.test(glyph) ? 1 : /\p{Ll}/u.test(glyph) ? 0.62 : 0.72), 0);
}

export function Label({ x, y, text, size, width, fill, weight = 600, anchor = 'middle', outline }: {
  x: number; y: number; text: string; size: number; width: number; fill: string;
  weight?: number; anchor?: 'start' | 'middle' | 'end'; outline?: string;
}) {
  const ems = labelEms(text);
  return <text x={x} y={y} textAnchor={anchor} fill={fill} fontFamily={diagramFont}
    stroke={outline} strokeWidth={outline ? 6 : undefined} strokeLinejoin={outline ? 'round' : undefined}
    paintOrder={outline ? 'stroke' : undefined}
    fontWeight={weight} style={{ fontVariantNumeric: 'tabular-nums' }} fontSize={Math.min(size, width / Math.max(1, ems))}>{text}</text>;
}

export function DiagramLabel({ text, size, width, y, ...props }: Omit<React.ComponentProps<typeof Label>, 'text'> & {
  text?: string;
}) {
  if (!text) return null;
  const lines: string[] = [];
  let line = '';
  for (const word of text.normalize('NFC').trim().split(/\s+/u)) {
    const candidate = line ? line + ' ' + word : word;
    if (labelEms(candidate) * size <= width) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const glyph of word) {
      if (labelEms(line + glyph) * size > width) {
        lines.push(line);
        line = '';
      }
      line += glyph;
    }
  }
  if (line) lines.push(line);
  return <g data-diagram-label="">
    {lines.map((text, index) => <Label key={index} {...{ ...props, size, width, text }} y={y + index * (size + 5)} />)}
  </g>;
}

export function Badge({ x, y, text, theme, width = 320, anchor = 'middle' }: {
  x: number; y: number; text: string; theme: DiagramTheme; width?: number;
  anchor?: 'start' | 'middle' | 'end';
}) {
  const badgeWidth = Math.min(width, Math.max(104, Array.from(text).length * 15 + 40));
  const center = x + (anchor === 'start' ? badgeWidth / 2 : anchor === 'end' ? -badgeWidth / 2 : 0);
  return <g data-cosmic-badge="" transform={`translate(${center} ${y})`}>
    <rect x={-badgeWidth / 2} y={-20} width={badgeWidth} height={40} rx={20}
      fill={theme.ink} stroke={theme.secondary} strokeOpacity={0.46} />
    <Label x={0} y={8} text={text} size={26} width={badgeWidth - 34} fill={theme.secondary} />
  </g>;
}

export function Starfield({ id, seed, time, width, height, theme }: {
  id: string; seed: number; time: number; width: number; height: number; theme: DiagramTheme;
}) {
  const glow = `${id}-sky`;
  const haze = `${id}-atmosphere`;
  const centerX = width / 2;
  const centerY = height * 0.46;
  const extent = Math.min(width, height);
  const colors = [theme.muted, theme.secondary, theme.highlight];
  return <g aria-hidden="true">
    <defs>
      <radialGradient id={glow} cx="50%" cy="44%" r="74%">
        <stop offset="0" stopColor={theme.ground} />
        <stop offset="0.57" stopColor={theme.paper} />
        <stop offset="1" stopColor={theme.ink} />
      </radialGradient>
      <radialGradient id={haze}>
        <stop offset="0" stopColor={theme.secondary} stopOpacity={0.14} />
        <stop offset="0.56" stopColor={theme.secondary} stopOpacity={0.045} />
        <stop offset="1" stopColor={theme.secondary} stopOpacity={0} />
      </radialGradient>
    </defs>
    <rect width={width} height={height} fill={`url(#${glow})`} />
    <ellipse cx={centerX} cy={centerY} rx={width * 0.52} ry={height * 0.43} fill={`url(#${haze})`} />
    {[0.37, 0.45, 0.53].map((radius) => <circle key={radius} cx={centerX} cy={centerY}
      r={extent * radius} fill="none" stroke={theme.secondary} opacity={0.08} strokeWidth={1.4} />)}
    {[90, 45, 16].map((count, layer) => <g key={layer} fill={colors[layer]}>
      {Array.from({ length: count }, (_, index) => {
        const star = index + 100 * layer;
        const x = starSample(seed, star, 0) * width;
        const y = starSample(seed, star, 1) * height;
        const phase = starSample(seed, star, 2);
        const r = 0.9 + layer * 0.85 + phase * 1.4;
        const opacity = (0.25 + layer * 0.12) * (0.73 + 0.27 * Math.cos(time * (0.65 + phase) + phase * 14));
        return layer < 2
          ? <circle key={star} cx={x} cy={y} r={r} opacity={opacity} />
          : <path key={star} transform={`translate(${x} ${y}) scale(${r})`} opacity={opacity}
              d="M0 -2.2 L.46 -.46 2.0 0 .46 .46 0 2.2 -.46 .46 -2 0 -.46 -.46Z" />;
      })}
    </g>)}
  </g>;
}

export function PlotFrame({ theme }: { theme: DiagramTheme }) {
  return <g aria-hidden="true">
    <rect x="1" y="1" width={plotWidth - 2} height={plotHeight - 2} rx="25"
      fill={theme.ink} fillOpacity={0.49} stroke={theme.muted} strokeOpacity={0.23} />
    <path d="M24 46V24h24 M912 24h24v22 M24 504v22h24 M912 526h24v-22"
      fill="none" stroke={theme.secondary} strokeWidth="2" strokeOpacity={0.51} strokeLinecap="round" />
    <path d="M63 24h72 M825 526h72" stroke={theme.muted} strokeOpacity={0.37} strokeDasharray="3 8" />
  </g>;
}

export function ProbeShape({ fill, light, dark }: { fill: string; light: string; dark: string }) {
  return <>
    <path d="M0 -52 44 -25 52 14 0 53 -52 14 -44 -25Z" fill={dark} stroke={fill} strokeWidth="3" />
    <path d="M0 -35 27 0 0 35 -27 0Z" fill={fill} fillOpacity=".19" stroke={light} strokeWidth="2" />
    <path d="M-44 -15h-19v25h16 M44 -15h19v25H47 M-10 -12h20 M-15 0h30 M-10 12h20"
      fill="none" stroke={fill} strokeWidth="3" strokeLinecap="round" />
  </>;
}

export function GuideProbe({ x, y, time, theme, scale = 1 }: {
  x: number; y: number; time: number; theme: DiagramTheme; scale?: number;
}) {
  const beamAngle = 14 * Math.sin(time * 1.65);
  return <g data-asset="guide-probe-v1" transform={`translate(${x} ${y + 5 * Math.sin(time * 2)}) scale(${scale})`}>
    <path d="M67 0L172 -34V34Z" fill={theme.secondary} fillOpacity=".12"
      stroke={theme.secondary} strokeOpacity=".45" transform={`rotate(${beamAngle} 67 0)`} />
    <path d="M79 0h85" stroke={theme.secondary} strokeDasharray="3 10" strokeLinecap="round" strokeOpacity=".62" />
    <ProbeShape fill={theme.secondary} light={theme.highlight} dark={theme.ink} />
  </g>;
}

export function Body({ body, x, y, r, theme, showOrbitalDetails = true }: {
  body: CosmicBodySpec; x: number; y: number; r: number; theme: DiagramTheme; showOrbitalDetails?: boolean;
}) {
  const { color, kind } = body;
  const light = body.secondaryColor ?? theme.highlight;
  const transform = `translate(${x} ${y}) scale(${r / 100})`;
  if (kind === 'probe') return <g data-celestial-body={kind} transform={`translate(${x} ${y}) scale(${r / 65})`}>
    <ProbeShape fill={color} light={light} dark={theme.ink} />
  </g>;
  if (kind === 'orbit-ring') return <g data-celestial-body={kind} transform={transform} fill="none" stroke={color} strokeWidth="5">
    <ellipse rx="100" ry="57" />
    <ellipse rx="76" ry="43" strokeOpacity=".48" strokeDasharray="7 11" />
  </g>;
  if (kind === 'black-hole') return <g data-celestial-body={kind} transform={transform}>
    {showOrbitalDetails && <ellipse rx="140" ry="46" transform="rotate(-16)" fill="none" stroke={color} strokeWidth="8" opacity=".56" />}
    <circle r="94" fill={theme.ink} stroke={color} strokeWidth="7" />
    {showOrbitalDetails && <path d="M-109 29Q-8 68 123 -38" fill="none" stroke={light} strokeWidth="5" opacity=".8" />}
  </g>;
  return <g data-celestial-body={kind} transform={transform}>
    {kind === 'comet' && <path d="M-275 46Q-140 -92 -28 -82L35 64Q-108 99 -275 46Z"
      fill={color} opacity=".27" />}
    {kind === 'star' && <>
      <circle r="132" fill={color} fillOpacity=".1" />
      <circle r="117" fill={color} fillOpacity=".18" stroke={color} strokeWidth="1.5" strokeOpacity=".35" />
    </>}
    {kind === 'ringed-planet' && showOrbitalDetails && <ellipse rx="143" ry="39" transform="rotate(-18)"
      fill="none" stroke={light} strokeWidth="9" strokeOpacity=".55" />}
    <circle r="100" fill={color} stroke={light} strokeWidth="2" strokeOpacity=".4" />
    <path d="M-62 -78A100 100 0 0 1 62 78A108 108 0 0 0 -62 -78Z" fill={theme.ink}
      opacity={kind === 'star' ? 0.18 : 0.49} />
    <path d="M-79 -23Q-58 -61 -23 -72" fill="none" stroke={light} strokeOpacity=".55"
      strokeWidth="4" strokeLinecap="round" />
    {kind === 'moon' && <path d="M-57 28a11 11 0 1 0 22 0 11 11 0 1 0-22 0 M3 -38a15 15 0 1 0 30 0 15 15 0 1 0-30 0"
      fill={theme.ink} opacity=".19" />}
    {kind === 'ringed-planet' && showOrbitalDetails && <path d="M-135 55Q-18 78 125 -43" fill="none" stroke={light}
      strokeWidth="8" strokeOpacity=".8" strokeLinecap="round" />}
  </g>;
}

export function ContinuityFocus({ scene, theme, progress, target, x, y, r, children }: {
  scene: CosmicSceneSpec; theme: DiagramTheme; progress: number; target: string;
  x: number; y: number; r: number; children: React.ReactNode;
}) {
  const { persistBodyId, transitionMotion, focusTarget } = scene.continuity ?? {};
  const persistent = target === persistBodyId;
  const focused = target === focusTarget;
  if (!persistent && !focused) return children;

  const entry = 1 - ease(clamp(progress / 0.26, 0, 1));
  const exit = ease(clamp((progress - 0.77) / 0.23, 0, 1));
  const emphasis = Math.max(entry, exit * 0.6);
  const zoom = transitionMotion === 'zoom-in' ? 1 - 0.16 * entry + 0.055 * exit
    : transitionMotion === 'zoom-out' ? 1 + 0.12 * entry - 0.10 * exit
      : transitionMotion === 'morph' ? 1 - 0.08 * entry - 0.035 * exit : 1;
  const pan = transitionMotion === 'pan-down' ? 24 * exit - 27 * entry : 0;
  const scale = persistent ? zoom : 1;
  const drift = persistent ? pan : 0;
  return <g data-continuity-target={target} data-transition-motion={transitionMotion}
    transform={`translate(${x} ${y + drift}) scale(${scale}) translate(${-x} ${-y})`}>
    {focused && <circle cx={x} cy={y} r={r + 6 + emphasis * 8} fill="none" stroke={theme.secondary}
      strokeWidth="2" strokeOpacity={0.12 + 0.36 * emphasis} />}
    {children}
  </g>;
}

export function GhostStar({ x, y, r, color, opacity = 1 }: {
  x: number; y: number; r: number; color: string; opacity?: number;
}) {
  return <g data-celestial-state="extinguished" opacity={opacity} fill="none" stroke={color}>
    <circle cx={x} cy={y} r={r} strokeWidth="3" strokeDasharray="5 9" />
    <circle cx={x} cy={y} r={r + 12} strokeWidth="10" strokeOpacity=".13" />
  </g>;
}
