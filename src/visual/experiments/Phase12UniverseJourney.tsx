import React, { type ReactNode } from 'react';
import { useCurrentFrame } from 'remotion';
import { MotionObjectSpecSchema } from '../../../contracts/motion.schema.ts';
import { TomHungCosmic, TomHungInstrument } from '../motion-engine/tomhung-cosmic.tsx';
import { DEFAULT_TOMHUNG_STATE, evaluateTomHungPose } from '../motion-engine/tomhung-rig.ts';
import { clamp, lerp, monotoneSpline, mulberry32, segmentProgress } from '../motion-engine/math.ts';
import {
  ARRIVAL, DURATION, FPS, GALACTIC_CENTER, GALACTIC_RADIUS, HEIGHT, HORIZON_RADIUS, OBSERVER, PROXIMA, SUN, WIDTH,
  beatAt, cameraAt, captionAt, clipReveal, ease, logZoom, mixPoint, parallax, point, spring, wobble, worldToScreen,
  type JourneyCamera,
} from './phase12-universe-data.ts';

const INK = '#061821';
const CREAM = '#FFF4DB';
const GOLD = '#FFD42A';
const CYAN = '#6DE3F1';
const PALE = '#AED3DB';
const FONT = '"Segoe UI", Arial, sans-serif';
const TAU = 2 * Math.PI;

const opacityBetween = (frame: number, start: number, peak: number, hold: number, end: number) =>
  ease(frame, start, peak) * (1 - ease(frame, hold, end));

function Reveal({ id, frame, start, x = 96, y, size, color = CREAM, align = 'start', weight = 700, children }: {
  id: string; frame: number; start: number; x?: number; y: number; size: number; color?: string;
  align?: 'start' | 'middle' | 'end'; weight?: number; children: ReactNode;
}) {
  return <g>
    <defs><clipPath id={id}><rect x="72" width="848" {...clipReveal(y, size, frame, start)} /></clipPath></defs>
    <text x={x} y={y} clipPath={`url(#${id})`} textAnchor={align} fontSize={size} fontWeight={weight}
      fill={color} stroke={INK} strokeWidth="3" paintOrder="stroke">{children}</text>
  </g>;
}

function Definitions() {
  return <defs>
    <radialGradient id="deep-space" cx=".56" cy=".49" r=".67">
      <stop stopColor="#12283A" /><stop offset=".65" stopColor="#091522" /><stop offset="1" stopColor="#050A13" />
    </radialGradient>
    <linearGradient id="edge-shade" x2="0" y2="1" x1="0" y1="0">
      <stop stopColor="#050A13" stopOpacity=".74" /><stop offset=".31" stopColor="#050A13" stopOpacity="0" />
      <stop offset=".62" stopColor="#050A13" stopOpacity="0" /><stop offset=".87" stopColor="#050A13" stopOpacity=".83" />
      <stop offset="1" stopColor="#050A13" />
    </linearGradient>
    <radialGradient id="cyan-halo">
      <stop stopColor="#87F8FF" stopOpacity=".7" /><stop offset=".25" stopColor="#3DC8EE" stopOpacity=".28" />
      <stop offset="1" stopColor="#1B55BE" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="gold-halo">
      <stop stopColor="#FFF6BB" stopOpacity=".82" /><stop offset=".29" stopColor="#FFD251" stopOpacity=".4" />
      <stop offset="1" stopColor="#F57622" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="red-halo">
      <stop stopColor="#FFF0C8" stopOpacity=".82" /><stop offset=".27" stopColor="#FF6741" stopOpacity=".46" />
      <stop offset="1" stopColor="#B63143" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="earth" cx=".24" cy=".19" r=".82">
      <stop stopColor="#76DAEC" /><stop offset=".18" stopColor="#2C8BAA" /><stop offset=".5" stopColor="#153F6D" />
      <stop offset=".79" stopColor="#0D2442" /><stop offset="1" stopColor="#080E1D" />
    </radialGradient>
    <radialGradient id="sun" cx=".55" cy=".46" r=".57">
      <stop stopColor="#FFFBE1" /><stop offset=".41" stopColor="#FFE5A1" /><stop offset=".78" stopColor="#FFAB49" />
      <stop offset="1" stopColor="#F6722F" />
    </radialGradient>
    <radialGradient id="proxima">
      <stop stopColor="#FFF6DC" /><stop offset=".4" stopColor="#FFC878" /><stop offset=".81" stopColor="#F67C50" />
      <stop offset="1" stopColor="#B93A4F" />
    </radialGradient>
    <radialGradient id="galaxy-disc">
      <stop stopColor="#214D76" stopOpacity=".68" /><stop offset=".54" stopColor="#172E62" stopOpacity=".38" />
      <stop offset="1" stopColor="#22234B" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="galaxy-core">
      <stop stopColor="#FFF4DE" /><stop offset=".14" stopColor="#F9B7A0" stopOpacity=".87" />
      <stop offset=".38" stopColor="#B26F99" stopOpacity=".50" /><stop offset="1" stopColor="#6D63C9" stopOpacity="0" />
    </radialGradient>
    <radialGradient id="horizon-glass">
      <stop stopColor="#285572" stopOpacity=".40" /><stop offset=".49" stopColor="#10263D" stopOpacity=".13" />
      <stop offset=".91" stopColor="#2B7C9C" stopOpacity=".22" /><stop offset="1" stopColor="#62DEF1" stopOpacity=".26" />
    </radialGradient>
    <linearGradient id="flight-ray"><stop stopColor="#FF9D41" stopOpacity=".36" /><stop offset=".68" stopColor="#FFD267" />
      <stop offset="1" stopColor="#FFF5B9" stopOpacity=".66" /></linearGradient>
    <clipPath id="earth-mask"><circle r="100" /></clipPath>
    <clipPath id="horizon-mask"><circle r="100" /></clipPath>
    <clipPath id="expansion-grid"><rect x="96" y="593" width="810" height="522" /></clipPath>
  </defs>;
}

function seededStars(seed: number, count: number, width: number, height: number) {
  const random = mulberry32(seed);
  return Array.from({ length: count }, () => ({
    x: random() * width - width / 2, y: random() * height - height / 2, r: .65 + random() ** 3 * 3.7,
  }));
}

function starPath(stars: ReturnType<typeof seededStars>) {
  return stars.map(({ x, y, r }) => {
    const radius = r.toFixed(2);
    return `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${radius} ${radius} 0 1 0 ${(r * 2).toFixed(2)} 0a${radius} ${radius} 0 1 0 ${(-r * 2).toFixed(2)} 0`;
  }).join('');
}

const sky = [
  { depth: .004, color: '#86AEC0', opacity: .35, d: starPath(seededStars(43, 420, 1800, 2900)) },
  { depth: .010, color: '#9BCDDC', opacity: .5, d: starPath(seededStars(74, 160, 2300, 3600)) },
  { depth: .017, color: '#F4DAAB', opacity: .58, d: starPath(seededStars(389, 52, 3100, 5100)) },
];

function Starfield({ frame, camera }: { frame: number; camera: JourneyCamera }) {
  return <g>
    <rect width={WIDTH} height={HEIGHT} fill="url(#deep-space)" />
    <ellipse cx={camera.observer.x + 122} cy={camera.observer.y - 175} rx="740" ry="580" fill="url(#cyan-halo)" opacity=".13" />
    {sky.map(({ depth, color, opacity, d }) => <path key={depth} d={d} fill={color} opacity={opacity}
      transform={`translate(${540 + (540 - camera.observer.x) * depth * 16} ${950 + (950 - camera.observer.y) * depth * 7}) scale(${parallax(camera.zoom, depth)}) rotate(${frame * depth * .28})`} />)}
  </g>;
}

function Earth({ x, y, radius, frame }: { x: number; y: number; radius: number; frame: number }) {
  return <g transform={`translate(${x} ${y}) scale(${radius / 100})`}>
    <circle r="110" fill="#3DC7F2" opacity=".13" />
    <circle r="104" fill="#4BE5FC" opacity=".33" />
    <circle r="100" fill="url(#earth)" />
    <g clipPath="url(#earth-mask)">
      <g transform={`rotate(${-18 + frame * .065})`} opacity=".73" fill="#52A8A5">
        <path d="M-87-56 -75-69 -44-81 -27-68 -9-65 1-53 -9-47 -17-29 -27-25 -35-11 -27 4 -31 11 -45 3 -53-11 -67-15 -75-29 -98-35Z" />
        <path d="M-37 7 -18 7 0 25 12 35 3 52 -12 61 -17 78 -29 93 -37 74 -32 60 -40 38 -43 20Z" />
        <path d="M29-55 50-72 84-63 103-30 83-21 78-9 60-17 52-8 42-16 27-17 24-25 16-28 18-46Z" />
        <path d="M35-11 53-3 60 11 48 37 33 47 20 29 17 10 22-5ZM69 46 87 31 102 49 99 66 77 71 66 62Z" />
      </g>
      <g fill="none" stroke="#B4EFF5" strokeLinecap="round" opacity=".55" transform={`rotate(${frame * .11 - 32})`}>
        <path strokeWidth="2" d="M-100-27Q-56-56-18-33T54-34M-106 24Q-75 9-58 15T-2 8M-25 42Q5 22 39 34T100 19M-49 72Q-8 60 22 69T82 53" />
        <path strokeWidth="1" d="M-97-40Q-55-67-20-46T59-46M-52 79Q-5 69 24 76T83 61" />
      </g>
    </g>
    <path d="M-99 15A100 100 0 0 1 62-78" fill="none" stroke="#8FEAFF" strokeWidth="1.45" opacity=".92" />
  </g>;
}

function Light({ x, y, radius, color = 'gold', strength = 1 }: {
  x: number; y: number; radius: number; color?: 'gold' | 'cyan' | 'red'; strength?: number;
}) {
  const fill = color === 'gold' ? '#FFF1AA' : color === 'red' ? '#FFE0A7' : '#BBFBFF';
  return <g opacity={strength}>
    <circle cx={x} cy={y} r={radius * 4.3} fill={`url(#${color}-halo)`} />
    <circle cx={x} cy={y} r={radius} fill={fill} />
  </g>;
}

function Ring({ x, y, radius, color = CYAN, strength = 1 }: {
  x: number; y: number; radius: number; color?: string; strength?: number;
}) {
  return <g opacity={strength} transform={`translate(${x} ${y})`} fill="none">
    <circle r={radius} stroke={color} strokeWidth="11" opacity=".12" />
    <circle r={radius} stroke={color} strokeWidth="3" />
    <circle r={radius + 9} stroke={color} strokeWidth="1.2" strokeDasharray="4 11" opacity=".52" />
  </g>;
}

const photonTravel = (frame: number) => segmentProgress(frame, 219, ARRIVAL);
const beamStart = point(SUN.x + .115, SUN.y + .027);

function SolarSystem({ frame, camera }: { frame: number; camera: JourneyCamera }) {
  const earth = worldToScreen(camera, OBSERVER);
  const sun = worldToScreen(camera, SUN);
  const beam = worldToScreen(camera, beamStart);
  const earthRadius = camera.zoom * logZoom(.33, .096, ease(frame, 86, 180));
  const solarOpacity = opacityBetween(frame, 128, 192, 415, 444);
  const ray = photonTravel(frame);
  const entrance = opacityBetween(frame, 32, 53, 161, 188);
  const gate = worldToScreen(camera, mixPoint(point(-.08, -.34), point(-.63, -.14), ease(frame, 125, 176)));
  const gateRadius = 42 + 78 * spring((frame - 43) / FPS, 11, 6) + 530 * ease(frame, 134, 181);
  const collapse = opacityBetween(frame, 417, 439, 630, 718);
  return <g>
    {solarOpacity > 0 && <g opacity={solarOpacity}>
      <path d={`M${beam.x} ${beam.y}L${earth.x} ${earth.y}`} stroke="#FFB445" strokeWidth="24" opacity=".13" />
      <path d={`M${beam.x} ${beam.y}L${earth.x} ${earth.y}`} stroke="url(#flight-ray)" strokeWidth="4" />
      <circle cx={sun.x} cy={sun.y} r={camera.zoom * .315} fill="url(#gold-halo)" />
      <circle cx={sun.x} cy={sun.y} r={camera.zoom * .132} fill="url(#sun)" stroke="#FAD68C" strokeWidth="2" />
      {frame >= 219 && [0, .035, .071, .113, .16].map((delay, i) => {
        const p = mixPoint(beam, earth, clamp(ray - delay));
        return <Light key={delay} {...p} radius={8.5 - i * 1.25} strength={(1 - i * .15) * (1 - ease(frame, 338, 366))} />;
      })}
      <Ring {...earth} radius={Math.max(12, earthRadius) + 12 + 40 * ease(frame, ARRIVAL, ARRIVAL + 20)}
        color={GOLD} strength={opacityBetween(frame, ARRIVAL, ARRIVAL + 3, ARRIVAL + 8, ARRIVAL + 31)} />
    </g>}
    {earthRadius > .6 && <Earth {...earth} radius={earthRadius} frame={frame} />}
    <Light {...earth} radius={7} strength={collapse} />
    {entrance > 0 && <Ring {...gate} radius={gateRadius} color={GOLD} strength={entrance} />}
  </g>;
}

function NearbyStars({ frame, camera }: { frame: number; camera: JourneyCamera }) {
  const opacity = opacityBetween(frame, 448, 488, 655, 706);
  if (!opacity) return null;
  const local = worldToScreen(camera, OBSERVER);
  const star = worldToScreen(camera, PROXIMA);
  const pulse = mixPoint(star, local, segmentProgress(frame, 531, 632));
  const tail = mixPoint(star, local, segmentProgress(frame - 12, 531, 632));
  const radius = clamp(31 * camera.zoom / .00257, 2, 55);
  const leader = opacityBetween(frame, 544, 569, 632, 666);
  return <g opacity={opacity}>
    <path d={`M${local.x} ${local.y}L${star.x} ${star.y}`} fill="none" stroke={CYAN} strokeWidth="2.7" strokeDasharray="5 10" opacity=".68" />
    <circle cx={star.x} cy={star.y} r={radius * 5.6} fill="url(#red-halo)" />
    <circle cx={star.x} cy={star.y} r={radius} fill="url(#proxima)" stroke="#FFC697" strokeWidth="1.5" />
    <path d={`M${tail.x} ${tail.y}L${pulse.x} ${pulse.y}`} stroke={CYAN} strokeWidth="5" opacity=".72" />
    <Light {...pulse} radius={7.5} color="cyan" strength={opacityBetween(frame, 531, 542, 632, 650)} />
    <g opacity={leader}>
      <path d={`M${star.x} ${star.y - radius - 11}L${star.x - 40} 693H280`} fill="none" stroke="#81CDD6" strokeWidth="1.7" />
      <Reveal id="old-light" frame={frame} start={546} x={280} y={665} size={34} color={PALE}>
        Ánh sáng rời đi &gt; 4 năm trước
      </Reveal>
    </g>
  </g>;
}

const galaxyRandom = mulberry32(8166);
const armPoint = (arm: number, t: number) => {
  const a = arm * TAU / 4 + 4.7 * t;
  return point(Math.cos(a) * t * 100, Math.sin(a) * t * 100);
};
const arms = Array.from({ length: 4 }, (_, arm) => Array.from({ length: 48 }, (_, i) => {
  const p = armPoint(arm, (i + 3) / 51);
  return `${i === 0 ? 'M' : 'L'}${p.x.toFixed(3)} ${p.y.toFixed(3)}`;
}).join(''));
const galaxyDust = Array.from({ length: 4 }, (_, shade) => starPath(Array.from({ length: 176 }, () => {
  const t = .15 + galaxyRandom() * .83;
  const p = armPoint(Math.floor(galaxyRandom() * 4), t);
  return { x: p.x + (galaxyRandom() - .5) * 17, y: p.y + (galaxyRandom() - .5) * 15, r: .12 + galaxyRandom() ** 3 * (.62 + shade * .22) };
})));

function MilkyWay({ frame, camera }: { frame: number; camera: JourneyCamera }) {
  const opacity = opacityBetween(frame, 695, 750, 851, 941);
  if (!opacity) return null;
  const center = worldToScreen(camera, GALACTIC_CENTER);
  const radius = GALACTIC_RADIUS * camera.zoom;
  return <g opacity={opacity} transform={`translate(${center.x} ${center.y}) rotate(-24) scale(${radius / 100} ${radius / 174})`}>
    <ellipse rx="115" ry="106" fill="url(#galaxy-disc)" />
    <g transform={`rotate(${-53 + (frame - 728) * .091})`}>
      {arms.map((d, i) => <g key={i} fill="none" strokeLinecap="round">
        <path d={d} stroke={i % 2 ? '#3B72BD' : '#755DC0'} strokeWidth="16" opacity=".13" />
        <path d={d} stroke={i % 2 ? '#4FA8C2' : '#875FAF'} strokeWidth="8" opacity=".20" />
        <path d={d} stroke={i % 2 ? '#A3CFDD' : '#D8B4CB'} strokeWidth="3" opacity=".28" />
      </g>)}
      {galaxyDust.map((d, i) => <path key={i} d={d} fill={['#63B3D9', '#B0CBFF', '#EDD4CC', '#FFF0D1'][i]} opacity={.43 + i * .12} />)}
    </g>
    <ellipse rx="51" ry="31" transform="rotate(19)" fill="url(#galaxy-core)" />
    <ellipse rx="22" ry="12" transform="rotate(19)" fill="url(#galaxy-core)" />
  </g>;
}

const gridCenter = point(501, 874);
const gridSpacing = (frame: number) => logZoom(93, 174, ease(frame, 917, 1111));
const gridSource = (frame: number) => point(gridCenter.x + gridSpacing(frame) * 1.9, gridCenter.y);
const gridObserver = (frame: number) => point(gridCenter.x - gridSpacing(frame) * 1.9, gridCenter.y);
const gridReveal = (frame: number) => ease(frame, 852, 905);
const gridFade = (frame: number) => 1 - ease(frame, 1138, 1212);

function GridGalaxy({ x, y, index, opacity, frame }: { x: number; y: number; index: number; opacity: number; frame: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${index * 63 + frame * .05})`} opacity={opacity}>
    <ellipse rx="55" ry="29" fill="url(#cyan-halo)" />
    <path d="M-37 5C-18-20 25-19 32-6S4 14-10 8-7-8 8-6M37-5C18 20-25 19-32 6S-4-14 10-8 7 8-8 6"
      fill="none" stroke="#89CDDC" strokeWidth="2.5" />
    <ellipse rx="7" ry="4" fill="#E8EDCF" />
  </g>;
}

function Expansion({ frame }: { frame: number }) {
  const exposure = gridReveal(frame) * gridFade(frame);
  if (!exposure) return null;
  const source = gridSource(frame);
  const observer = gridObserver(frame);
  const spacing = gridSpacing(frame);
  const flight = segmentProgress(frame, 892, 1101);
  const launch = gridSource(892);
  const arrival = gridObserver(1101);
  const photon = lerp(launch.x, arrival.x, flight);
  const measureY = 1115;
  return <g opacity={exposure}>
    <ellipse cx={gridCenter.x} cy={gridCenter.y} rx="700" ry="470" fill="url(#cyan-halo)" opacity=".22" />
    <g clipPath="url(#expansion-grid)" stroke="#79BECA" strokeWidth="2.6" opacity=".57">
      {Array.from({ length: 15 }, (_, i) => {
        const x = gridCenter.x + (i - 7) * spacing;
        return <path key={i} d={`M${x} 580v538`} opacity={1 - Math.abs(i - 7) * .09} />;
      })}
      {[-3, -2, -1, 0, 1, 2, 3].map((i) => <path key={i}
        d={`M96 ${gridCenter.y + i * 83}H906`} opacity={1 - Math.abs(i) * .18} />)}
    </g>
    <GridGalaxy {...source} index={2} frame={frame} opacity={1} />
    <GridGalaxy x={gridCenter.x - spacing * 1.4} y={gridCenter.y - 167} index={3} frame={frame} opacity={.62} />
    <GridGalaxy x={gridCenter.x + spacing * .94} y={gridCenter.y + 168} index={1} frame={frame} opacity={.65} />
    <GridGalaxy x={gridCenter.x + spacing * .6} y={gridCenter.y - 248} index={5} frame={frame} opacity={.4} />
    <path d={`M${source.x} ${source.y}H${observer.x}`} stroke="#A4CBD6" strokeDasharray="5 9" strokeWidth="2" opacity=".43" />
    <g opacity={opacityBetween(frame, 891, 906, 1103, 1130)}>
      <path d={`M${Math.min(photon + 91, source.x)} ${source.y}H${photon}`} stroke={GOLD} strokeWidth="6" strokeLinecap="round" />
      <path d={`M${photon + 15} ${source.y - 12}l-15 12 15 12`} fill="none" stroke="#FFF1AA" strokeWidth="3" />
      <Light x={photon} y={source.y} radius={7} />
    </g>
    <Reveal id="grid-observer" frame={frame} start={871} x={observer.x} y={979} size={30} align="middle" color={CYAN}>Ta</Reveal>
    <Reveal id="grid-source" frame={frame} start={871} x={source.x - 5} y={979} size={30} align="middle" color={PALE}>Nguồn sáng</Reveal>
    <g opacity={ease(frame, 1004, 1026)}>
      <path d={`M${observer.x} ${measureY - 12}v24m0-12H${source.x}m0-12v24`} fill="none" stroke={CYAN} strokeWidth="2.2" />
      <Reveal id="grid-distance" frame={frame} start={1009} x={gridCenter.x} y={1180} size={37} align="middle" color={CYAN}>
        Khoảng cách hiện nay
      </Reveal>
    </g>
  </g>;
}

const webRandom = mulberry32(2903);
const filaments = Array.from({ length: 29 }, () => {
  const a = webRandom() * TAU;
  const radius = webRandom() ** .57 * 98;
  const x = Math.cos(a) * radius;
  const y = Math.sin(a) * radius;
  const angle = webRandom() * TAU;
  const length = 10 + webRandom() * 27;
  const x2 = x + Math.cos(angle) * length;
  const y2 = y + Math.sin(angle) * length;
  return { x, y, d: `M${x} ${y}Q${(x + x2) / 2 - 7} ${(y + y2) / 2 + 6} ${x2} ${y2}`, radius: 1 + webRandom() * 4 };
});
const cosmicDust = starPath(seededStars(2063, 282, 197, 197).map((s) => ({ ...s, r: s.r * .27 })));
const exterior = [
  [123, 689, .93], [132, 1147, .71], [890, 636, .75], [887, 1171, .92], [754, 1393, .59], [289, 574, .5], [974, 970, .69],
];

function Horizon({ frame, camera }: { frame: number; camera: JourneyCamera }) {
  const exposure = ease(frame, 1155, 1233);
  if (!exposure) return null;
  const center = worldToScreen(camera, OBSERVER);
  // While the rim is off canvas, bound the painted shape to avoid huge SVG raster surfaces.
  const radius = Math.min(2400, HORIZON_RADIUS * camera.zoom);
  const detail = ease(frame, 1204, 1233);
  return <g opacity={exposure}>
    {frame >= 1235 && <g opacity={ease(frame, 1235, 1281)}>
      {exterior.map(([x, y, scale], i) => <g key={x} transform={`translate(${x} ${y}) scale(${scale}) translate(${(frame - 1260) * (x - 500) / 1550} 0)`}>
        <GridGalaxy x={0} y={0} index={i} frame={frame} opacity={.32} />
      </g>)}
      <Reveal id="unknown" frame={frame} start={1283} x={860} y={1128} size={52} align="middle" color={PALE}>?</Reveal>
    </g>}
    <g transform={`translate(${center.x} ${center.y}) scale(${radius / 100})`}>
      <circle r="100" fill="url(#horizon-glass)" />
      {detail > 0 && <g clipPath="url(#horizon-mask)" opacity={detail}>
        <g transform={`rotate(${(frame - 1230) * .067})`}>
          {filaments.map(({ x, y, d, radius: r }, i) => <g key={i}>
            <ellipse cx={x} cy={y} rx={r * 3.7} ry={r * 2.6} fill={i % 3 ? 'url(#cyan-halo)' : 'url(#gold-halo)'} opacity=".60" />
            <path d={d} fill="none" stroke={i % 3 ? '#7EBBF3' : '#E6C9A5'} strokeWidth=".65" opacity=".48" />
            <circle cx={x} cy={y} r=".9" fill="#C4EEFF" />
          </g>)}
          <path d={cosmicDust} fill="#BADEF1" opacity=".52" />
        </g>
      </g>}
      <g fill="none" stroke={CYAN}>
        <circle r="100" strokeWidth="6" opacity=".12" />
        <circle r="100" strokeWidth="1" />
        <circle r="103" strokeWidth=".3" strokeDasharray="1 2.4" opacity=".72" />
      </g>
    </g>
    <g opacity={detail} fill="none" stroke="#A6E8F0" strokeWidth="2">
      <path d={`M${center.x - radius + 14} ${center.y - 7}l-14 7 14 7M${center.x - radius} ${center.y}h${radius * 2}m-14-7 14 7-14 7`} opacity=".82" />
    </g>
  </g>;
}

function Observer({ frame, camera }: { frame: number; camera: JourneyCamera }) {
  const center = mixPoint(worldToScreen(camera, OBSERVER), gridObserver(frame), gridReveal(frame) * gridFade(frame));
  const visible = opacityBetween(frame, 510, 544, 1379, 1400);
  const settle = wobble((frame - 1101) / FPS, 19, 5);
  const galacticMarker = 8 * opacityBetween(frame, 706, 748, 851, 913);
  return <g opacity={visible}>
    <Ring {...center} radius={12 + galacticMarker + 3 * Math.sin(frame / 23) + 15 * settle} />
    <Light {...center} radius={4.7} color="cyan" strength={.88} />
  </g>;
}

const hostKeys = [
  [0, -125, 1140, 1.12], [46, 209, 1170, 1.11], [108, 289, 1134, 1.04], [132, 334, 1124, 1],
  [162, 433, 1064, .68], [188, 271, 1080, .83], [243, 350, 1118, .87], [336, 682, 1184, .92],
  [401, 636, 1190, .84], [478, 298, 1182, .93], [557, 337, 1195, .90], [643, 346, 1184, .84],
  [744, 797, 1208, .97], [810, 761, 1225, .96], [858, 778, 1215, .91], [901, 1112, 1183, .81],
  [1195, 1068, 1270, .78], [1245, 822, 1217, .97], [1313, 778, 1149, 1.01], [DURATION, 776, 1168, 1.01],
];
const hostX = monotoneSpline(hostKeys.map(([f, x]) => [f, x]));
const hostY = monotoneSpline(hostKeys.map(([f, , y]) => [f, y]));
const hostScale = monotoneSpline(hostKeys.map(([f, , , scale]) => [f, scale]));

const hostStates: Parameters<typeof evaluateTomHungPose>[0]['states'] = [
  { ...DEFAULT_TOMHUNG_STATE, motion: 'enter', facing: 'three-quarter-right', squash: .08 },
  { ...DEFAULT_TOMHUNG_STATE, frame: 37, motion: 'look-at', emotion: 'curious', facing: 'three-quarter-right', crownBounce: .25 },
  { ...DEFAULT_TOMHUNG_STATE, frame: 133, motion: 'fly', facing: 'three-quarter-right', anticipationFrames: 7 },
  { ...DEFAULT_TOMHUNG_STATE, frame: 200, motion: 'fly', facing: 'three-quarter-right', motionBlendFrames: 16 },
  { ...DEFAULT_TOMHUNG_STATE, frame: 333, motion: 'brand-signature', brandSignatureVariant: 'crown-bounce', facing: 'three-quarter-right' },
  { ...DEFAULT_TOMHUNG_STATE, frame: 395, motion: 'fly', facing: 'three-quarter-left', motionBlendFrames: 18 },
  { ...DEFAULT_TOMHUNG_STATE, frame: 472, motion: 'hold-object', facing: 'three-quarter-right',
    handAttachment: { hand: 'right', propKind: 'telescope' } },
  { ...DEFAULT_TOMHUNG_STATE, frame: 663, motion: 'look-at', facing: 'front' },
  { ...DEFAULT_TOMHUNG_STATE, frame: 724, motion: 'surprise', emotion: 'surprised', facing: 'three-quarter-left', crownBounce: .25 },
  { ...DEFAULT_TOMHUNG_STATE, frame: 758, motion: 'present', facing: 'three-quarter-left' },
  { ...DEFAULT_TOMHUNG_STATE, frame: 855, motion: 'fly', facing: 'three-quarter-right' },
  { ...DEFAULT_TOMHUNG_STATE, frame: 1188, motion: 'fly', facing: 'three-quarter-left' },
  { ...DEFAULT_TOMHUNG_STATE, frame: 1243, motion: 'brand-signature', brandSignatureVariant: 'fly-wave', facing: 'three-quarter-right' },
  { ...DEFAULT_TOMHUNG_STATE, frame: 1289, motion: 'point-up', emotion: 'proud', facing: 'three-quarter-right',
    gestureTargetPoint: point(110, -22) },
];

const telescope = MotionObjectSpecSchema.parse({ id: 'journey-telescope', kind: 'prop-telescope' });

function Host({ frame, camera }: { frame: number; camera: JourneyCamera }) {
  if (frame > 902 && frame < 1196) return null;
  const beat = beatAt(frame);
  const sunPhoton = worldToScreen(camera, mixPoint(beamStart, OBSERVER, photonTravel(frame)));
  const heroTarget = beat === 1 ? sunPhoton : worldToScreen(camera, beat === 2 ? PROXIMA : beat === 3 ? GALACTIC_CENTER : OBSERVER);
  const escort = opacityBetween(frame, 209, 242, 321, 347);
  const x = lerp(hostX(frame), sunPhoton.x - 46, escort);
  const y = lerp(hostY(frame), sunPhoton.y + 170, escort) - 21 * wobble((frame - ARRIVAL) / FPS, 18, 6);
  const scale = hostScale(frame);
  const target = frame >= 1243 ? point(110, -48) : point((heroTarget.x - x) / scale, (heroTarget.y - y) / scale);
  const pose = evaluateTomHungPose({ frame, fps: FPS, seed: 581, states: hostStates, fallbackTarget: target });
  const prop = pose.attachment;
  return <g transform={`translate(${x} ${y}) scale(${scale})`}
    opacity={1 - ease(frame, 875, 900) + ease(frame, 1195, 1231)}>
    <ellipse cy="-14" rx="147" ry="142" fill="url(#cyan-halo)" opacity=".49" />
    <TomHungCosmic id="journey-host" pose={pose} seed={581} seconds={frame / FPS}
      attachment={prop && <g transform={`translate(${pose.handPoints.right.x} ${pose.handPoints.right.y}) rotate(${pose.lean * .48}) scale(.79)`}>
        <TomHungInstrument kind="prop-telescope" spec={telescope} />
      </g>} />
  </g>;
}

const milestones = ['8 phút 20 giây', '4+ năm', '100.000 ly', '93 tỷ ly'];
const milestoneFrames = [219, 490, 766, 1190];

function ScaleProgress({ frame }: { frame: number }) {
  const active = milestoneFrames.filter((first) => frame >= first).length - 1;
  return <g opacity={ease(frame, 169, 197)}>
    {milestones.map((label, i) => {
      const x = 96 + i * 202;
      return <g key={label}>
        <path d={`M${x} 174h178`} stroke={i <= active ? GOLD : '#476576'} strokeWidth={i === active ? 3.5 : 2} opacity={i < active ? .7 : 1} />
        <g opacity={i <= active ? i === active ? 1 : .67 : 0}>
          <Reveal id={`milestone-${i}`} frame={frame} start={milestoneFrames[i]} x={x} y={218} size={28}
            color={i === active ? CREAM : PALE} weight={650}>{label}</Reveal>
        </g>
      </g>;
    })}
  </g>;
}

function Titles({ frame, camera }: { frame: number; camera: JourneyCamera }) {
  const clock = Math.floor(500 * photonTravel(frame));
  const time = `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`;
  return <g>
    <g opacity={1 - ease(frame, 148, 169)}>
      <Reveal id="hook-age" frame={frame} start={4} y={469} size={144} color={GOLD} weight={800}>13,8</Reveal>
      <Reveal id="hook-age-unit" frame={frame} start={10} y={540} size={43}>TỶ NĂM TUỔI</Reveal>
      <path d="M99 628H219" stroke={CYAN} strokeWidth="3" opacity={ease(frame, 70, 88)} />
      <Reveal id="hook-width" frame={frame} start={72} y={778} size={144} weight={800}>93</Reveal>
      <Reveal id="hook-width-unit" frame={frame} start={79} y={849} size={43}>TỶ NĂM ÁNH SÁNG?</Reveal>
    </g>
    <g opacity={opacityBetween(frame, 170, 201, 399, 425)}>
      <Reveal id="solar-clock" frame={frame} start={175} y={487} size={150} color={GOLD} weight={800}>{time}</Reveal>
      <Reveal id="solar-title" frame={frame} start={186} y={557} size={40}>MẶT TRỜI ĐẾN TRÁI ĐẤT</Reveal>
      <g opacity={opacityBetween(frame, 193, 222, 376, 413)}>
        <Reveal id="sun-name" frame={frame} start={199} x={Math.max(154, worldToScreen(camera, SUN).x)} y={1205} size={31} align="middle" color={PALE}>Mặt Trời</Reveal>
        <Reveal id="earth-name" frame={frame} start={201} x={camera.observer.x} y={camera.observer.y - 100} size={31} align="middle" color={PALE}>Trái Đất</Reveal>
      </g>
    </g>
    <g opacity={opacityBetween(frame, 471, 500, 646, 673)}>
      <Reveal id="proxima-metric" frame={frame} start={478} y={470} size={119} color="#FFD0A9" weight={800}>&gt; 4</Reveal>
      <Reveal id="proxima-name" frame={frame} start={484} y={542} size={42}>NĂM ÁNH SÁNG</Reveal>
      <Reveal id="proxima-label" frame={frame} start={498} y={600} size={34} color={PALE}>Proxima Centauri</Reveal>
    </g>
    <g opacity={opacityBetween(frame, 741, 768, 856, 883)}>
      <Reveal id="galaxy-metric" frame={frame} start={745} y={469} size={115} color={CYAN} weight={800}>100.000</Reveal>
      <Reveal id="galaxy-name" frame={frame} start={752} y={540} size={42}>NĂM ÁNH SÁNG</Reveal>
      <Reveal id="galaxy-label" frame={frame} start={758} y={598} size={34} color={PALE}>Bề ngang Ngân Hà</Reveal>
    </g>
    <g opacity={opacityBetween(frame, 885, 908, 1130, 1170)}>
      <Reveal id="expansion-title" frame={frame} start={889} y={438} size={53}>Không gian giãn nở</Reveal>
      <Reveal id="flight-time" frame={frame} start={909} y={522} size={37} color={GOLD}>Thời gian ánh sáng truyền</Reveal>
      <g opacity={ease(frame, 923, 941)} strokeWidth="3" strokeLinecap="round">
        <path d="M96 551h437" stroke="#775F3F" />
        <path d={`M96 551h${437 * segmentProgress(frame, 892, 1101)}`} stroke={GOLD} />
      </g>
    </g>
    <g opacity={ease(frame, 1190, 1216)}>
      <Reveal id="horizon-metric" frame={frame} start={1191} y={350} size={119} color={GOLD} weight={800}>93 TỶ</Reveal>
      <Reveal id="horizon-unit" frame={frame} start={1202} y={420} size={43}>NĂM ÁNH SÁNG</Reveal>
      <Reveal id="horizon-label" frame={frame} start={1213} y={473} size={34} color={PALE}>Bề ngang vùng quan sát được</Reveal>
    </g>
  </g>;
}

function Subtitles({ frame }: { frame: number }) {
  const phrase = captionAt(frame);
  if (!phrase) return null;
  return <g fontSize="48" fontWeight="750" textAnchor="middle" stroke={INK} strokeWidth="9" strokeLinejoin="round" paintOrder="stroke">
    {phrase.map((line, i) => {
      const length = line.map(([, , text]) => text).join('').trim().length;
      return <text key={line[0][0]} x="496" y={phrase.length === 1 ? 1558 : 1521 + i * 65}
        xmlSpace="preserve" fontSize={length > 33 ? 43 : 48}>
        {line.map(([start, end, text], j) => <tspan key={start} fill={frame >= start && frame < end ? GOLD : CREAM}>
          {j === 0 ? text.trimStart() : text}
        </tspan>)}
      </text>;
    })}
  </g>;
}

export function UniverseFrame({ frame }: { frame: number }) {
  const camera = cameraAt(frame);
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} fontFamily={FONT}
    role="img" aria-label="Vũ trụ lớn đến mức nào?">
    <Definitions />
    <Starfield frame={frame} camera={camera} />
    <SolarSystem frame={frame} camera={camera} />
    <NearbyStars frame={frame} camera={camera} />
    <MilkyWay frame={frame} camera={camera} />
    <Expansion frame={frame} />
    <Horizon frame={frame} camera={camera} />
    <Observer frame={frame} camera={camera} />
    <rect width={WIDTH} height={HEIGHT} fill="url(#edge-shade)" />
    <Host frame={frame} camera={camera} />
    <Titles frame={frame} camera={camera} />
    <ScaleProgress frame={frame} />
    <Subtitles frame={frame} />
    <path d="M96 1715H896" stroke="#294554" strokeWidth="3" />
    <path d={`M96 1715h${800 * frame / (DURATION - 1)}`} stroke={GOLD} strokeWidth="4" strokeLinecap="round" />
  </svg>;
}

export function Phase12UniverseJourney() {
  return <UniverseFrame frame={useCurrentFrame()} />;
}
