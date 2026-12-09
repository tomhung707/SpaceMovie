
import React from 'react';
import { clamp, ease } from '../rigs/geometry.ts';
import { Body, GuideProbe, Label } from './CosmicGraphics.tsx';
import type { DiagramProps } from './CelestialDiagrams.tsx';
import { diagramBody } from './scene.ts';

const tau = 2 * Math.PI;

function point(x: number, y: number, r: number, angle: number) {
  return `${x + r * Math.cos(angle)} ${y + r * Math.sin(angle)}`;
}

export function GravityDiagram({ scene, theme, progress }: DiagramProps) {
  const cx = 480;
  const cy = 283;
  const release = ease(clamp((progress - 0.48) / 0.47, 0, 1));
  const depth = 111 - release * 86;
  const body = scene.bodies?.[0] ?? diagramBody('planet', '', theme.secondary, 14);
  const dip = (r: number) => depth * Math.exp(-Math.pow(r / 143, 2));
  const gridPoint = (r: number, angle: number) =>
    `${cx + r * Math.cos(angle)} ${cy + r * 0.41 * Math.sin(angle) + dip(r)}`;
  const radii = Array.from({ length: 10 }, (_, i) => 36 * (i + 1));
  return <g>
    <path d="M480 52v422" stroke={theme.muted} strokeOpacity=".36" strokeDasharray="5 9" />
    {radii.map((r, i) => <ellipse key={r} cx={cx} cy={cy + dip(r)} rx={r} ry={r * 0.41}
      stroke={i < 3 ? theme.secondary : theme.muted} strokeOpacity={i < 3 ? 0.69 : 0.43} strokeWidth="1.8" fill="none" />)}
    {Array.from({ length: 24 }, (_, i) => <polyline key={i}
      points={[0, ...radii].map((r) => gridPoint(r, i * tau / 24)).join(' ')}
      stroke={theme.muted} strokeOpacity=".33" strokeWidth="1.35" fill="none" />)}
    {progress > 0.48 && <ellipse cx={cx} cy={cy + dip(45 + release * 310)}
      rx={45 + release * 310} ry={(45 + release * 310) * 0.41}
      fill="none" stroke={theme.accent} strokeWidth="5" opacity={0.86 * (1 - release)} />}
    <Body body={body} x={cx} y={157} r={clamp(body.radiusPct * 3.9, 25, 80)} theme={theme} />
    {body.label && <Label x={cx} y={493} text={body.label} size={25} width={510} fill={theme.highlight} />}
  </g>;
}

export function CutawayDiagram({ scene, theme, progress }: DiagramProps) {
  const cx = 346;
  const cy = 273;
  const startAngle = -Math.PI * 0.28;
  const endAngle = Math.PI * 0.28;
  const cut = 0.22 + ease(clamp(progress * 2.3, 0, 1)) * 0.78;
  const layers = [
    { r: 181, color: theme.secondary, label: 'Lớp vỏ', callout: 115 },
    { r: 144, color: theme.accent, label: 'Lớp phủ', callout: 269 },
    { r: 74, color: theme.highlight, label: 'Lõi', callout: 419 },
  ].map((layer, i) => ({ ...layer, label: scene.bodies?.[i]?.label ?? layer.label, color: scene.bodies?.[i]?.color ?? layer.color }));
  const body = scene.bodies?.[0] ?? diagramBody('planet', '', theme.secondary, 30);
  return <g>
    <ellipse cx={cx} cy={cy} rx="218" ry="218" fill="none" stroke={theme.muted} strokeOpacity=".3" strokeDasharray="4 10" />
    <Body body={{ ...body, kind: 'planet' }} x={cx} y={cy} r={181} theme={theme} />
    <g opacity={cut}>
      {layers.map(({ r, color }) => <path key={r}
        d={`M${cx} ${cy} L${point(cx, cy, r, startAngle)} A${r} ${r} 0 0 1 ${point(cx, cy, r, endAngle)}Z`}
        stroke={theme.ink} strokeWidth="3" fill={color} />)}
      <path d="M449 246q29 -30 49 -4t-22 16 M452 308q22 21 43 0t-12 -11"
        fill="none" stroke={theme.highlight} strokeOpacity=".48" strokeWidth="4" strokeLinecap="round" />
    </g>
    {layers.map(({ color, label, callout, r }, i) => {
      const angle = (i - 1) * 0.63;
      const surface = point(cx, cy, i === 0 ? r - 14 : r - 20, angle);
      // The lowest leader leaves the wedge downwards to avoid crossing its neighbor.
      const bend = i === 2 ? '477 408' : i === 0 ? '574 115' : '561 269';
      return <g key={r} opacity={cut}>
        <path d={`M${surface}L${bend}L631 ${callout}h30`} stroke={color} strokeWidth="2" fill="none" />
        <circle cx={cx + (i === 0 ? r - 14 : r - 20) * Math.cos(angle)}
          cy={cy + (i === 0 ? r - 14 : r - 20) * Math.sin(angle)} r="4" fill={theme.ink} stroke={color} strokeWidth="2" />
        <rect x="661" y={callout - 23} width="227" height="46" rx="12"
          fill={theme.ink} stroke={color} strokeOpacity=".66" />
        <Label x={775} y={callout + 8} text={label} size={25} width={200} fill={theme.highlight} />
      </g>;
    })}
  </g>;
}

export function TimelineDiagram({ scene, theme, progress }: DiagramProps) {
  const milestones = scene.bodies?.length ? scene.bodies : [
    diagramBody('star', 'Bắt đầu', theme.accent, 12),
    diagramBody('planet', 'Tiếp diễn', theme.secondary, 10),
    diagramBody('moon', 'Kết thúc', theme.muted, 8),
  ];
  const y = 288;
  const left = milestones.length > 1 ? 111 : 480;
  const right = milestones.length > 1 ? 849 : 480;
  const front = left + progress * (right - left);
  const active = Math.round(progress * (milestones.length - 1));
  const cell = Math.min(212, (right - left) / Math.max(1, milestones.length - 1) + 14);
  return <g>
    <path d={`M${left} ${y}H${right}`} stroke={theme.muted} strokeOpacity=".35" strokeWidth="5" strokeLinecap="round" />
    <path d={`M${left} ${y}H${front}`} stroke={theme.secondary} strokeWidth="5" strokeLinecap="round" />
    <circle cx={front} cy={y} r="5" fill={theme.highlight} />
    {milestones.map((body, i) => {
      const x = left + i * (right - left) / Math.max(1, milestones.length - 1);
      const top = i % 2 === 0 || milestones.length < 4;
      const bodyY = top ? 181 : 402;
      const labelY = top ? 100 : 487;
      const selected = i === active;
      return <g key={i} opacity={i <= active ? 1 : 0.57}>
        <path d={`M${x} ${y}V${bodyY}`} stroke={selected ? theme.accent : theme.muted} strokeDasharray="3 8" />
        {selected && <circle cx={x} cy={y} r="19" fill="none" stroke={theme.accent} strokeOpacity=".7" strokeWidth="2" />}
        <circle cx={x} cy={y} r="9" fill={selected ? theme.accent : theme.ink} stroke={theme.secondary} strokeWidth="2" />
        <Body body={body} x={x} y={bodyY} r={clamp(body.radiusPct * 2.2, 14, 43)} theme={theme} />
        <Label x={x} y={labelY} text={body.label} size={25} width={milestones.length === 1 ? 500 : cell}
          fill={selected ? theme.highlight : theme.muted} />
      </g>;
    })}
  </g>;
}

export function FactDiagram({ scene, theme, time, motion }: DiagramProps) {
  const ripple = 0.5 - 0.5 * Math.cos(time * 5);
  const emphasis = scene.metricValue ?? scene.bodies?.[0]?.label ?? scene.headline;
  return <g>
    {[184, 204, 226].map((r, i) => <ellipse key={r} cx="480" cy="249" rx={r * 1.59}
      ry={r * 0.8 + (motion === 'pulse-callout' ? ripple * 5 : 0)} transform="rotate(-12 480 249)"
      fill="none" stroke={i === 1 ? theme.secondary : theme.muted} strokeOpacity={i === 1 ? 0.4 : 0.18}
      strokeDasharray={i === 1 ? '4 10' : undefined} strokeWidth="1.8" />)}
    <path d="M167 258h45 M748 258h45 M480 61v34 M480 414v34"
      stroke={theme.secondary} strokeOpacity=".48" strokeWidth="2" />
    {emphasis && <Label x={480} y={269} text={emphasis} size={142} width={750} fill={theme.highlight} weight={740} />}
    {scene.metricUnit && <Label x={480} y={330} text={scene.metricUnit} size={29} width={670} fill={theme.secondary} />}
    {scene.showGuideProbe && <GuideProbe x={198} y={405} time={time} theme={theme} scale={0.83} />}
  </g>;
}
