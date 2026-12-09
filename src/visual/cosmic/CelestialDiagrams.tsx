
import React from 'react';
import type { CosmicBodySpec, CosmicSceneSpec } from '../../../contracts/brief.schema.ts';
import { clamp, ease } from '../rigs/geometry.ts';
import { Badge, Body, ContinuityFocus, GhostStar, Label } from './CosmicGraphics.tsx';
import { diagramBody, elapsedMetric, type DiagramTheme } from './scene.ts';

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

export function OrbitDiagram(props: DiagramProps) {
  const { scene, theme, progress, motion } = props;
  const supplied = scene.bodies ?? [];
  if (supplied.some(({ id }) => id === 'sun-ghost')) {
    return <g transform="translate(189 -34) scale(.73)"><PortraitOrbit {...props} /></g>;
  }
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


function CelestialBody({ x, y, r, body, theme }: { x: number; y: number; r: number; body: CosmicBodySpec; theme: DiagramTheme }) {
  if (body.id !== 'earth') return <Body {...{ x, y, r, body, theme }} />;
  return <g>
    <Body body={body} x={x} y={y} r={r} theme={theme} />
    <g transform={'translate(' + x + ' ' + y + ') scale(' + r / 100 + ')'} fill="#B3E5D2">
      <path d="M-67 -44L-40 -66 -11 -62 -3 -42 -21 -27 -25 -8 -48 -16 -51 -30Z
        M-27 1L-3 5 9 27 -4 50 -23 73 -32 51 -26 32 -40 16Z" opacity=".72" />
      <path d="M23 -44L48 -50 74 -34 64 -19 47 -19 55 -7 35 4 29 33 15 23 6 3 10 -12 33 -17Z" opacity=".48" />
    </g>
  </g>;
}

export function PortraitHook({ scene, theme, progress, motion }: DiagramProps) {
  const [hero = { ...sun(theme), id: 'sun', label: 'Mặt Trời' }, earth = { ...planet(theme), id: 'earth', label: 'Trái Đất' }] = scene.bodies ?? [];
  const x = 400;
  const y = 344;
  const radius = clamp(hero.radiusPct * 8, 244, 275);
  const flip = ease(clamp((progress - 0.22) / 0.24, 0, 1));
  const shock = clamp((progress - 0.24) / 0.46, 0, 1);
  return <g>
    <path d="M400 640v29" stroke={theme.muted} strokeWidth="2" strokeDasharray="3 8" />
    <ContinuityFocus {...{ scene, theme, progress, x, y }} target={hero.id} r={radius}>
      {[0, 1].map((i) => <circle key={i} cx={x} cy={y} r={radius + 12 + 40 * shock + i * 28}
        fill="none" stroke={theme.accent} strokeWidth={i === 0 ? 3 : 1.4}
        opacity={flip * (1 - shock) * (motion === 'pulse-callout' ? 0.8 : 0.5)} />)}
      <g opacity={1 - flip}><Body body={hero} x={x} y={y} r={radius} theme={theme} /></g>
      <GhostStar x={x} y={y} r={radius} color={theme.accent} opacity={flip} />
      {scene.metricValue && <g opacity={flip}>
        <Label x={x} y={y + 31} size={104} width={radius * 1.6} weight={740} fill={theme.highlight}
          text={[scene.metricValue, scene.metricUnit].filter(Boolean).join(' ')} />
      </g>}
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress }} x={400} y={720} r={51} target={earth.id}>
      <CelestialBody body={earth} x={400} y={720} r={clamp(earth.radiusPct * 4, 38, 55)} theme={theme} />
    </ContinuityFocus>
    {earth.label && <Label x={400} y={793} size={28} width={355} text={earth.label} fill={theme.secondary} />}
  </g>;
}

export function PortraitLight({ scene, theme, progress, time, motion }: DiagramProps) {
  const [emitter = { ...sun(theme), id: 'sun', label: 'Mặt Trời' }, receiver = { ...planet(theme), id: 'earth', label: 'Trái Đất' }] = scene.bodies ?? [];
  const x = 219;
  const top = 118;
  const bottom = 683;
  const travel = clamp((progress - 0.04) / 0.83, 0, 1);
  const front = top + travel * (bottom - top);
  const phase = (time * (motion === 'trajectory' ? 2.65 : 1.7)) % 1;
  const isSunToEarth = emitter.id === 'sun' && receiver.id === 'earth';
  const metric = scene.metricValue ?? (isSunToEarth ? '8:20' : undefined);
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
      <CelestialBody body={receiver} x={x} y={bottom} r={clamp(receiver.radiusPct * 4.6, 36, 66)} theme={theme} />
    </ContinuityFocus>
    <Label x={335} y={top + 9} anchor="start" size={30} width={425} fill={theme.highlight} text={emitter.label} />
    <Label x={318} y={bottom + 10} anchor="start" size={30} width={440} fill={theme.highlight} text={receiver.label} />
    <path d="M300 272h423 M300 489h423" stroke={theme.muted} opacity=".36" />
    {metric && <Label x={324} y={385} anchor="start" size={142} width={418} weight={750} fill={theme.highlight}
      text={elapsedMetric(metric, travel)} />}
    {scene.metricUnit && <Label x={330} y={426} anchor="start" size={22} width={408} fill={theme.secondary} text={scene.metricUnit} />}
    {isSunToEarth && <Label x={330} y={474} anchor="start" size={39} width={408} fill={theme.accent} text="149,6 triệu km" />}
  </g>;
}

export function PortraitScale({ scene, theme, progress, motion }: DiagramProps) {
  const [left, right] = scene.bodies ?? [];
  const ratio = scene.compareRatio;
  const entries = [
    { body: left ?? { ...sun(theme), id: 'sun' }, label: ratio?.leftLabel, value: ratio?.leftValue },
    { body: right ?? { ...planet(theme), id: 'earth' }, label: ratio?.rightLabel, value: ratio?.rightValue },
  ];
  const leftLarger = ratio && Number(ratio.leftValue) > 0 && Number(ratio.rightValue) > 0
    ? Number(ratio.leftValue) >= Number(ratio.rightValue) : entries[0].body.radiusPct >= entries[1].body.radiusPct;
  const [upper, lower] = leftLarger ? entries : [entries[1], entries[0]];
  const factor = ratio ? Math.max(ratio.scaleFactor, 1 / ratio.scaleFactor)
    : left && right ? upper.body.radiusPct / lower.body.radiusPct : 109;
  const upperRadius = 223;
  const lowerRadius = upperRadius / factor;
  const reveal = motion === 'scale-reveal' ? ease(clamp(progress * 2.4, 0, 1)) : 1;
  const lowerX = 163;
  const lowerY = 654;
  const lensX = 636;
  return <g>
    <ContinuityFocus {...{ scene, theme, progress }} x={400} y={269} r={upperRadius} target={upper.body.id}>
      <Body body={upper.body} x={400} y={269} r={upperRadius} theme={theme} />
    </ContinuityFocus>
    <path d="M177 268v25 M177 280h446 M623 268v25" fill="none" stroke={theme.highlight} strokeWidth="2" opacity=".66" />
    <rect x="236" y="197" width="328" height="74" rx="16" fill={theme.ink} fillOpacity=".87" />
    <Label x={400} y={249} size={38} width={293} fill={theme.highlight} text={upper.label ?? (upper.body.label || 'Mặt Trời')} />
    <Label x={400} y={343} size={42} width={367} fill={theme.ink} weight={760} text={upper.value ?? (!left && !right ? '1,39 triệu km' : '')} />
    <path d="M30 521h740" stroke={theme.muted} strokeOpacity=".52" />
    <Badge x={400} y={521} text={'×' + factor} theme={theme} width={165} />
    <g opacity={0.45 + 0.55 * reveal}>
      <circle cx={lowerX} cy={lowerY} r="25" fill="none" stroke={theme.secondary} strokeWidth="2" />
      <circle data-scale-body="actual" cx={lowerX} cy={lowerY} r={lowerRadius} fill={lower.body.color} />
      <path d="M188 654H543L570 629" fill="none" stroke={theme.secondary} strokeWidth="1.5" strokeDasharray="4 7" />
      <circle cx={lensX} cy={lowerY} r="91" fill={theme.paper} stroke={theme.secondary} strokeWidth="2.5" />
      <ContinuityFocus {...{ scene, theme, progress }} x={lensX} y={lowerY} r={70} target={lower.body.id}>
        <CelestialBody body={lower.body} x={lensX} y={lowerY} r={60} theme={theme} />
      </ContinuityFocus>
      <Label x={lensX} y={781} size={25} width={240} fill={theme.secondary} text="Phóng đại" />
    </g>
    <Label x={lowerX} y={734} size={36} width={270} fill={theme.highlight} text={lower.label ?? (lower.body.label || 'Trái Đất')} />
    <Label x={lowerX} y={776} size={27} width={270} fill={theme.secondary} text={lower.value ?? (!left && !right ? '12.742 km' : '')} />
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
  const primary = supplied.find(({ kind }) => kind === 'star') ?? sun(theme);
  const orbiters = supplied.filter((body) => body !== primary);
  if (orbiters.length === 0) orbiters.push({ ...planet(theme), id: 'earth', label: 'Trái Đất' });
  const escape = primary.id === 'sun-ghost' || motion === 'trajectory';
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
      {escape ? <GhostStar x={cx} y={cy} r={61} color={theme.muted} />
        : <Body body={primary} x={cx} y={cy} r={clamp(primary.radiusPct * 2.6, 34, 73)} theme={theme} />}
    </ContinuityFocus>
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
          <CelestialBody {...{ body, x, y, r, theme }} />
        </ContinuityFocus>
      </g>;
    })}
    {escape && <g>
      <Label x={33} y={728} anchor="start" size={27} width={336} fill={theme.muted} text="Quỹ đạo cũ" />
      <path d="M36 753h89" stroke={theme.secondary} strokeOpacity=".59" strokeWidth="3" strokeDasharray="5 10" />
      <Label x={769} y={728} anchor="end" size={29} width={333} fill={theme.highlight} text={scene.metricValue ?? '~29,78 km/s'} />
      <path d="M679 753h90" stroke={theme.accent} strokeWidth="4" />
    </g>}
  </g>;
}

export function ReflectedSunlightDiagram({ scene, theme, progress, time, portrait }: DiagramProps) {
  const bodies = scene.bodies ?? [];
  const solar = bodies.find(({ kind }) => kind === 'star') ?? { ...sun(theme), id: 'sun', label: 'Mặt Trời' };
  const earth = bodies.find(({ kind }) => kind === 'planet') ?? { ...planet(theme), id: 'earth', label: 'Trái Đất' };
  const moon = bodies.find(({ kind }) => kind === 'moon') ?? diagramBody('moon', 'Mặt Trăng', '#CBD5E1', 10);
  const sx = portrait ? 171 : 149;
  const sy = portrait ? 148 : 201;
  const mx = portrait ? 602 : 470;
  const my = portrait ? 408 : 116;
  const ex = portrait ? 199 : 811;
  const ey = portrait ? 658 : 269;
  const solarRadius = portrait ? 88 : 67;
  const moonRadius = portrait ? 109 : 73;
  const earthRadius = portrait ? 81 : 63;
  const lit = (delay: number) => 1 - ease(clamp((progress - 0.35 - delay) / 0.22, 0, 1));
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
    <ContinuityFocus {...{ scene, theme, progress }} x={sx} y={sy} r={solarRadius} target={solar.id}>
      <g opacity={lit(0)}><Body body={solar} x={sx} y={sy} r={solarRadius} theme={theme} /></g>
      <GhostStar x={sx} y={sy} r={solarRadius} color={theme.accent} opacity={1 - lit(0)} />
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress }} x={mx} y={my} r={moonRadius} target="moon-silhouette">
      <ContinuityFocus {...{ scene, theme, progress }} x={mx} y={my} r={moonRadius} target={moon.id}>
        <g data-celestial-body="moon" transform={'translate(' + mx + ' ' + my + ') scale(' + moonRadius / 100 + ')'}>
          <circle r="100" fill="#202843" stroke={theme.muted} strokeWidth="2.8" />
          <circle r="98" fill={moon.color} opacity={moonlight * 0.86} />
          <path d="M-13 -99A100 100 0 0 1 33 94Q71 -13 -13 -99Z" fill={theme.ink} opacity={0.49 - 0.12 * moonlight} />
          {[[-40, -37, 17], [17, -48, 14], [-51, 25, 13], [9, 22, 23], [52, 53, 11], [-18, 65, 9]].map(([cx, cy, r]) =>
            <circle key={cx} data-lunar-crater="" cx={cx} cy={cy} r={r} fill={theme.ink} fillOpacity=".5"
              stroke={theme.muted} strokeWidth="2" strokeOpacity={0.38 + moonlight * 0.36} />)}
        </g>
      </ContinuityFocus>
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress }} x={ex} y={ey} r={earthRadius} target={earth.id}>
      <CelestialBody body={earth} x={ex} y={ey} r={earthRadius} theme={theme} />
    </ContinuityFocus>
    <Label x={sx} y={sy + solarRadius + 48} size={portrait ? 31 : 25} width={205} fill={theme.highlight} text={solar.label || 'Mặt Trời'} />
    <Label x={ex} y={ey + earthRadius + 43} size={portrait ? 31 : 25} width={210} fill={theme.highlight} text={earth.label || 'Trái Đất'} />
    <Label x={portrait ? 585 : mx} y={my + moonRadius + 45} size={portrait ? 27 : 25} width={portrait ? 416 : 500}
      fill={theme.highlight} text={(moon.label || 'Mặt Trăng') + ' · Không tự phát sáng'} />
  </g>;
}
