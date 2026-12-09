
import React from 'react';
import type { CosmicSceneSpec } from '../../../contracts/brief.schema.ts';
import { clamp, ease } from '../rigs/geometry.ts';
import { Badge, Body, Label } from './CosmicGraphics.tsx';
import { diagramBody, elapsedMetric, type DiagramTheme } from './scene.ts';

export type DiagramProps = {
  scene: CosmicSceneSpec;
  theme: DiagramTheme;
  progress: number;
  time: number;
  motion: string;
};

const tau = 2 * Math.PI;
const centerX = 480;
const sun = (theme: DiagramTheme) => diagramBody('star', '', theme.accent, 26);
const planet = (theme: DiagramTheme) => diagramBody('planet', '', theme.secondary, 11);

export function HookDiagram({ scene, theme, progress, time, motion }: DiagramProps) {
  const hero = scene.bodies?.[0] ?? sun(theme);
  const r = clamp(hero.radiusPct * 6, 48, 163);
  const flip = ease(clamp((progress - 0.34) / 0.12, 0, 1));
  const dark = { ...hero, kind: hero.kind === 'star' ? 'planet' as const : hero.kind, color: theme.ground };
  const pulse = 0.5 - 0.5 * Math.cos(time * (motion === 'pulse-callout' ? 7 : 4));
  return <g>
    <path d="M159 254h642 M480 52v402" stroke={theme.muted} opacity=".22" strokeDasharray="5 10" />
    <ellipse cx={centerX} cy="254" rx="286" ry="86" transform="rotate(-16 480 254)"
      fill="none" stroke={theme.muted} strokeOpacity=".38" strokeDasharray="5 10" />
    <circle cx={centerX} cy="254" r={r + 34} fill="none" stroke={theme.accent} strokeOpacity={0.22 + flip * 0.38}
      strokeWidth="2" strokeDasharray="3 10" />
    <circle cx={centerX} cy="254" r={r + 38 + 31 * pulse} fill="none" stroke={theme.accent}
      strokeOpacity={(0.18 + 0.47 * flip) * (1 - pulse * 0.72)} strokeWidth="4" />
    <g opacity={1 - flip}><Body body={hero} x={centerX} y={254} r={r} theme={theme} /></g>
    <g opacity={flip}><Body body={dark} x={centerX} y={254} r={r} theme={theme} /></g>
    {scene.bodies?.[1] && <Body body={scene.bodies[1]} x={748} y={181}
      r={clamp(scene.bodies[1].radiusPct * 2, 10, 44)} theme={theme} />}
    {hero.label && <Label x={centerX} y={471} text={hero.label} size={25} width={600} fill={theme.muted} />}
  </g>;
}

export function ScaleDiagram({ scene, theme, progress, motion }: DiagramProps) {
  const [left = sun(theme), right = planet(theme)] = scene.bodies ?? [];
  const ratio = scene.compareRatio;
  const leftValue = Number(ratio?.leftValue);
  const rightValue = Number(ratio?.rightValue);
  const leftLarger = ratio && leftValue > 0 && rightValue > 0 ? leftValue >= rightValue : left.radiusPct >= right.radiusPct;
  const factor = ratio ? Math.max(ratio.scaleFactor, 1 / ratio.scaleFactor) : Math.max(left.radiusPct, right.radiusPct) / Math.min(left.radiusPct, right.radiusPct);
  const relative = leftLarger ? [1, 1 / factor] : [1 / factor, 1];
  const reveal = motion === 'scale-reveal' ? ease(clamp(progress * 2.4, 0, 1)) : 1;
  return <g>
    <path d="M480 64V393" stroke={theme.muted} strokeOpacity=".24" strokeDasharray="4 10" />
    {[left, right].map((body, index) => {
      const x = index === 0 ? 262 : 698;
      const r = Math.max(4, relative[index] * 123 * (index === 1 ? 0.2 + 0.8 * reveal : 1));
      const label = (index === 0 ? ratio?.leftLabel : ratio?.rightLabel) ?? body.label;
      const value = index === 0 ? ratio?.leftValue : ratio?.rightValue;
      return <g key={index}>
        <circle cx={x} cy="229" r="143" fill="none" stroke={theme.muted} strokeOpacity=".23" strokeDasharray="4 9" />
        <Body body={body} x={x} y={229} r={r} theme={theme} />
        {label && <Label x={x} y={396} text={label} size={27} width={370} fill={theme.highlight} />}
        {value && <Label x={x} y={428} text={value} size={22} width={360} fill={theme.secondary} />}
        <line x1={x - 123} x2={x - 123 + relative[index] * 246} y1="457" y2="457"
          stroke={body.color} strokeWidth="6" strokeLinecap="round" opacity={0.48 + 0.52 * reveal} />
        <path d={`M${x - 123} 482h246`} stroke={theme.muted} opacity=".63" />
        {Array.from({ length: 13 }, (_, i) => <path key={i}
          d={`M${x - 123 + i * 20.5} 482v${i % 3 === 0 ? 13 : 7}`} stroke={theme.muted} opacity=".68" />)}
      </g>;
    })}
    {ratio && <Badge x={480} y={229} text={`×${ratio.scaleFactor}`} theme={theme} width={140} />}
  </g>;
}

export function OrbitDiagram({ scene, theme, progress, motion }: DiagramProps) {
  const supplied = scene.bodies ?? [];
  const center = supplied.find(({ kind }) => kind === 'star') ?? sun(theme);
  const orbiters = supplied.filter((body) => body !== center);
  if (!orbiters.length) orbiters.push(planet(theme));
  const cy = 270;
  return <g>
    <path d="M65 270h830 M480 55v430" stroke={theme.muted} strokeOpacity=".26" strokeDasharray="5 9" />
    {orbiters.map((body, i) => {
      const rx = body.orbitPct === undefined
        ? (orbiters.length === 1 ? 258 : 146 + 200 * i / (orbiters.length - 1))
        : body.orbitPct * 7.2;
      return <ellipse key={i} cx={centerX} cy={cy} rx={rx} ry={rx * 0.47}
        stroke={body.color} strokeOpacity={i === 0 ? 0.57 : 0.33} strokeWidth="2" fill="none" strokeDasharray={i === 0 ? undefined : '5 8'} />;
    })}
    <Body body={center} x={centerX} y={cy} r={clamp(center.radiusPct * 2.1, 18, 76)} theme={theme} />
    {orbiters.map((body, i) => {
      const rx = body.orbitPct === undefined
        ? (orbiters.length === 1 ? 258 : 146 + 200 * i / (orbiters.length - 1))
        : body.orbitPct * 7.2;
      const ry = rx * 0.47;
      const angle = ((body.phaseDeg ?? -133 + i * 94) % 360) * Math.PI / 180
        + progress * tau * (motion === 'orbit' ? 0.83 : 0.56) / (1 + i * 0.27);
      const x = centerX + rx * Math.cos(angle);
      const y = cy + ry * Math.sin(angle);
      const r = clamp(body.radiusPct * 2, 8, 45);
      const dx = -Math.sin(angle);
      const dy = 0.47 * Math.cos(angle);
      const norm = Math.hypot(dx, dy);
      const vx = dx / norm;
      const vy = dy / norm;
      const ex = x + vx * (r + 63 + (motion === 'trajectory' ? 44 : 23) * progress);
      const ey = y + vy * (r + 63 + (motion === 'trajectory' ? 44 : 23) * progress);
      return <g key={i}>
        {rx > 0 && Array.from({ length: 7 }, (_, k) => {
          const trail = angle - (k + 1) * 0.081;
          return <circle key={k} cx={centerX + rx * Math.cos(trail)} cy={cy + ry * Math.sin(trail)}
            r={3.5 - 0.24 * k} fill={body.color} opacity={0.64 - k * 0.065} />;
        })}
        {i === 0 && rx > 0 && <g fill="none" stroke={theme.accent} strokeWidth="3" strokeLinecap="round">
          <path d={`M${x + vx * (r + 5)} ${y + vy * (r + 5)}L${ex} ${ey}
            m${-13 * vx - 8 * vy} ${-13 * vy + 8 * vx}L${ex} ${ey}l${-13 * vx + 8 * vy} ${-13 * vy - 8 * vx}`} />
        </g>}
        <Body body={body} x={x} y={y} r={r} theme={theme} />
        {body.label && i < 3 && <Label x={x} y={y + r + 26} text={body.label} size={20}
          width={Math.min(180, 2 * Math.min(x - 24, 936 - x))} fill={theme.highlight} />}
      </g>;
    })}
    {center.label && <Label x={480} y={497} text={center.label} size={23} width={370} fill={theme.accent} />}
  </g>;
}

export function LightDiagram({ scene, theme, progress, time, motion }: DiagramProps) {
  const [emitter = sun(theme), receiver = planet(theme)] = scene.bodies ?? [];
  const start = 147;
  const end = 806;
  const y = 291;
  const front = start + progress * (end - start);
  const shift = (time * (motion === 'trajectory' ? 2.6 : 1.7)) % 1;
  const metric = scene.metricValue && elapsedMetric(scene.metricValue, progress);
  return <g>
    {metric && <Label x={480} y={139} text={metric} size={101} width={740} fill={theme.highlight} weight={730} />}
    {scene.metricUnit && <Label x={480} y={177} text={scene.metricUnit} size={25} width={700} fill={theme.secondary} />}
    <path d={`M${start} ${y}H${end}`} stroke={theme.muted} strokeWidth="2" strokeDasharray="4 9" />
    <path d={`M${start} ${y}H${front}`} stroke={theme.accent} strokeOpacity=".26" strokeWidth="14" />
    {Array.from({ length: 29 }, (_, i) => {
      const x = start + (i + shift) * (end - start) / 29;
      return x < front && <circle key={i} cx={x} cy={y} r={i % 4 === 0 ? 4 : 2.6} fill={theme.accent} />;
    })}
    <Body body={emitter} x={start} y={y} r={clamp(emitter.radiusPct * 3.3, 20, 92)} theme={theme} />
    <Body body={receiver} x={end} y={y} r={clamp(receiver.radiusPct * 4, 14, 78)} theme={theme} />
    {emitter.label && <Label x={start} y={416} text={emitter.label} size={23} width={215} fill={theme.highlight} />}
    {receiver.label && <Label x={end} y={416} text={receiver.label} size={23} width={215} fill={theme.highlight} />}
    <path d={`M${start} 453H${end}`} stroke={theme.muted} strokeOpacity=".63" />
    {Array.from({ length: 17 }, (_, i) => <path key={i}
      d={`M${start + i * (end - start) / 16} 453v${i % 4 === 0 ? 15 : 8}`} stroke={theme.muted} opacity=".58" />)}
    <circle cx={front} cy="453" r="5" fill={theme.accent} />
  </g>;
}
