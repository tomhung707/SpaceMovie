import React from 'react';
import { clamp, ease } from '../rigs/geometry.ts';
import type { DiagramProps } from './CelestialDiagrams.tsx';
import { Body, DiagramLabel } from './CosmicGraphics.tsx';
import { diagramBody, plotWidth, portraitDiagramSize, starSample } from './scene.ts';

const tau = Math.PI * 2;
type Point = [x: number, y: number];

function Arrow({ points, color, kind, dash, pulse, blocked = false }: {
  points: Point[]; color: string; kind: string; dash?: string; pulse?: number; blocked?: boolean;
}) {
  const tip = points[points.length - 1];
  const previous = points[points.length - 2];
  const angle = Math.atan2(tip[1] - previous[1], tip[0] - previous[0]) * 180 / Math.PI;
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let distance = (pulse ?? 0) * lengths.reduce((total, length) => total + length, 0);
  let segment = 0;
  while (segment < lengths.length - 1 && distance > lengths[segment]) {
    distance -= lengths[segment++];
  }
  const from = points[segment];
  const to = points[segment + 1];
  const fraction = lengths[segment] ? distance / lengths[segment] : 0;
  return <g data-diagram-arrow={kind}>
    <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth="4"
      strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
    <g transform={`translate(${tip.join(' ')}) rotate(${angle})`}>
      {blocked
        ? <path d="M-7 -8L7 8M-7 8L7 -8" stroke={color} strokeWidth="4" strokeLinecap="round" />
        : <path d="M0 0L-17 -8v16Z" fill={color} />}
    </g>
    {pulse !== undefined && <circle cx={from[0] + (to[0] - from[0]) * fraction}
      cy={from[1] + (to[1] - from[1]) * fraction} r="6" fill={color} />}
  </g>;
}

export function BoundaryCrossing({ scene, theme, progress, time, portrait }: DiagramProps) {
  const { boundaryMode = 'one-way-horizon', boundaryLabel, inboundLabel, outboundLabel } = scene.visualParams ?? {};
  const horizon = boundaryMode === 'one-way-horizon';
  const trapped = boundaryMode === 'radiation-trap';
  const body = scene.bodies?.[0] ?? diagramBody(horizon ? 'black-hole' : 'planet', '', theme.accent, 24);
  const probe = horizon ? scene.bodies?.[1] : undefined;
  const width = portrait ? portraitDiagramSize : plotWidth;
  const x = width / 2;
  const y = portrait ? 390 : 267;
  const r = clamp(body.radiusPct * 4.5, 75, 120);
  const edge = horizon ? r * 0.94 : r + (trapped ? 33 : 15);
  const inbound: Point[] = [[57, y], [horizon ? x - 33 : x - r, y]];
  const rightSurface = x + Math.sqrt(r * r - 36 * 36);
  const rightEdge = x + Math.sqrt(edge * edge - 36 * 36);
  const outbound: Point[] = horizon ? [[x + 22, y - 36], [rightEdge - 12, y - 36]]
    : trapped ? [[rightSurface, y - 36], [rightEdge - 4, y - 36], [x + edge - 6, y + 23], [x + r * 0.7, y + r * 0.7]]
    : [[rightSurface, y - 36], [width - 57, y - 36]];
  const incomingColor = horizon ? theme.secondary : theme.highlight;
  const outgoingColor = theme.accent;
  const bodyLabelY = y + 54;
  const boundaryLabelY = y + (portrait ? 224 : 195);

  return <g data-semantic-diagram="boundary-crossing" data-boundary-mode={boundaryMode}>
    {!horizon && <circle cx={x} cy={y} r={edge - (trapped ? 10 : 0)} fill="none" stroke={outgoingColor}
      strokeWidth={trapped ? 23 : 3} strokeOpacity={trapped ? 0.24 : 0.35} />}
    <Body {...{ body, x, y, r, theme }} showOrbitalDetails={!horizon} />
    <circle data-boundary-edge="" cx={x} cy={y} r={edge} fill="none"
      stroke={horizon ? body.color : outgoingColor} strokeWidth="2.5" strokeDasharray={trapped ? undefined : '6 7'} />
    <Arrow points={inbound} color={incomingColor} kind="inbound" pulse={(time * 0.8) % 1} />
    <Arrow points={outbound} color={outgoingColor} kind={horizon ? 'blocked' : trapped ? 'returned' : 'escape'}
      dash={horizon ? '6 7' : undefined} blocked={horizon} pulse={horizon ? undefined : (time * 0.9) % 1} />
    {probe && <Body body={probe} x={57 + (x - 90) * ease(progress)} y={y - 3} r={23}
      theme={theme} />}
    <DiagramLabel x={width * 0.24} y={portrait ? 123 : 92} width={width * 0.38} size={27}
      text={inboundLabel} fill={incomingColor} />
    <DiagramLabel x={width * 0.76} y={portrait ? 123 : 92} width={width * 0.38} size={27}
      text={outboundLabel} fill={outgoingColor} />
    <DiagramLabel x={x} y={bodyLabelY} width={width - 120} size={24} text={body.label}
      fill={theme.highlight} outline={theme.ink} />
    {boundaryLabel && <g>
      <path d={`M${x - 22} ${boundaryLabelY - 42}h44`} stroke={outgoingColor} strokeWidth="2" />
      <DiagramLabel x={x} y={boundaryLabelY} width={width - 120} size={27} text={boundaryLabel} fill={theme.highlight} />
    </g>}
  </g>;
}

export function DualClock({ scene, theme, progress, portrait }: DiagramProps) {
  const params = scene.visualParams ?? {};
  const width = portrait ? portraitDiagramSize : plotWidth;
  const y = portrait ? 365 : 237;
  const r = portrait ? 119 : 106;
  const clocks = [
    { side: 'left', body: scene.bodies?.[0], label: params.leftClockLabel ?? scene.bodies?.[0]?.label, rate: params.leftClockRate ?? 1,
      note: params.leftClockNote, color: scene.bodies?.[0]?.color ?? theme.secondary },
    { side: 'right', body: scene.bodies?.[1], label: params.rightClockLabel ?? scene.bodies?.[1]?.label, rate: params.rightClockRate ?? 1,
      note: params.rightClockNote, color: scene.bodies?.[1]?.color ?? theme.accent },
  ];

  return <g data-semantic-diagram="dual-clock">
    <path d={`M${width / 2} ${y - r - 21}v${2 * r + 42}`} stroke={theme.muted}
      strokeOpacity=".4" strokeDasharray="4 9" />
    {clocks.map(({ side, body, label, rate, note, color }, i) => {
      const x = width * (i === 0 ? 0.27 : 0.73);
      const angle = progress * rate * tau;
      return <g key={side}>
        <DiagramLabel x={x} y={y - r - (portrait ? 91 : 57)} text={label} width={width * 0.45} size={26} fill={theme.highlight} />
        <g data-clock={side} transform={`translate(${x} ${y + 23})`}
          opacity={rate < 0.5 ? 1 - 0.31 * ease(progress) : 1}>
          <circle r={r} fill={theme.ink} stroke={color} strokeWidth="3" />
          {Array.from({ length: 12 }, (_, tick) => <path key={tick}
            d={`M0 ${14 - r}V${tick % 3 === 0 ? 28 - r : 22 - r}`}
            transform={`rotate(${tick * 30})`} stroke={color} strokeWidth={tick % 3 === 0 ? 3 : 2} />)}
          <path d={`M0 0L${Math.sin(angle / 12) * r * 0.48} ${-Math.cos(angle / 12) * r * 0.48}`}
            stroke={theme.muted} strokeWidth="6" strokeLinecap="round" />
          <path data-clock-hand="" d={`M0 0L${Math.sin(angle) * r * 0.73} ${-Math.cos(angle) * r * 0.73}`}
            stroke={color} strokeWidth="4" strokeLinecap="round" />
          <circle r="6" fill={theme.highlight} />
        </g>
        {body && <Body {...{ body, x, theme }} y={y + r + 42} r={12} />}
        <DiagramLabel x={x} y={y + r + 79} text={note} width={width * 0.45} size={26} fill={theme.muted} />
      </g>;
    })}
  </g>;
}

export function TidalDeformation({ scene, theme, progress, portrait, seed }: DiagramProps) {
  const { stretchFactor = 1, shatterIntoFragments, nearForceLabel, farForceLabel } = scene.visualParams ?? {};
  const [center = diagramBody('black-hole', '', theme.accent, 22),
    object = diagramBody('moon', '', theme.secondary, 13)] = scene.bodies ?? [];
  const width = portrait ? portraitDiagramSize : plotWidth;
  const x = width * 0.23;
  const y = portrait ? 394 : 268;
  const centerR = clamp(center.radiusPct * 4.2, 58, 102);
  const objectX = width * 0.68;
  const objectR = clamp(object.radiusPct * 2.25, 17, 36);
  const stretch = 1 + (stretchFactor - 1) * ease(progress);
  const nearX = objectX - objectR * stretch;
  const farX = objectX + objectR * stretch;
  const nearLength = Math.min(102, (nearX - x - centerR) * 0.82);
  // The two arrows share one display scale and use inverse-square falloff.
  const farLength = nearLength * ((nearX - x) / (farX - x)) ** 2;
  const nearY = y - 118;
  const farY = y - 63;
  const breakup = shatterIntoFragments ? ease(clamp((progress - 0.23) / 0.65, 0, 1)) : 0;
  const nearColor = theme.accent;
  const farColor = theme.secondary;

  return <g data-semantic-diagram="tidal-deformation">
    <path d={`M${x} ${y}H${width - 52}`} stroke={theme.muted} strokeOpacity=".35" strokeDasharray="4 10" />
    <Body body={center} {...{ x, y, theme }} r={centerR} showOrbitalDetails={center.kind !== 'black-hole'} />
    <g opacity={1 - breakup} data-tidal-object="" transform={`translate(${objectX} ${y}) scale(${stretch} 1) translate(${-objectX} ${-y})`}>
      <Body body={object} x={objectX} y={y} r={objectR} theme={theme} />
    </g>
    {shatterIntoFragments && <g data-tidal-fragments="" opacity={breakup}>
      {Array.from({ length: 14 }, (_, i) => {
        const radial = 2 * starSample(seed, i, 11) - 1;
        const transverse = 2 * starSample(seed, i, 12) - 1;
        const px = objectX + radial * (objectR * stretch + 70 * breakup);
        const py = y + transverse * (objectR + 39 * breakup);
        const size = 3 + starSample(seed, i, 13) * 8;
        return <path key={i} d="M-1 -.2L-.22 -.87L.95 -.55L.72 .74L-.36 .93Z" fill={object.color}
          transform={`translate(${px} ${py}) rotate(${360 * starSample(seed, i, 14) + 90 * breakup}) scale(${size})`} />;
      })}
    </g>}
    <path d={`M${nearX} ${nearY}V${y - 11} M${farX} ${farY}V${y - 11}`}
      stroke={theme.muted} strokeOpacity=".54" strokeDasharray="3 5" />
    <Arrow points={[[nearX, nearY], [nearX - nearLength, nearY]]} color={nearColor} kind="near-force" />
    <Arrow points={[[farX, farY], [farX - farLength, farY]]} color={farColor} kind="far-force" />
    <DiagramLabel x={x} y={y + centerR + 40} text={center.label} width={width * 0.34} size={25} fill={theme.muted} />
    <DiagramLabel x={objectX} y={y + centerR + 40} text={object.label} width={width * 0.47} size={25} fill={theme.muted} />
    <DiagramLabel x={width * 0.25} y={y + 186} text={nearForceLabel} width={width * 0.44} size={26} fill={nearColor} />
    <DiagramLabel x={width * 0.75} y={y + 186} text={farForceLabel} width={width * 0.44} size={26} fill={farColor} />
  </g>;
}

export function ParticleField({ scene, theme, time, portrait, seed }: DiagramProps) {
  const { particleCount = 100, bandInnerPct = 32, bandOuterPct = 76, gapLabel,
    plumeMoonLabel, plumeTargetLabel } = scene.visualParams ?? {};
  const body = scene.bodies?.[0] ?? diagramBody('ringed-planet', '', theme.accent, 20);
  const plume = plumeMoonLabel || plumeTargetLabel;
  const width = portrait ? portraitDiagramSize : plotWidth;
  const x = width / 2;
  const y = portrait ? 368 : 248;
  const squash = 0.45;
  const extent = portrait ? 310 : 370;
  const inner = extent * Math.min(bandInnerPct, bandOuterPct) / 100;
  const outer = extent * Math.max(bandInnerPct, bandOuterPct) / 100;
  const bodyR = clamp(body.radiusPct * 4.15, 51, 102);
  const gap = (inner + outer) / 2;
  const gapHalf = gapLabel ? Math.min(10, (outer - inner) * 0.12) : 0;
  const position = (radius: number, angle: number): Point =>
    [x + radius * Math.cos(angle), y + radius * squash * Math.sin(angle)];
  const [gapX, gapY] = position(gap, 2.55);
  const plumeR = outer + 37;
  const streamR = outer + 71;
  const [moonX, moonY] = position(plumeR, -0.34);
  const [targetX, targetY] = position(streamR, -1.26);
  const streamColor = theme.secondary;
  const moon = scene.bodies?.find(({ label }, i) => i > 0 && label === plumeMoonLabel)
    ?? diagramBody('moon', '', streamColor, 8);
  const shepherd = diagramBody('moon', '', theme.highlight, 7);
  const streamPoint = (t: number) => position(plumeR + (streamR - plumeR) * t, -0.34 - 0.92 * t);
  const grainGapHalf = gapLabel ? Math.min(gapHalf + 5, (outer - inner) * 0.24) : 0;
  const grains = Array.from({ length: particleCount }, (_, i) => {
    const distance = starSample(seed, i, 0) * (outer - inner - 2 * grainGapHalf);
    const radius = inner + distance + (distance >= gap - inner - grainGapHalf ? grainGapHalf * 2 : 0);
    const angle = (starSample(seed, i, 1) * tau + time * (0.61 - radius / extent * 0.37)) % tau;
    const [cx, cy] = position(radius, angle);
    return { cx, cy, size: 1.5 + 3.5 * starSample(seed, i, 2), opacity: 0.46 + 0.54 * starSample(seed, i, 3) };
  });
  const bandEdge = (radius: number) => `M${x - radius} ${y}a${radius} ${radius * squash} 0 1 0 ${radius * 2} 0a${radius} ${radius * squash} 0 1 0 ${-radius * 2} 0Z`;
  const bands = gapLabel ? [[inner, gap - gapHalf], [gap + gapHalf, outer]] : [[inner, outer]];
  const renderGrains = (foreground: boolean) => grains.map(({ cx, cy, size, opacity }, i) =>
    (cy >= y) === foreground && <circle key={i} data-orbit-grain="" cx={cx} cy={cy} r={size}
      fill={i % 4 ? theme.highlight : theme.secondary} opacity={opacity} />);
  const labelY = y + (portrait ? 229 : 203);
  const left = width * 0.27;
  const right = width * 0.73;

  return <g data-semantic-diagram="particle-field">
    {bands.map(([a, b]) => <path key={a} d={`${bandEdge(b)} ${bandEdge(a)}`} fillRule="evenodd"
      fill={theme.highlight} fillOpacity=".055" stroke={theme.muted} strokeOpacity=".35" strokeWidth="1.5" />)}
    {renderGrains(false)}
    <Body {...{ body, x, y, theme }} r={bodyR} showOrbitalDetails={false} />
    {renderGrains(true)}
    {gapLabel && <g data-shepherd-gap="">
      <path d={`M${gapX} ${gapY}L${left} ${labelY - 49}v11`} fill="none" stroke={theme.highlight} strokeOpacity=".67" />
      <Body body={shepherd} x={gapX} y={gapY} r={11} theme={theme} />
      <DiagramLabel x={left} y={labelY} text={gapLabel} width={width * 0.44} size={26} fill={theme.highlight} />
    </g>}
    {plume && <g data-outer-plume="">
      <ellipse cx={x} cy={y} rx={streamR} ry={streamR * squash} fill="none"
        stroke={streamColor} strokeWidth="9" strokeOpacity=".14" strokeDasharray="3 5" />
      <Arrow points={Array.from({ length: 12 }, (_, i) => streamPoint(i / 11))} color={streamColor} kind="plume" />
      {Array.from({ length: 22 }, (_, i) => {
        const t = (starSample(seed, i, 20) + time * 0.54) % 1;
        const [cx, cy] = streamPoint(t);
        return <circle key={i} cx={cx + (starSample(seed, i, 21) - 0.5) * 28 * t}
          cy={cy + (starSample(seed, i, 22) - 0.5) * 28 * t} r={2.5 - t} fill={streamColor} opacity={0.94 - 0.4 * t} />;
      })}
      <path d={`M${moonX} ${moonY}L${right} ${labelY - 49}v11`} fill="none" stroke={streamColor} strokeOpacity=".67" />
      <path d={`M${targetX} ${targetY}l-11 -20H${x}`} fill="none" stroke={streamColor} strokeOpacity=".67" />
      <Body body={moon} x={moonX} y={moonY} r={15} theme={theme} />
      <DiagramLabel x={x} y={portrait ? 132 : 51} text={plumeTargetLabel} width={width * 0.78} size={26} fill={streamColor} />
      <DiagramLabel x={right} y={labelY} text={plumeMoonLabel} width={width * 0.44} size={26} fill={streamColor} />
    </g>}
    {!gapLabel && !plume && scene.bodies?.slice(1, 3).map((sample, i) => {
      const sx = i === 0 ? left : right;
      return <g key={sample.id}>
        <Body body={sample} x={sx} y={labelY - 53} r={i === 0 ? 15 : 8} theme={theme} />
        <DiagramLabel x={sx} y={labelY} text={sample.label} width={width * 0.42} size={26} fill={theme.highlight} />
      </g>;
    })}
    <DiagramLabel x={x} y={y + bodyR + 38} text={body.label} width={width * 0.48} size={25} fill={theme.muted} outline={theme.ink} />
  </g>;
}
