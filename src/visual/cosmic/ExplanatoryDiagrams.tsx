
import React from 'react';
import { clamp, ease } from '../rigs/geometry.ts';
import { Body, ContinuityFocus, GhostStar, GuideProbe, Label } from './CosmicGraphics.tsx';
import type { DiagramProps } from './CelestialDiagrams.tsx';
import { diagramBody, elapsedMetric, starSample } from './scene.ts';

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


export function PortraitGravity({ scene, theme, progress }: DiagramProps) {
  const cx = 390;
  const cy = 398;
  const earthRadius = 342;
  const earthAngle = 0.74;
  const stretch = 0.48;
  const wave = clamp((progress - 0.04) / 0.83, 0, 1) * earthRadius;
  const radii = Array.from({ length: 10 }, (_, i) => 34.2 * (i + 1));
  const center = scene.bodies?.[0] ?? { ...diagramBody('star', 'Mặt Trời', theme.accent, 18), id: 'sun' };
  const earth = scene.bodies?.[1] ?? { ...diagramBody('planet', 'Trái Đất', theme.secondary, 11), id: 'earth' };
  const dip = (r: number) => (140 - 97 * ease(clamp((wave - r) / 63, 0, 1))) * Math.exp(-((r / 164) ** 2));
  const gridX = (r: number, angle: number) => cx + r * Math.cos(angle);
  const gridY = (r: number, angle: number) => cy + r * stretch * Math.sin(angle) + dip(r);
  const ex = gridX(earthRadius, earthAngle);
  const ey = gridY(earthRadius, earthAngle);
  return <g>
    <path d="M390 82v587" stroke={theme.muted} strokeOpacity=".27" strokeDasharray="4 10" />
    {radii.map((r, i) => <ellipse key={r} cx={cx} cy={cy + dip(r)} rx={r} ry={r * stretch}
      stroke={i < 4 ? theme.secondary : theme.muted} strokeOpacity={i < 4 ? 0.52 : 0.4} strokeWidth="2" fill="none" />)}
    {Array.from({ length: 24 }, (_, i) => <polyline key={i}
      points={[0, ...radii].map((r) => gridX(r, i * tau / 24) + ',' + gridY(r, i * tau / 24)).join(' ')}
      stroke={theme.muted} strokeOpacity=".38" strokeWidth="1.5" fill="none" />)}
    <path d={'M' + cx + ' ' + gridY(0, 0) + 'Q' + gridX(175, earthAngle) + ' ' + gridY(175, earthAngle) + ' ' + ex + ' ' + ey}
      stroke={theme.secondary} strokeOpacity=".45" strokeDasharray="3 9" fill="none" />
    <ContinuityFocus {...{ scene, theme, progress }} x={cx} y={cy + dip(wave)} r={Math.min(wave, 78)} target="spacetime-wave">
      <g data-gravity-wave="" fill="none" stroke={theme.secondary} opacity={Math.min(1, wave / 28)}>
        <ellipse cx={cx} cy={cy + dip(wave)} rx={wave} ry={wave * stretch} strokeWidth="17" opacity=".17" />
        <ellipse cx={cx} cy={cy + dip(wave)} rx={wave} ry={wave * stretch} strokeWidth="4" />
        <circle cx={gridX(wave, earthAngle)} cy={gridY(wave, earthAngle)} r="7.5" fill={theme.highlight} />
      </g>
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress }} x={cx} y={249} r={75} target={center.id}>
      {center.kind === 'star' ? <GhostStar x={cx} y={249} r={clamp(center.radiusPct * 4.5, 48, 85)} color={theme.accent} />
        : <Body body={center} x={cx} y={249} r={clamp(center.radiusPct * 4.5, 48, 85)} theme={theme} />}
    </ContinuityFocus>
    <ContinuityFocus {...{ scene, theme, progress }} x={ex} y={ey} r={47} target={earth.id}>
      <Body body={earth} x={ex} y={ey} r={43} theme={theme} />
    </ContinuityFocus>
    <Label x={ex} y={ey + 87} size={31} width={230} fill={theme.highlight} text={earth.label} />
    <path d="M65 681h53" stroke={theme.secondary} strokeWidth="4" />
    <Label x={138} y={691} anchor="start" size={33} width={617} fill={theme.secondary} text="Biến thiên hấp dẫn lan ra" />
  </g>;
}

export function PortraitCutaway({ scene, theme, progress, time }: DiagramProps) {
  const cx = 367;
  const cy = 417;
  const r = 289;
  const id = scene.bodies?.find(({ id }) => id === 'earth')?.id ?? 'earth';
  const [ice, ocean, core] = scene.bodies ?? [];
  const open = 0.6 + 0.4 * ease(clamp(progress / 0.37, 0, 1));
  const upper = -1.07;
  const lower = 0.84;
  const layers = [
    { radius: r, color: ice?.color ?? '#C6E9FB' },
    { radius: 265, color: ocean?.color ?? '#347DC8' },
    { radius: 214, color: '#26395B' },
    { radius: 139, color: '#884943' },
    { radius: 91, color: core?.color ?? theme.accent },
  ];
  const leaders = [
    { d: 'M445 152L392 83H85', x: 85, y: 64, width: 295, text: ice?.label ?? 'Lớp băng bề mặt', color: layers[0].color },
    { d: 'M556 248L654 125H755', x: 514, y: 105, width: 260, text: ocean?.label ?? 'Đại dương lỏng', color: layers[1].color },
    { d: 'M440 454L643 650V743H743', x: 643, y: 776, width: 280, text: core?.label ?? 'Nguồn địa nhiệt', color: layers[4].color },
  ];
  return <g>
    <circle cx={cx} cy={cy} r="316" fill="none" stroke={theme.secondary} strokeOpacity=".22" strokeDasharray="4 12" strokeWidth="2" />
    <ContinuityFocus {...{ scene, theme, progress }} x={cx} y={cy} r={r} target={id}>
      <ContinuityFocus {...{ scene, theme, progress }} x={cx} y={cy} r={r} target="earth-interior">
        <circle cx={cx} cy={cy} r={r} fill="#31577C" stroke="#BEE8FA" strokeWidth="3" />
        <path d="M83 369Q147 181 289 143Q433 102 568 219
          L496 208 450 237 392 212 351 247 301 231 242 273 206 267 158 326Z" fill="#D3ECF2" />
        <path d="M95 457Q191 381 553 285 M120 534Q253 460 573 333 M178 607Q364 530 613 431"
          stroke="#A8D3EB" strokeOpacity=".33" strokeWidth="4" fill="none" />
        <g opacity={open}>
          {layers.map(({ radius, color }) => <path key={radius}
            d={'M' + cx + ' ' + cy + 'L' + point(cx, cy, radius, upper) + 'A' + radius + ' ' + radius + ' 0 0 1 '
              + point(cx, cy, radius, lower) + 'Z'}
            fill={color} stroke={theme.ink} strokeWidth="2.5" />)}
          {[0, 1, 2].map((i) => <g key={i} transform={'rotate(' + (-33 + i * 29) + ' ' + cx + ' ' + cy + ')'}
            stroke="#FFE0A3" fill="none" strokeWidth="4" strokeLinecap="round" opacity={0.6 + 0.35 * Math.sin(time * 4 - i)}>
            <path d="M431 417q17 -9 33 0t32 0l-11 -8m11 8-11 8" />
          </g>)}
        </g>
      </ContinuityFocus>
    </ContinuityFocus>
    {leaders.map(({ d, x, y, width, text, color }, i) => <g key={i}>
      <path d={d} stroke={color} strokeWidth="2" fill="none" />
      <Label {...{ x, y, width, text }} anchor={i === 2 ? 'middle' : 'start'} size={29} fill={theme.highlight} />
    </g>)}
  </g>;
}

export function HydrothermalDiagram(props: DiagramProps) {
  const { theme, time, seed, id, portrait } = props;
  const water = id + '-water';
  const warmth = id + '-vent-glow';
  return <g transform={portrait ? undefined : 'translate(235 30) scale(.61)'}>
    <defs>
      <linearGradient id={water} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#205072" stopOpacity=".85" />
        <stop offset=".28" stopColor="#12314F" />
        <stop offset="1" stopColor="#071721" />
      </linearGradient>
      <radialGradient id={warmth}>
        <stop offset="0" stopColor="#B4825F" stopOpacity=".66" />
        <stop offset=".54" stopColor="#774F4C" stopOpacity=".31" />
        <stop offset="1" stopColor="#66415B" stopOpacity="0" />
      </radialGradient>
    </defs>
    <path d="M19 58L157 40 255 54 365 35 526 56 697 36 781 53V737H19Z" fill={'url(#' + water + ')'} />
    <path d="M19 37L153 24 242 38 374 18 529 38 685 19 781 35V72L675 59 541 78 366 58 267 81 144 64 19 81Z"
      fill="#8ABAD4" opacity=".81" />
    <path d="M25 47L154 35 248 49 376 26 527 48 681 29 770 43" stroke="#D4EEF8" strokeWidth="3" fill="none" opacity=".75" />
    <Label x={44} y={141} anchor="start" size={28} width={350} fill="#D2E8FD" text="Không cần ánh nắng" />
    {[217, 306, 382].map((y, i) => <path key={y} d={'M35 ' + y + 'Q403 ' + (y + 32) + ' 767 ' + y}
      stroke="#5383A7" opacity={0.13 - i * 0.027} strokeWidth="2" fill="none" />)}
    <path d="M19 642L106 620 145 640 210 609 276 625 339 587 446 589 501 612 584 583 650 609 721 581 781 600V769
      L682 747 562 766 414 749 280 779 136 753 19 776Z" fill="#273448" stroke="#43536C" strokeWidth="3" />
    <path d="M19 700L106 668 190 696 290 656 376 692 493 650 584 679 709 642 781 653V754
      L655 728 565 752 438 731 274 759 131 735 19 756Z" fill="#182638" />
    <path d="M33 708l77-26 83 25 94-28 86 39 128-49 83 32 127-39 57 11"
      stroke="#4B596F" opacity=".64" strokeWidth="2" fill="none" />
    <ellipse cx={402} cy={437} rx={202} ry={274} fill={'url(#' + warmth + ')'} />
    <g data-vent-feature="plume">
      <path d="M376 426C375 377 397 386 385 351C369 315 348 306 343 276C330 211 416 196 403 155
        C456 198 450 240 421 272C408 299 457 330 434 368C423 394 415 407 416 426Z" fill="#6C594F" opacity=".47" />
      {Array.from({ length: 38 }, (_, i) => {
        const travel = ((i / 38 + time * (0.24 + 0.19 * starSample(seed, i, 4))) % 1);
        const x = 396 + (starSample(seed, i, 5) - 0.5) * (20 + travel * 157) + 19 * Math.sin(8 * travel + i * 0.22);
        return <circle key={i} cx={x} cy={424 - travel * 271} r={3 + 5 * travel * starSample(seed, i, 6)}
          fill={i % 3 === 0 ? '#EFA572' : '#C2937D'} opacity={0.82 * (1 - travel)} />;
      })}
    </g>
    <g data-vent-feature="chimney">
      <path d="M285 639L317 565 347 552 358 481 347 458 370 422 390 429 412 413 431 437
        427 508 450 529 463 587 500 631 455 663 354 656Z" fill="#344155" stroke="#65738C" strokeWidth="3" />
      <path d="M390 439L385 499 407 517 386 573 409 642 455 663 500 631 463 587 450 529 427 508 431 437Z"
        fill="#1A2536" />
      <path d="M370 422L391 424 413 413 431 437 404 446 347 458Z" fill="#8290A1" />
      <path d="M369 434L391 431 411 420 421 433 404 439 372 444Z" fill="#131D25" />
      <path d="M334 579l30-18 22 12m-50 59 45-22 24 11m9-99 16 8 4 26" fill="none"
        stroke="#7B726B" strokeWidth="4" opacity=".78" />
    </g>
    <g data-vent-feature="bacteria" strokeLinecap="round">
      {Array.from({ length: 18 }, (_, i) => {
        const x = 222 + i % 7 * 12 + 14 * starSample(seed, i, 7);
        const y = 591 + Math.floor(i / 7) * 12 - 16 * starSample(seed, i, 8);
        const color = i % 3 ? '#A7D4A8' : '#D5C877';
        const radius = 3 + 2 * starSample(seed, i, 9);
        return <g key={i} opacity={0.73 + 0.24 * Math.sin(time * 2.4 + i)}>
          <circle cx={x} cy={y} r={radius * 2.2} fill={color} opacity=".16" />
          <path d={'M' + x + ' ' + y + 'l7 -4'} stroke={color} strokeWidth={radius} />
        </g>;
      })}
    </g>
    <g data-vent-feature="tubeworms">
      {[486, 507, 527, 545, 569, 588, 603].map((x, i) => {
        const floor = 621 + (i % 3) * 7;
        const top = floor - (39 + i * 13 % 54);
        const bend = (i - 3) * 5 + 3 * Math.sin(time * 2.2 + i);
        return <g key={x} strokeLinecap="round">
          <path d={'M' + x + ' ' + floor + 'q-6 -22 ' + bend + ' ' + (top - floor)}
            fill="none" stroke={i % 2 ? '#E2CFBB' : '#B5BDCE'} strokeWidth="8" />
          <path d={'M' + (x + bend) + ' ' + top + 'l' + bend / 6 + ' -8'}
            stroke={i % 2 ? '#F29189' : '#E27381'} strokeWidth="10" />
        </g>;
      })}
    </g>
    <g fill="none" strokeWidth="2">
      <path d="M420 493L483 445H755" stroke="#E4AB8C" />
      <path d="M249 589L194 530H43" stroke="#ABD6AA" />
      <path d="M553 608L615 700H755" stroke="#D9A8AE" />
    </g>
    <Label x={500} y={428} anchor="start" size={26} width={260} fill={theme.highlight} text="Miệng phun thủy nhiệt" />
    <Label x={43} y={519} anchor="start" size={28} width={298} fill="#B4E1BF" text="Vi khuẩn hóa tổng hợp" />
    <Label x={755} y={734} anchor="end" size={28} width={220} fill="#F2BCC3" text="Giun ống" />
  </g>;
}

export function PortraitTimeline({ scene, theme, progress, time }: DiagramProps) {
  const milestones = scene.bodies?.length ? scene.bodies : [
    diagramBody('star', '00:00 · Giả định', theme.accent, 11),
    diagramBody('planet', '8:20 · Sáng & Hấp dẫn', theme.secondary, 12),
    diagramBody('moon', 'Tiếp tuyến & Trăng tối', theme.muted, 11),
    diagramBody('planet', 'Hóa tổng hợp', '#588BEB', 12),
  ];
  const x = 149;
  const upper = milestones.length === 1 ? 360 : 88;
  const lower = milestones.length === 1 ? 360 : 686;
  const step = (lower - upper) / Math.max(1, milestones.length - 1);
  const sweep = clamp((progress - 0.04) / 0.83, 0, 1);
  const front = upper + sweep * (lower - upper);
  const active = Math.min(milestones.length - 1, Math.floor(sweep * Math.max(1, milestones.length - 1)));
  const markerSize = Math.min(44, step * 0.36 || 44);
  return <g>
    <path d={'M' + x + ' ' + upper + 'V' + lower} fill="none" stroke={theme.muted} strokeOpacity=".3" strokeWidth="4" />
    <path d={'M' + x + ' ' + upper + 'V' + front} fill="none" stroke={theme.secondary} strokeOpacity=".24" strokeWidth="18" />
    <path data-timeline-spine="vertical" d={'M' + x + ' ' + upper + 'V' + front}
      fill="none" stroke={theme.secondary} strokeWidth="5" strokeLinecap="round" />
    <circle cx={x} cy={front} r="7" fill={theme.highlight} />
    {milestones.map((body, index) => {
      const y = upper + step * index;
      const selected = index === active;
      const position = body.label.indexOf(' · ');
      const timeLabel = position < 0 ? '' : body.label.slice(0, position);
      const description = position < 0 ? body.label : body.label.slice(position + 3);
      const twoLines = timeLabel && step > 120;
      return <g key={index} opacity={index <= active ? 1 : 0.75}>
        <path d={'M' + x + ' ' + y + 'H250'} stroke={theme.muted} strokeDasharray="3 7" />
        {selected && <circle cx={x} cy={y} r={25 + 3 * Math.sin(time * 3)} fill="none" stroke={body.color} strokeOpacity=".63" />}
        <circle cx={x} cy={y} r="10" stroke={body.color} strokeWidth="3" fill={selected ? body.color : theme.paper} />
        <ContinuityFocus {...{ scene, theme, progress }} x={260} y={y} r={markerSize} target={body.id}>
          <Body body={body} x={260} y={y} r={markerSize} theme={theme} />
        </ContinuityFocus>
        {twoLines && <Label x={335} y={y - 5} anchor="start" size={47} width={421} text={timeLabel} fill={body.color} weight={740} />}
        <Label x={335} y={y + (twoLines ? 36 : 10)} anchor="start" size={34} width={421}
          text={twoLines ? description : body.label} fill={theme.highlight} />
      </g>;
    })}
  </g>;
}

export function PortraitFact({ scene, theme, progress, time, motion }: DiagramProps) {
  const cx = 400;
  const cy = 358;
  const radius = 303;
  const emphasis = scene.metricValue ?? scene.bodies?.[0]?.label ?? scene.headline;
  const amount = ease(clamp(progress / 0.76, 0, 1));
  const pulse = motion === 'pulse-callout' ? 3 * Math.sin(time * 4) : 0;
  const arc = (r: number, start: number, fraction: number) => 'M' + point(cx, cy, r, start) + 'A' + r + ' ' + r + ' 0 '
    + (fraction > 0.5 ? 1 : 0) + ' 1 ' + point(cx, cy, r, start + tau * fraction);
  return <g>
    <circle cx={cx} cy={cy} r={radius} fill={theme.ink} fillOpacity=".23" stroke={theme.secondary} strokeOpacity=".21" />
    <circle cx={cx} cy={cy} r={radius - 31} fill="none" stroke={theme.muted} strokeOpacity=".26" strokeDasharray="2 10" strokeWidth="3" />
    {[0, 1, 2].map((index) => <path key={index} d={arc(radius + pulse + index * 16, -Math.PI * (0.9 - 0.59 * index), 0.22 + 0.11 * amount)}
      fill="none" stroke={index === 1 ? theme.accent : theme.secondary} strokeOpacity={index === 1 ? 0.9 : 0.51} strokeWidth={index === 1 ? 5 : 2} />)}
    {Array.from({ length: 36 }, (_, i) => {
      const angle = i / 36 * tau;
      return <path key={i} d={'M' + point(cx, cy, radius - 13, angle) + 'L' + point(cx, cy, radius - (i % 3 ? 18 : 27), angle)}
        stroke={theme.muted} strokeWidth="1.5" strokeOpacity=".45" />;
    })}
    {emphasis && <g transform={'translate(0 ' + (12 * (1 - amount)) + ')'}>
      <Label x={cx} y={cy + 34} text={elapsedMetric(emphasis, amount)} size={147} width={496} fill={theme.highlight} weight={760} />
      {scene.metricUnit && <Label x={cx} y={cy + 95} text={scene.metricUnit} size={32} width={450} fill={theme.secondary} />}
    </g>}
    {scene.showGuideProbe && <GuideProbe x={175} y={699} time={time} theme={theme} scale={0.68} />}
  </g>;
}
