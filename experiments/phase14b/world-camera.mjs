// Projection primitives extracted from Animation Studio Phase 14A, adapted for shared stages.
export const FPS = 30, FRAMES = 1501, DUR = FRAMES / FPS;
export const W = 540, H = 960, CX = 270, CY = 418, STAGE = 794;
export const R = 6371e3, Y = [0, 1, 0], O = [0, 0, 0];
export const rad = d => d * Math.PI / 180;
export const deg = r => r * 180 / Math.PI;
export const add = (a, b) => a.map((v, i) => v + b[i]);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const mul = (a, k) => a.map(v => v * k);
export const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
export const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
export const len = a => Math.hypot(...a);
export const unit = a => mul(a, 1 / len(a));
export const clamp = x => Math.max(0, Math.min(1, x));
export const smooth = x => { const p = clamp(x); return p*p*(3 - 2*p); };
export const mix = (a, b, u) => a + (b - a) * u;
export const mixV = (a, b, u) => a.map((v, i) => mix(v, b[i], u));
export const logMix = (a, b, u) => Math.exp(mix(Math.log(a), Math.log(b), u));
export const ramp = (t, a, b) => smooth((t-a)/(b-a));
export const sphere = (lat, lon, r = 1) => [r*Math.cos(rad(lat))*Math.sin(rad(lon)), r*Math.sin(rad(lat)), r*Math.cos(rad(lat))*Math.cos(rad(lon))];
export const toCamera = (p,c) => { const d = sub(p,c.pos); return [dot(d,c.right),dot(d,c.up),dot(d,c.ahead)]; };
export const screen = ([x,y,z],c) => [(c.cx??CX)+c.focal*x/z,(c.cy??CY)-c.focal*y/z];
export const project = (p,c) => { const q = toCamera(p,c); return q[2] > c.near ? screen(q,c) : null; };
export const ray = (x,y,c) => unit(add(c.ahead,add(mul(c.right,(x-CX)/c.focal),mul(c.up,(CY-y)/c.focal))));
export const visible = (point, c) => dot(point,unit(c.pos)) >= 1/len(c.pos);

export function clip(poly, inside) {
  if (!poly.length) return poly;
  const res = [];
  let prev = poly.at(-1), d0 = inside(prev);
  for (const p of poly) {
    const d = inside(p);
    if ((d >= 0) !== (d0 >= 0)) res.push(mixV(prev,p,d0/(d0-d)));
    if (d >= 0) res.push(p);
    prev = p;
    d0 = d;
  }
  return res;
}

export function projectPolygon(poly,c) {
  const q = clip(poly.map(p => toCamera(p,c)),p => p[2]-c.near);
  return q.map(p => screen(p,c).map(x => Math.max(-1e6,Math.min(1e6,x))));
}

export function pose(position, target, focal = 475, roll = 0, upHint = Y) {
  const distance = len(sub(target,position));
  if (!(distance > 1e-9 && focal > 0)) throw new RangeError('Invalid camera pose');
  const ahead = mul(sub(target,position),1/distance);
  let lateral = cross(ahead,upHint);
  if (len(lateral) < 1e-7) lateral = cross(ahead,[0,0,1]);
  const base = unit(lateral), vertical = cross(base,ahead), a = rad(roll);
  const right = add(mul(base,Math.cos(a)),mul(vertical,Math.sin(a)));
  return { pos:position, target, ahead, right, up:cross(right,ahead), focal, near:Math.max(1e-9,distance*.004),
    focusWidth:W*distance/focal, fov:deg(2*Math.atan(W/2/focal)) };
}

export function interpolateTrack(keys, time) {
  const i = keys.findIndex((key) => key.t > time);
  const a = keys[i < 0 ? keys.length - 1 : Math.max(0,i-1)];
  const b = keys[i < 0 ? keys.length - 1 : i];
  const u = a===b ? 0 : smooth((time-a.t)/(b.t-a.t));
  const focus = mixV(a.target,b.target,u);
  const offsetA = sub(a.position,a.target), offsetB = sub(b.position,b.target);
  const direction = mixV(unit(offsetA),unit(offsetB),u);
  const position = add(focus,mul(len(direction)>1e-7 ? unit(direction) : unit(offsetA),logMix(len(offsetA),len(offsetB),u)));
  return pose(position,focus,logMix(a.focal??475,b.focal??475,u),mix(a.roll??0,b.roll??0,u));
}

export function orbitPose({ target=O, latitude=20, longitude=0, distance=4, focal=475, roll=0 }) {
  return pose(add(target,sphere(latitude,longitude,distance)), target, focal, roll);
}

export function surfacePose({ latitude, longitude, radius=1, height, pitch=12, azimuth=0, focal=475 }) {
  const radial=sphere(latitude,longitude), east=[Math.cos(rad(longitude)),0,-Math.sin(rad(longitude))];
  const north=unit(cross(radial,east)), az=rad(azimuth), p=rad(pitch);
  const position=mul(radial,radius+height);
  const look=add(mul(add(mul(north,Math.cos(az)),mul(east,Math.sin(az))),Math.cos(p)),mul(radial,Math.sin(p)));
  return pose(position,add(position,look),focal,0,radial);
}

export function bindWorld(local, parent) {
  if (!(parent.scale>0)) throw new RangeError('Nested world scale must be positive');
  return add(parent.origin,mul(local,parent.scale));
}

export function depthSorted(objects,camera) {
  return objects.map(o=>({ object:o, depth:toCamera(o.position,camera)[2] }))
    .filter(o=>o.depth>camera.near).sort((a,b)=>b.depth-a.depth || a.object.id.localeCompare(b.object.id));
}

export function lod(projectedRadius) {
  return projectedRadius<3 ? 'point' : projectedRadius<28 ? 'silhouette' : 'detail';
}
