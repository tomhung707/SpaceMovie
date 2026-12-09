
import React from 'react';
import type { CosmicBodySpec, CosmicSceneSpec } from '../../../contracts/brief.schema.ts';
import { clamp, ease } from '../rigs/geometry.ts';
import { Badge, Body, ContinuityFocus, DiagramLabel, GhostStar, Label } from './CosmicGraphics.tsx';
import { diagramBody, elapsedMetric, orbitDeparts, type DiagramTheme } from './scene.ts';

export type DiagramProps = {
  scene: CosmicSceneSpec;
  theme: DiagramTheme;
  progress: number;
  time: number;
  motion: string;
  portrait: boolean;
  id: string;
  seed: number;
};

const tau = 2 * Math.PI;
const centerX = 480;
const star = (theme: DiagramTheme) => diagramBody('star', '', theme.accent, 26);
const planet = (theme: DiagramTheme) => diagramBody('planet', '', theme.secondary, 11);

export function HookDiagram({ scene, theme, progress, time, motion }: DiagramProps) {
  const hero = scene.bodies?.[0] ?? star(theme);
  const r = clamp(hero.radiusPct * 6, 48, 163);
  const flip = hero.kind === 'star' ? ease(clamp((progress - 0.34) / 0.12, 0, 1)) : 0;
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
    {flip > 0 && <GhostStar x={centerX} y={254} r={r} color={theme.accent} opacity={flip} />}
    {scene.bodies?.[1] && <Body body={scene.bodies[1]} x={748} y={181}
      r={clamp(scene.bodies[1].radiusPct * 2, 10, 44)} theme={theme} />}
    {hero.label && <Label x={centerX} y={471} text={hero.label} size={25} width={600} fill={theme.muted} />}
  </g>;
}

function scaleComparison(scene: CosmicSceneSpec, theme: DiagramTheme) {
  const [left = star(theme), right = planet(theme)] = scene.bodies ?? [];
  const ratio = scene.compareRatio;
  const leftValue = Number(ratio?.leftValue);
  const rightValue = Number(ratio?.rightValue);
  const leftLarger = leftValue > 0 && rightValue > 0 ? leftValue >= rightValue : left.radiusPct >= right.radiusPct;
  const entries = [
    { body: left, label: ratio?.leftLabel ?? left.label, value: ratio?.leftValue },
    { body: right, label: ratio?.rightLabel ?? right.label, value: ratio?.rightValue },
  ];
  const scaleFactor = ratio?.scaleFactor;
  const factor = scaleFactor === undefined
    ? Math.max(left.radiusPct, right.radiusPct) / Math.min(left.radiusPct, right.radiusPct)
    : Math.max(scaleFactor, 1 / scaleFactor);
  const badge = scaleFactor !== undefined && ratio?.showMultiplierBadge !== false ? '×' + scaleFactor : undefined;
  const twoBlackHoles = left.kind === 'black-hole' && right.kind === 'black-hole';
  return { entries, leftLarger, factor, badge, twoBlackHoles, hasNotes: !!(left.zoneNote || right.zoneNote) };
}

function ScaleBody({ body, x, y, r, theme, disruptionInside }: React.ComponentProps<typeof Body> & {
  disruptionInside: boolean;
}) {
  const blackHole = body.kind === 'black-hole';
  return <>
    <Body {...{ body, x, y, r, theme }} showOrbitalDetails={!blackHole} />
    {blackHole && <circle data-tidal-disruption={disruptionInside ? 'inside' : 'outside'} data-body-id={body.id}
      cx={x} cy={y} r={r * (disruptionInside ? 0.68 : 1.2)} fill="none" stroke={theme.highlight}
      strokeWidth={Math.min(3, r * 0.06)} strokeDasharray="5 6" opacity=".88" />}
  </>;
}

export function ScaleDiagram({ scene, theme, progress, motion }: DiagramProps) {
  const { entries, leftLarger, factor, badge, twoBlackHoles, hasNotes } = scaleComparison(scene, theme);
  const relative = leftLarger ? [1, 1 / factor] : [1 / factor, 1];
  const reveal = motion === 'scale-reveal' ? ease(clamp(progress * 2.4, 0, 1)) : 1;
  return <g>
    <path d="M480 64V393" stroke={theme.muted} strokeOpacity=".24" strokeDasharray="4 10" />
    {entries.map(({ body, label, value }, index) => {
      const x = index === 0 ? 262 : 698;
      const y = hasNotes ? 185 : 229;
      const r = Math.max(4, relative[index] * 123 * (index === 1 ? 0.2 + 0.8 * reveal : 1));
      return <g key={index}>
        {body.kind !== 'black-hole' && <circle cx={x} cy={y} r="143" fill="none"
          stroke={theme.muted} strokeOpacity=".23" strokeDasharray="4 9" />}
        <ScaleBody {...{ body, x, y, r, theme }} disruptionInside={twoBlackHoles && (index === 0) === leftLarger} />
        {label && <Label x={x} y={hasNotes ? 346 : 396} text={label} size={27} width={370} fill={theme.highlight} />}
        {value && <Label x={x} y={hasNotes ? 383 : 428} text={value} size={22} width={360} fill={theme.secondary} />}
        <DiagramLabel x={x} y={value ? 421 : 385} text={body.zoneNote} size={24} width={390} fill={theme.muted} />
        {!hasNotes && <>
          <line x1={x - 123} x2={x - 123 + relative[index] * 246} y1="457" y2="457"
            stroke={body.color} strokeWidth="6" strokeLinecap="round" opacity={0.48 + 0.52 * reveal} />
          <path d={`M${x - 123} 482h246`} stroke={theme.muted} opacity=".63" />
          {Array.from({ length: 13 }, (_, i) => <path key={i}
            d={`M${x - 123 + i * 20.5} 482v${i % 3 === 0 ? 13 : 7}`} stroke={theme.muted} opacity=".68" />)}
        </>}
      </g>;
    })}
    {badge && <Badge x={480} y={hasNotes ? 185 : 229} text={badge} theme={theme} width={140} />}
  </g>;
}

export function OrbitDiagram(props: DiagramProps) {
  const { scene, theme, progress, motion } = props;
  const supplied = scene.bodies ?? [];
  if (orbitDeparts(scene, motion)) {
    return <g transform="translate(189 -34) scale(.73)"><PortraitOrbit {...props} /></g>;
  }
  const center = supplied.find(({ orbitPct }) => orbitPct === undefined) ?? supplied[0] ?? star(theme);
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
          <path data-vector="tangent" d={`M${x + vx * (r + 5)} ${y + vy * (r + 5)}L${ex} ${ey}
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
  const [emitter = star(theme), receiver = planet(theme)] = scene.bodies ?? [];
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


export function PortraitHook({ scene, theme, progress, motion }: DiagramProps) {
  const [hero = star(theme), companion] = scene.bodies ?? [];
  const x = 400;
  const y = 344;
  const radius = clamp(hero.radiusPct * 8, 228, 272)
    * (hero.kind === 'ringed-planet' || hero.kind === 'black-hole' ? 0.83 : hero.kind === 'comet' ? 0.52 : 1);
  const flip = hero.kind === 'star' ? ease(clamp((progress - 0.22) / 0.24, 0, 1)) : 0;
  const shock = clamp((progress - 0.24) / 0.46, 0, 1);
  const metric = [scene.metricValue, scene.metricUnit].filter(Boolean).join(' ');
  return <g>
    {companion && <path d="M400 640v29" stroke={theme.muted} strokeWidth="2" strokeDasharray="3 8" />}
    <ContinuityFocus {...{ scene, theme, progress, x, y }} target={hero.id} r={radius}>
      {[0, 1].map((i) => <circle key={i} cx={x} cy={y} r={radius + 12 + 40 * shock + i * 28}
        fill="none" stroke={theme.accent} strokeWidth={i === 0 ? 3 : 1.4}
        opacity={flip * (1 - shock) * (motion === 'pulse-callout' ? 0.8 : 0.5)} />)}
      <g opacity={1 - flip}><Body body={hero} x={x} y={y} r={radius} theme={theme} /></g>
      {hero.kind === 'star' && <GhostStar x={x} y={y} r={radius} color={theme.accent} opacity={flip} />}
      {metric && <g opacity={hero.kind === 'star' ? flip : 1}>
        <Label x={x} y={y + (hero.kind === 'star' || hero.kind === 'black-hole' ? 31 : 296)}
          size={104} width={radius * 1.6} weight={740} fill={theme.highlight} text={metric} />
      </g>}
    </ContinuityFocus>
    {hero.kind !== 'star' && hero.label && <Label x={400} y={605} size={31} width={540} text={hero.label} fill={theme.highlight} />}
    {companion && <g>
      <ContinuityFocus {...{ scene, theme, progress }} x={400} y={720} r={51} target={companion.id}>
        <Body body={companion} x={400} y={720} r={clamp(companion.radiusPct * 4, 38, 55)} theme={theme} />
      </ContinuityFocus>
      <Label x={400} y={793} size={28} width={355} text={companion.label} fill={theme.secondary} />
    </g>}
  </g>;
}

export function PortraitLight({ scene, theme, progress, time, motion }: DiagramProps) {
  const [emitter = star(theme), receiver = planet(theme)] = scene.bodies ?? [];
  const x = 219;
  const top = 118;
  const bottom = 683;
  const travel = clamp((progress - 0.04) / 0.83, 0, 1);
  const front = top + travel * (bottom - top);
  const phase = (time * (motion === 'trajectory' ? 2.65 : 1.7)) % 1;
  const metric = scene.metricValue;
  return <g>
    <ContinuityFocus {...{ scene, theme, progress }} x={x} y={(top + front) / 2} r={18} target="photon-stream">
      <path d={'M' + x + ' ' + top + 'V' + bottom} stroke={theme.muted} strokeOpacity=".64" strokeWidth="2" strokeDasharray="2 9" />
      <path d={'M' + x + ' ' + top + 'V' + front} stroke={theme.accent} strokeOpacity=".21" strokeWidth="15" />
      {Array.from({ length: 29 }, (_, i) => {
        const y = top + (i + phase) * (bottom - top) / 29;
        return y < front && <circle key={i} cx={x} cy={y} r={i % 4 === 0 ? 4.8 : 3.1} fill={theme.accent} />;
      })}
      <circle cx={x} cy={front} r="9" fill={theme.highlight} />
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress, x }} y={top} r={86} target={emitter.id}>
      <Body body={emitter} x={x} y={top} r={clamp(emitter.radiusPct * 4.5, 52, 87)} theme={theme} />
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress, x }} y={bottom} r={63} target={receiver.id}>
      <Body body={receiver} x={x} y={bottom} r={clamp(receiver.radiusPct * 4.6, 36, 66)} theme={theme} />
    </ContinuityFocus>
    <Label x={335} y={top + 9} anchor="start" size={30} width={425} fill={theme.highlight} text={emitter.label} />
    <Label x={318} y={bottom + 10} anchor="start" size={30} width={440} fill={theme.highlight} text={receiver.label} />
    <path d="M300 272h423 M300 489h423" stroke={theme.muted} opacity=".36" />
    {metric && <Label x={324} y={385} anchor="start" size={142} width={418} weight={750} fill={theme.highlight}
      text={elapsedMetric(metric, travel)} />}
    {scene.metricUnit && <Label x={330} y={433} anchor="start" size={28} width={434} fill={theme.secondary} text={scene.metricUnit} />}
  </g>;
}

export function PortraitScale({ scene, theme, progress, motion }: DiagramProps) {
  const { entries, leftLarger, factor, badge, twoBlackHoles, hasNotes } = scaleComparison(scene, theme);
  const [upper, lower] = leftLarger ? entries : [entries[1], entries[0]];
  const upperRadius = hasNotes ? 175 : 223;
  const lowerRadius = upperRadius / factor;
  const reveal = motion === 'scale-reveal' ? ease(clamp(progress * 2.4, 0, 1)) : 1;
  if (lowerRadius > 45) return <g>
    <path d="M400 144v385" stroke={theme.muted} strokeOpacity=".35" strokeDasharray="5 11" />
    <path d="M32 478h736" stroke={theme.muted} strokeOpacity=".52" />
    {entries.map(({ body, label, value }, index) => {
      const x = index === 0 ? 202 : 598;
      const r = body === upper.body ? 128 : 128 / factor;
      return <g key={index} opacity={body === upper.body ? 1 : 0.5 + 0.5 * reveal}>
        <ContinuityFocus {...{ scene, theme, progress, x, r }} y={346} target={body.id}>
          <ScaleBody {...{ body, x, r, theme }} y={346} disruptionInside={twoBlackHoles && body === upper.body} />
        </ContinuityFocus>
        <Label x={x} y={555} size={36} width={352} fill={theme.highlight} text={label} />
        {value && <Label x={x} y={602} size={33} width={352} fill={theme.secondary} text={value} />}
        <DiagramLabel x={x} y={value ? 652 : 604} text={body.zoneNote} size={25} width={352} fill={theme.muted} />
      </g>;
    })}
    {badge && <Badge x={400} y={hasNotes ? 145 : 685} text={badge} theme={theme} width={165} />}
  </g>;
  const lowerX = 163;
  const lowerY = hasNotes ? 616 : 654;
  const actualY = hasNotes ? 582 : lowerY;
  const lensRadius = hasNotes ? 64 : 91;
  const upperY = hasNotes ? 228 : 269;
  const dividerY = hasNotes ? 544 : 521;
  const lensX = 636;
  return <g>
    <ContinuityFocus {...{ scene, theme, progress }} x={400} y={upperY} r={upperRadius} target={upper.body.id}>
      <ScaleBody body={upper.body} x={400} y={upperY} r={upperRadius} theme={theme} disruptionInside={twoBlackHoles} />
    </ContinuityFocus>
    {upper.body.kind !== 'black-hole' && <path
      d={`M${400 - upperRadius} ${upperY - 1}v25 M${400 - upperRadius} ${upperY + 11}h${2 * upperRadius} M${400 + upperRadius} ${upperY - 1}v25`}
      fill="none" stroke={theme.highlight} strokeWidth="2" opacity=".66" />}
    <rect x="236" y={upperY - 72} width="328" height="74" rx="16" fill={theme.ink} fillOpacity=".87" />
    <Label x={400} y={upperY - 20} size={38} width={293} fill={theme.highlight} text={upper.label} />
    {upper.value && <Label x={400} y={upperY + 74} size={42} width={367}
      fill={upper.body.kind === 'black-hole' ? theme.secondary : theme.ink} weight={760} text={upper.value} />}
    <DiagramLabel x={400} y={466} text={upper.body.zoneNote} size={25} width={674} fill={theme.muted} />
    <path d={`M30 ${dividerY}h740`} stroke={theme.muted} strokeOpacity=".52" />
    {badge && <Badge x={400} y={dividerY} text={badge} theme={theme} width={165} />}
    <g opacity={0.45 + 0.55 * reveal}>
      <circle cx={lowerX} cy={actualY} r="25" fill="none" stroke={theme.secondary} strokeWidth="2" />
      <circle data-scale-body="actual" cx={lowerX} cy={actualY} r={lowerRadius} fill={lower.body.color} />
      <path d={`M188 ${actualY}H543L570 ${lowerY - 25}`} fill="none" stroke={theme.secondary} strokeWidth="1.5" strokeDasharray="4 7" />
      <circle cx={lensX} cy={lowerY} r={lensRadius} fill={theme.paper} stroke={theme.secondary} strokeWidth="2.5" />
      <ContinuityFocus {...{ scene, theme, progress }} x={lensX} y={lowerY} r={hasNotes ? 50 : 70} target={lower.body.id}>
        <ScaleBody body={lower.body} x={lensX} y={lowerY} r={hasNotes ? 43 : 60} theme={theme} disruptionInside={false} />
      </ContinuityFocus>
      <Label x={lensX} y={lowerY + lensRadius + 36} size={25} width={240} fill={theme.secondary} text="Phóng đại" />
    </g>
    <Label x={lowerX} y={hasNotes ? 651 : 734} size={36} width={270} fill={theme.highlight} text={lower.label} />
    {lower.value && <Label x={lowerX} y={hasNotes ? 682 : 776} size={27} width={270} fill={theme.secondary} text={lower.value} />}
    <DiagramLabel x={227} y={lower.value ? 712 : 681} text={lower.body.zoneNote} size={24} width={391} fill={theme.muted} />
  </g>;
}

const orbitTilt = -18;
const tiltCos = Math.cos(orbitTilt * Math.PI / 180);
const tiltSin = Math.sin(orbitTilt * Math.PI / 180);
function tiltVector(x: number, y: number) {
  return { x: x * tiltCos - y * tiltSin, y: x * tiltSin + y * tiltCos };
}

export function PortraitOrbit({ scene, theme, progress, time, motion }: DiagramProps) {
  const cx = 396;
  const cy = 427;
  const supplied = scene.bodies ?? [];
  const primary = supplied.find(({ orbitPct }) => orbitPct === undefined) ?? supplied[0] ?? star(theme);
  const orbiters = supplied.filter((body) => body !== primary);
  if (orbiters.length === 0 && !supplied.length) orbiters.push(planet(theme));
  const escape = orbitDeparts(scene, motion);
  const release = clamp((progress - 0.25) / 0.75, 0, 1);
  const orbitRadius = (body: CosmicBodySpec, index: number) =>
    body.orbitPct === undefined ? 329 - Math.min(index, 6) * 30 : clamp(body.orbitPct * 9.55, 60, 346);
  return <g>
    <path d="M30 427h740 M396 165v524" stroke={theme.muted} strokeOpacity=".26" strokeDasharray="4 9" />
    {orbiters.map((body, i) => {
      const rx = orbitRadius(body, i);
      return <ellipse key={i} cx={cx} cy={cy} rx={rx} ry={rx * 0.54}
        transform={'rotate(' + orbitTilt + ' ' + cx + ' ' + cy + ')'} fill="none"
        stroke={theme.secondary} strokeWidth={i === 0 ? 3 : 1.5} opacity={i === 0 ? 0.56 : 0.27}
        strokeDasharray={escape || i > 0 ? '5 11' : undefined} />;
    })}
    <ContinuityFocus {...{ scene, theme, progress }} x={cx} y={cy} r={64} target={primary.id}>
      {primary.id.endsWith('-ghost') ? <GhostStar x={cx} y={cy} r={61} color={theme.muted} />
        : <Body body={primary} x={cx} y={cy} r={clamp(primary.radiusPct * 2.6, 34, 73)} theme={theme} />}
    </ContinuityFocus>
    {primary.label && !escape && <Label x={cx} y={137} size={32} width={570} text={primary.label} fill={theme.highlight} />}
    {orbiters.map((body, i) => {
      const rx = orbitRadius(body, i);
      const ry = rx * 0.54;
      const departure = (body.phaseDeg ?? -36 + 74 * i) * Math.PI / 180;
      const position = (angle: number) => tiltVector(rx * Math.cos(angle), ry * Math.sin(angle));
      const p = position(departure);
      const tangent = tiltVector(-rx * Math.sin(departure), ry * Math.cos(departure));
      const norm = Math.hypot(tangent.x, tangent.y);
      const direction = p.x * tangent.x + p.y * tangent.y > 0 ? -1 : 1;
      const leaves = i === 0 && escape;
      const angle = leaves ? departure - direction * 0.49 * (1 - clamp(progress / 0.25, 0, 1))
        : departure + progress * tau * 0.54 / (1 + i * 0.27);
      const orbitalPoint = position(angle);
      const movingTangent = leaves ? tangent : tiltVector(-rx * Math.sin(angle), ry * Math.cos(angle));
      const unit = leaves ? norm : Math.hypot(movingTangent.x, movingTangent.y);
      const dx = movingTangent.x / unit * (leaves ? direction : 1);
      const dy = movingTangent.y / unit * (leaves ? direction : 1);
      const r = clamp(body.radiusPct * (i === 0 ? 3.7 : 2.3), 12, 52);
      const originX = cx + (leaves ? p.x : orbitalPoint.x);
      const originY = cy + (leaves ? p.y : orbitalPoint.y);
      const length = Math.min(leaves ? 234 : 116, dx > 0 ? (781 - originX) / dx : (originX - 19) / -dx,
        dy > 0 ? (726 - originY) / dy : (originY - 41) / -dy);
      const drift = leaves ? release * length * 0.6 : 0;
      const x = cx + orbitalPoint.x + dx * drift;
      const y = cy + orbitalPoint.y + dy * drift;
      const endX = originX + dx * length;
      const endY = originY + dy * length;
      const line = 'M' + originX + ' ' + originY + 'L' + endX + ' ' + endY;
      return <g key={i}>
        {i === 0 && <ContinuityFocus {...{ scene, theme, progress }} x={endX} y={endY} r={12} target="tangent-vector">
          <g stroke={theme.accent} fill="none" opacity={leaves ? 0.28 + 0.72 * clamp(progress / 0.25, 0, 1) : 1}
            strokeLinecap="round" strokeLinejoin="round">
            <path d={line} strokeWidth={18 + 3 * Math.sin(time * 4)} opacity=".18" />
            <path data-vector="tangent" d={line} strokeWidth="5" />
            <path d={'M' + (endX - 23 * dx - 12 * dy) + ' ' + (endY - 23 * dy + 12 * dx) + 'L' + endX + ' ' + endY
              + 'L' + (endX - 23 * dx + 12 * dy) + ' ' + (endY - 23 * dy - 12 * dx)} strokeWidth="5" />
          </g>
        </ContinuityFocus>}
        <ContinuityFocus {...{ scene, theme, progress, x, y, r }} target={body.id}>
          <Body {...{ body, x, y, r, theme }} />
        </ContinuityFocus>
        {body.label && !escape && <Label x={clamp(x, 131, 669)} y={y < cy ? y - r - 18 : y + r + 35}
          size={28} width={242} text={body.label} fill={theme.highlight} outline={theme.ink} />}
      </g>;
    })}
    {escape && <g>
      <Label x={33} y={728} anchor="start" size={27} width={336} fill={theme.muted} text={primary.label || 'Quỹ đạo cũ'} />
      <path d="M36 753h89" stroke={theme.secondary} strokeOpacity=".59" strokeWidth="3" strokeDasharray="5 10" />
      {scene.metricValue && <g>
        <Label x={769} y={728} anchor="end" size={29} width={333} fill={theme.highlight}
          text={[scene.metricValue, scene.metricUnit].filter(Boolean).join(' ')} />
        <path d="M679 753h90" stroke={theme.accent} strokeWidth="4" />
      </g>}
    </g>}
  </g>;
}

export function ReflectedSunlightDiagram({ scene, theme, progress, time, portrait }: DiagramProps) {
  const [source = star(theme), observer = planet(theme), reflector = diagramBody('moon', '', theme.muted, 10)] = scene.bodies ?? [];
  const sx = portrait ? 171 : 149;
  const sy = portrait ? 148 : 201;
  const mx = portrait ? 602 : 470;
  const my = portrait ? 408 : 116;
  const ex = portrait ? 199 : 811;
  const ey = portrait ? 658 : 269;
  const solarRadius = portrait ? 88 : 67;
  const moonRadius = portrait ? 109 : 73;
  const observerRadius = portrait ? 81 : 63;
  const dims = scene.continuity?.focusTarget === 'moon-silhouette';
  const lit = (delay: number) => dims ? 1 - ease(clamp((progress - 0.35 - delay) / 0.22, 0, 1)) : 1;
  const moonlight = lit(0.08);
  const beams = [[sx, sy, mx, my], [mx, my, ex, ey]];
  return <g>
    {beams.map(([x, y, endX, endY], i) => <g key={i} opacity={lit(0.035 + i * 0.11)} data-light-path={i === 0 ? 'incident' : 'reflected'}>
      <path d={'M' + x + ' ' + y + 'L' + endX + ' ' + endY} fill="none" stroke={theme.accent} strokeWidth={i === 0 ? 31 : 17} opacity=".17" />
      <path d={'M' + x + ' ' + y + 'L' + endX + ' ' + endY} fill="none" stroke={theme.accent} strokeWidth={i === 0 ? 5 : 3}
        strokeDasharray="4 13" strokeDashoffset={-time * 31} opacity={i === 0 ? 0.95 : 0.77} />
      {Array.from({ length: 3 }, (_, k) => {
        const lead = ((time * 0.63 + k / 3) % 1);
        return <circle key={k} cx={x + (endX - x) * lead} cy={y + (endY - y) * lead}
          r={i === 0 ? 6 : 4} fill={theme.accent} />;
      })}
    </g>)}
    <ContinuityFocus {...{ scene, theme, progress }} x={sx} y={sy} r={solarRadius} target={source.id}>
      <g opacity={lit(0)}><Body body={source} x={sx} y={sy} r={solarRadius} theme={theme} /></g>
      {dims && <GhostStar x={sx} y={sy} r={solarRadius} color={theme.accent} opacity={1 - lit(0)} />}
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress }} x={mx} y={my} r={moonRadius} target="moon-silhouette">
      <ContinuityFocus {...{ scene, theme, progress }} x={mx} y={my} r={moonRadius} target={reflector.id}>
        {reflector.kind === 'moon' ? <g data-celestial-body="moon" transform={'translate(' + mx + ' ' + my + ') scale(' + moonRadius / 100 + ')'}>
          <circle r="100" fill="#202843" stroke={theme.muted} strokeWidth="2.8" />
          <circle r="98" fill={reflector.color} opacity={moonlight * 0.86} />
          <path d="M-13 -99A100 100 0 0 1 33 94Q71 -13 -13 -99Z" fill={theme.ink} opacity={0.49 - 0.12 * moonlight} />
          {[[-40, -37, 17], [17, -48, 14], [-51, 25, 13], [9, 22, 23], [52, 53, 11], [-18, 65, 9]].map(([cx, cy, r]) =>
            <circle key={cx} data-lunar-crater="" cx={cx} cy={cy} r={r} fill={theme.ink} fillOpacity=".5"
              stroke={theme.muted} strokeWidth="2" strokeOpacity={0.38 + moonlight * 0.36} />)}
        </g> : <Body body={reflector} x={mx} y={my} r={moonRadius} theme={theme} />}
      </ContinuityFocus>
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress }} x={ex} y={ey} r={observerRadius} target={observer.id}>
      <Body body={observer} x={ex} y={ey} r={observerRadius} theme={theme} />
    </ContinuityFocus>
    <Label x={sx} y={sy + solarRadius + 48} size={portrait ? 31 : 25} width={205} fill={theme.highlight} text={source.label} />
    <Label x={ex} y={ey + observerRadius + 43} size={portrait ? 31 : 25} width={210} fill={theme.highlight} text={observer.label} />
    <Label x={portrait ? 585 : mx} y={my + moonRadius + 45} size={portrait ? 27 : 25} width={portrait ? 416 : 500}
      fill={theme.highlight} text={reflector.label} />
  </g>;
}
