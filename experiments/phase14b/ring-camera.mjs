// Science profile and route adapted from the studio-owned Phase 14A ring film.
import { FPS, FRAMES, DUR, W, H, CX, CY, STAGE, R, Y, O, rad, deg, add, sub, mul, dot, cross, len, unit, clamp, smooth, mix, mixV, logMix, ramp, sphere, toCamera, screen, project, ray, visible, clip, projectPolygon } from './world-camera.mjs';
export * from './world-camera.mjs';
export const inner = 1.48, outer = 2.53;
export const longitude = -66;
export const sample = sphere(0, -39, 2.08);
const orbit = (f, name, lat, lon, altitude, focalPx, focus = O, roll = 0) => ({ f, name, lat, lon, altitude, focalPx, focus, roll, environment: 'equatorial-annulus' });
const close = (f, name, lat, lon, range, focalPx) => ({
  f, name, lat, lon, range, focalPx, roll: -12, focus: sample, environment: 'ring-grain-volume',
});
const local = (f, name, lat, lon, altitude, focalPx, pitch, azimuth) => ({
  f, name, lat, lon, altitude, focalPx, pitch, azimuth, roll: 0, environment: 'meridian-ground',
});
const key = [
  orbit(0,'ring silhouette',0,-100,2.55,565,O,-24),
  orbit(37,'release from edge',14,-93,3.11,505,O,-21),
  orbit(96,'planet and annulus',42,-81,3.73,466,O,-13),
  orbit(191,'two stations',42,-76,3.68,466,O,-12),
  orbit(262,'equator and ring plane',36,-73,3.56,466,O,-15),
  orbit(286,'tracking near annulus',31,-66,3.01,480,mul(sample,.16),-13),
  close(308,'annulus detail approach',29,-61,1.11,480),
  close(335,'grain-sized field',26,-56,7.5/R,515),
  close(357,'particle parallax',19,-11,5.7/R,505),
  close(371,'pull through annulus',31,-53,.94,480),
  orbit(405,'above annulus',54,-67,3.78,465,O,-11),
  orbit(466,'wide face hold',52,-67,3.68,467,O,-11),
  orbit(510,'fall toward ring plane',27,-70,3.24,477,O,-10),
  orbit(552,'edge narrowing',4,-69,2.58,494,O,-9),
  orbit(569,'plane crossing',0,-68,2.52,496,O,-8),
  orbit(592,'underside',-9,-67,2.45,497,O,-6),
  orbit(615,'equatorial station acquire',-6,longitude,2.32,496,mul(sphere(0,longitude),.36),-5),
  orbit(642,'tangent descent start',-2,longitude,1.70,520,sphere(0,longitude),0),
  local(690,'turn from limb to sky',0,longitude,.007,487,16,94),
  local(714,'equatorial shoreline',0,longitude,2/R,481,19,94),
  local(796,'equatorial eye',0,longitude+0.000012,2/R,481,19,94),
  local(842,'turn south while tracking north',12,longitude,2/R,308,25,27),
  local(893,'midlatitude arch',32,longitude,2/R,225,28,0),
  local(955,'arch hold',33.5,longitude,2/R,239,27,0),
  local(1015,'low arch',57,longitude,2/R,302,13,0),
  local(1068,'occluded sky',71,longitude,2/R,477,9,0),
  local(1117,'clear high-latitude horizon',71.3,longitude,2/R,481,9,0),
  local(1130,'lift above lookout',72,longitude,.014,472,3,0),
  orbit(1152,'horizon obstruction in profile',30,-84,3.30,476,O,1),
  orbit(1192,'sun-facing globe',3,-100,3.01,502,O,-7),
  orbit(1328,'shadow pass end',8,-97,3.10,499,O,-8),
  orbit(1374,'return to observation arc',38,-85,3.60,472,O,-11),
  orbit(1451,'matched globe framing',43,-77,3.77,468,O,-13),
  orbit(1500,'final hold',43,-77,3.77,468,O,-13),
];

function axes(k) {
  const radial = sphere(k.lat, k.lon);
  const pos = k.range !== undefined ? add(sample, mul(radial, k.range)) : mul(radial, 1 + k.altitude);
  if (k.pitch === undefined) return { pos, forward: unit(sub(k.focus, pos)), up: Y, depth: len(sub(k.focus,pos)) };
  const south = sub(sphere(k.lat-90,k.lon), mul(radial, dot(sphere(k.lat-90,k.lon),radial)));
  const east = sphere(0, k.lon + 90);
  const head = add(mul(unit(south), Math.cos(rad(k.azimuth))), mul(east, Math.sin(rad(k.azimuth))));
  const forward = add(mul(head, Math.cos(rad(k.pitch))), mul(radial, Math.sin(rad(k.pitch))));
  return { pos, forward, up: radial, depth: Math.sqrt((1+k.altitude)**2-1) };
}

export const KEYS = key.map(k => ({ ...k, ...axes(k) }));

export function cameraAt(t) {
  const frame = Math.min(FRAMES-1, Math.max(0, t*FPS));
  const i = Math.max(1, KEYS.findIndex(k => k.f >= frame));
  const a = KEYS[i-1], b = KEYS[i], u = smooth((frame-a.f)/(b.f-a.f));
  const lat = mix(a.lat,b.lat,u), lon = mix(a.lon,b.lon,u), radial = sphere(lat,lon);
  const bothGround = a.pitch !== undefined && b.pitch !== undefined;
  const bothPlanet = a.range === undefined && b.range === undefined;
  let pos, ahead, vertical, depth;
  if (bothGround) {
    const pose = axes({ lat, lon, altitude: logMix(a.altitude,b.altitude,u), pitch: mix(a.pitch,b.pitch,u), azimuth: mix(a.azimuth,b.azimuth,u) });
    ({pos, forward:ahead, up:vertical, depth} = pose);
  } else {
    if (bothPlanet) pos = mul(radial, 1+logMix(a.altitude,b.altitude,u));
    else if (a.range !== undefined && b.range !== undefined) pos = add(sample,mul(radial,logMix(a.range,b.range,u)));
    else pos = mixV(a.pos,b.pos,u);
    vertical = unit(mixV(a.up,b.up,u));
    if (a.pitch === undefined && b.pitch === undefined) {
      const target = mixV(a.focus,b.focus,u);
      ahead = unit(sub(target,pos));
      depth = len(sub(target,pos));
    } else {
      // Ease the viewing direction over the limb on arrival, and over the pole on departure.
      const k = a.pitch === undefined ? b : a;
      const down = unit(sub(O,pos));
      const localView = axes({ ...k, lat, lon, altitude: len(pos)-1 }).forward;
      const turn = a.pitch === undefined ? smooth((u-.06)/.92) : 1-smooth((u-.10)/.86);
      const orbitView = a.pitch === undefined && frame < 690 ? unit(sub(sphere(0,longitude),pos)) : down;
      ahead = unit(mixV(orbitView,localView,turn));
      depth = logMix(a.depth,b.depth,u);
    }
  }
  const focal = logMix(a.focalPx,b.focalPx,u);
  const basisRight = unit(cross(ahead,vertical)), basisUp = cross(basisRight,ahead);
  const roll = rad(mix(a.roll,b.roll,u));
  const right = add(mul(basisRight,Math.cos(roll)),mul(basisUp,Math.sin(roll)));
  const up = cross(right,ahead);
  const altitudeM = (len(pos)-1)*R;
  const near = Math.min(.0005, Math.max(1e-9, depth*.007));
  const focus = add(pos,mul(ahead,depth));
  return { frame, pos, ahead, right, up, focus, focal, depth, near, altitudeM,
    observerLatitudeDeg: deg(Math.asin(pos[1]/len(pos))), hFovDeg: deg(2*Math.atan(W/(2*focal))),
    referenceWidthM: W*depth*R/focal, environment: altitudeM < 30000 ? 'meridian-ground' : len(sub(pos,sample))*R < 1000 ? 'ring-grain-volume' : 'equatorial-annulus',
    endpoints: [a.f,b.f] };
}
