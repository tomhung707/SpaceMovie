// Ring conic, Earth limb, seasonal mask and terrain from Animation Studio Phase 14A.
import { W, H, CY, STAGE, R, Y, add, mul, dot, cross, len, unit, mix, mixV,
  ramp, sphere, inner, outer, sample, toCamera, project, projectPolygon, clip, ray } from './ring-camera.mjs';

export const C = {
  night:'#080F20', dark:'#070B16', n2:'#142640', n3:'#23526C', mist:'#91BAED',
  sea:'#2872B3', seaD:'#123553', mint:'#65C5A3', mintD:'#257366', coral:'#ff826e', coralD:'#cb554f',
  sun:'#ffd36a', sunD:'#e6974a', cream:'#fff0d3', creamD:'#ddbf9c', sky:'#162E54', skyD:'#142649',
};
const tau = Math.PI*2;
const fixed = v => Number(v.toFixed(2));
const pt = p => `${fixed(p[0])},${fixed(p[1])}`;
export const circle = (x,y,r,c) => `<circle cx="${fixed(x)}" cy="${fixed(y)}" r="${fixed(r)}" fill="${c}"/>`;
export const rect = (x,y,w,h,c,r=0) => `<rect x="${fixed(x)}" y="${fixed(y)}" width="${fixed(w)}" height="${fixed(h)}" rx="${r}" fill="${c}"/>`;
export const path = (d,fill) => d ? `<path d="${d}" fill="${fill}"/>` : '';
export const line = (d,col,w=1.7,extra='') => d ? `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>` : '';
export const polygon = (p,c) => p.length > 2 ? `M${projectPolygon(p,c).map(pt).join('L')}Z`.replace(/^MZ$/,'') : '';
export const poly2 = p => p.length > 2 ? `M${p.map(pt).join('L')}Z` : '';
const between = (x,a,b) => x >= a && x <= b;
const air = c => 1-ramp(Math.log10(Math.max(1,c.altitudeM)),4.25,5.35);

function seeded(seed) {
  return () => { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed/4294967296; };
}

const random = seeded(8829);
const stars = Array.from({ length:420 }, (_,i) => ({
  p:sphere(Math.asin(2*random()-1)*180/Math.PI,random()*360,180), r:.6+random()*1.6,
  color:[C.mist,C.mist,C.cream,C.sun][i%4], sparkle:i%31===0, phase:random()*tau,
}));
// A distant sphere gives near-zero translational parallax and still follows camera yaw.
export function sky(c,t) {
  const mist=air(c), edge=mix(STAGE+6,-65,mist);
  let s = rect(0,0,W,H,C.night);
  if (mist>0) s += path(`M0,${edge} C170,${edge-32} 347,${edge-38} 540,${edge+9} V794 H0Z`,C.skyD)+
    path(`M0,${edge+444} C170,${edge+409} 347,${edge+414} 540,${edge+453} V794 H0Z`,C.sky);
  for (const star of stars) {
    const p = project(star.p,c);
    if (!p || !between(p[0],-5,W+5) || !between(p[1],-5,STAGE+5)) continue;
    const [x,y] = p;
    if (star.sparkle) {
      const a = 5+0.66*Math.sin(t*1.9+star.phase);
      s += path(`M${x},${y-a} q1.1,${a-1.1} ${a},${a} q${1.1-a},1.1 ${-a},${a} q-1.1,${1.1-a} ${-a},${-a} q${a-1.1},-1.1 ${a},${-a}Z`,star.color);
    } else s += circle(x,y,star.r,y>edge ? C.mist : star.color);
  }
  return s;
}

export const bands = [
  [inner,1.61,C.creamD,'inner-lane'], [1.64,1.74,'#C695A4','rose-lane'],
  [1.78,2.13,C.cream,'bright-lane'], [2.13,2.25,C.creamD,'bright-lane-edge'],
  [2.32,2.49,'#8BCACE','mint-lane'], [2.50,outer,C.cream,'outer-filament'],
];
const quadrants = bands.map(([a,b]) => Array.from({length:4},(_,part) => {
  const points = r => Array.from({length:65},(_,i) => sphere(0,90*part+90*i/64,r));
  return [...points(b),...points(a).reverse()];
}));

export function annulus(c,front) {
  if (!front && c.altitudeM < 30000) return '';
  const n = unit(c.pos), tangent = 1/len(c.pos);
  let s = quadrants.map((parts,i) => path(parts.map(p => {
    const poly = front ? clip(p,q => dot(q,n)-tangent) : p;
    return polygon(poly,c);
  }).join(''),bands[i][2])).join('');
  // A minimum-width centerline represents the unresolved edge while looking in the plane.
  if (Math.abs(c.observerLatitudeDeg) < 1.5) {
    const edge = Array.from({length:361},(_,i) => sphere(0,i,2.08));
    s += line(worldLine(edge,c,front ? q => dot(q,n)-tangent : undefined),C.cream, c.altitudeM < 30000 ? 2.2 : 1.6);
  }
  return s;
}

export function worldLine(points,c,limit) {
  let d = '', continuing = false;
  for (let i=1;i<points.length;i++) {
    let a = points[i-1], b = points[i], ends = [a,b];
    if (limit) {
      const sa = limit(a), sb = limit(b);
      if (sa < 0 && sb < 0) { continuing=false; continue; }
      if (sa < 0) { a = mixV(a,b,sa/(sa-sb)); continuing=false; }
      if (sb < 0) b = mixV(a,b,sa/(sa-sb));
      ends = [a,b];
    }
    const q0 = toCamera(ends[0],c), q1 = toCamera(ends[1],c);
    if (q0[2] <= c.near && q1[2] <= c.near) { continuing=false; continue; }
    if (q0[2] <= c.near) { ends[0] = mixV(a,b,(c.near*1.001-q0[2])/(q1[2]-q0[2])); continuing=false; }
    if (q1[2] <= c.near) ends[1] = mixV(b,a,(c.near*1.001-q1[2])/(q0[2]-q1[2]));
    const p0 = project(ends[0],c), p1 = project(ends[1],c);
    if (!p0 || !p1) { continuing=false; continue; }
    d += `${continuing ? '' : 'M'+pt(p0)}L${pt(p1)}`;
    continuing = q1[2] > c.near;
  }
  return d;
}

function limb(c,r=1) {
  const k = len(c.pos), axis = unit(c.pos);
  if (k <= r) return '';
  const meridian = unit(cross(axis,Y)), flank = cross(axis,meridian);
  const mid = mul(axis,r*r/k), span = r*Math.sqrt(1-(r/k)**2);
  return polygon(Array.from({length:240},(_,i) => {
    const a = i*tau/240;
    return add(mid,add(mul(meridian,Math.cos(a)*span),mul(flank,Math.sin(a)*span)));
  }),c);
}

// Illustrative hand-shaped coast silhouettes, carried by the sphere throughout the trip.
const shores = [
  [[-165,62],[-152,71],[-127,72],[-116,68],[-97,73],[-82,68],[-63,57],[-60,50],[-74,45],[-81,35],[-80,26],[-90,30],[-98,22],[-90,17],[-82,10],[-87,9],[-101,18],[-108,24],[-116,30],[-126,45],[-132,54],[-148,60]],
  [[-81,10],[-73,13],[-62,9],[-49,3],[-35,-7],[-43,-22],[-51,-28],[-55,-39],[-67,-55],[-74,-50],[-73,-32],[-79,-16],[-81,-4]],
  [[-70,78],[-55,82],[-25,80],[-19,72],[-30,61],[-44,59],[-56,67]],
  [[-25,64],[-17,67],[-13,64],[-20,62]], [[-86,22],[-81,24],[-74,21],[-78,19]], [[-75,20],[-69,20],[-68,18],[-73,18]],
  [[-11,36],[-3,43],[9,45],[11,56],[29,67],[54,73],[68,65],[51,48],[42,43],[35,35],[28,31],[25,40],[12,37],[4,43]],
  [[-17,32],[-6,36],[12,34],[30,31],[32,22],[43,11],[51,11],[39,-9],[43,-19],[36,-24],[27,-34],[17,-32],[11,-18],[9,-3],[3,6],[-10,5],[-17,15]],
];
function spline(values) {
  return values.flatMap((b,i) => {
    const a=values.at(i-1), d=values[(i+2)%values.length], c=values[(i+1)%values.length];
    return Array.from({length:6},(_,j) => {
      const u=j/6;
      const [l,p] = b.map((v,k) => .5*((2*v)+(-a[k]+c[k])*u+(2*a[k]-5*v+4*c[k]-d[k])*u*u+(-a[k]+3*v-3*c[k]+d[k])*u*u*u));
      return sphere(p,l,1.00001);
    });
  });
}
const continents = shores.map(spline);

function horizonSphere(c,x,y) {
  const d=ray(x,y,c), b=dot(c.pos,d), delta=b*b-dot(c.pos,c.pos)+1;
  return b < 0 && delta >= 0 ? add(c.pos,mul(d,-b-Math.sqrt(delta))) : null;
}

function shadowValue(p,sun) {
  if (!p || Math.abs(sun[1])<1e-8) return -.32;
  const travel=-p[1]/sun[1], r=len(add(p,mul(sun,travel)));
  return Math.min(dot(p,sun),travel,r-inner,outer-r);
}

export function sunAt(t) {
  return sphere(mix(22,-22,ramp(t,40.35,43.35))*(1-ramp(t,44.18,44.90)),-130);
}

function surfaceMask(c,score) {
  const step=6, startX=-step, startY=120, cols=92, rows=104;
  let d='';
  const grid = Array.from({length:rows},(_,j) => Array.from({length:cols},(_,i) => {
    const x=startX+i*step,y=startY+j*step;
    return [x,y,score(horizonSphere(c,x,y))];
  }));
  for (let j=1;j<rows;j++) for (let i=1;i<cols;i++) {
    const a=grid[j-1][i-1], b=grid[j-1][i], cc=grid[j][i], e=grid[j][i-1];
    if (Math.max(a[2],b[2],cc[2],e[2]) <= 0) continue;
    if (Math.min(a[2],b[2],cc[2],e[2]) >= 0) d+=poly2([a,b,cc,e]);
    else d+=poly2(clip([a,b,cc],p=>p[2]))+poly2(clip([a,cc,e],p=>p[2]));
  }
  return d;
}

export function earth(c,t) {
  const globe=limb(c), axis=unit(c.pos), tangent=1/len(c.pos);
  if (!globe) return '';
  const mist=air(c);
  if (mist===1) return path(globe,C.n3);
  const land=continents.map(p=>polygon(clip(p,q=>dot(q,axis)-tangent),c)).join('');
  const sun = sunAt(t);
  const season = t >= 38.55 && t < 44.90;
  const shadow = season ? surfaceMask(c,p=>shadowValue(p,sun)) : '';
  const at = project([0,0,0],c);
  const sz = c.focal/Math.sqrt(len(c.pos)**2-1);
  const lit = season ? path(surfaceMask(c,p=>p ? dot(p,sun) : -.03),'white') :
    at ? circle(at[0]-sz*.24,at[1]-sz*.11,sz*1.025,'white') : '';
  return `<defs><clipPath id="globe">${path(globe,'white')}</clipPath><clipPath id="day">${lit}</clipPath><clipPath id="shadow">${path(shadow,'white')}</clipPath></defs>`+
    path(limb(c,1.043),C.n2)+path(limb(c,1.020),C.n3)+
    `<g clip-path="url(#globe)">${path(globe,C.seaD)}${path(land,C.mintD)}<g clip-path="url(#day)">${path(globe,C.sea)}${path(land,C.mint)}</g>`+
    (shadow ? `<g clip-path="url(#shadow)">${path(globe,C.seaD)}${path(land,C.mintD)}</g>`:'')+
    (mist>0 ? rect(0,mix(STAGE,-1,mist),W,H,C.n3):'')+'</g>';
}

const grainRand = seeded(21976);
const grainColors = [[C.cream,C.creamD],[C.mist,'#777eaa'],['#94d7d2','#4b9d9d'],['#e5a997','#b57682']];
const grains = Array.from({length:24},(_,i) => {
  const pos=add(sample,mul([3.8*(grainRand()-.5),11*(grainRand()-.5),15*(grainRand()-.5)],1/R));
  const size=(i===0 ? .84 : .08+grainRand()**2*.64)/R;
  const verts=Array.from({length:7},(_,j) => ({a:j*tau/7,r:.66+grainRand()*.37}));
  return { pos:i===0 ? sample : pos, size, verts, phase:grainRand()*tau, i };
});

export function particleVolume(c,t) {
  const g = grains.map(k=>({...k,q:toCamera(k.pos,c),p:project(k.pos,c)})).filter(k=>k.p).sort((a,b)=>b.q[2]-a.q[2]);
  return g.map(k => {
    const [x,y]=k.p, r=k.size*c.focal/k.q[2];
    if (r<.35 || x+r<0 || x-r>W || y+r<0 || y-r>STAGE) return '';
    const a=k.phase+(t-10)*(.22+k.i*.031);
    const points=k.verts.map(p=>[x+r*p.r*Math.cos(p.a+a),y+r*.82*p.r*Math.sin(p.a+a)]);
    const [light,dark]=grainColors[k.i%4];
    const lit=clip(points,p=>-.18*r-(p[0]-x)*.63-(p[1]-y));
    return path(poly2(points),dark)+path(poly2(lit),light);
  }).join('');
}

// Illustrated near terrain uses a fixed meridian coordinate, with separate phase speeds by depth.
export function ground(c) {
  if (c.altitudeM > 30000) return '';
  const up = unit(c.pos), pitch = Math.asin(dot(c.ahead,up));
  const dip = Math.acos(1/len(c.pos));
  const y=CY+c.focal*Math.tan(pitch+dip);
  if (!between(y,120,STAGE+22)) return '';
  const lat=c.observerLatitudeDeg, offset=lat*.18;
  const warm=lat<49;
  const far=warm ? '#40567e' : '#517097', middle=warm ? '#3d6d79' : '#456484', near=warm ? '#275762' : '#344f73';
  const ridge=(base,a,b,phase,color) => {
    const p=Array.from({length:37},(_,i)=>{
      const x=-18+i*16, k=x/124+phase;
      return [x,base-a*(.5+.5*Math.sin(k))-b*(.5+.5*Math.sin(k*2.3+.5))];
    });
    return path(poly2([...p,[558,STAGE],[0,STAGE]]),color);
  };
  let s=ridge(y+18,25,13,offset*.56,far)+ridge(y+73,30,19,offset*.87,middle);
  s+=ridge(y+166,53,20,offset*1.3,near);
  if (c.altitudeM<900) {
    const scale=1-ramp(c.altitudeM,12,900), x=81+43*Math.sin(offset*.73)-88*ramp(lat,3,15), base=Math.min(y+168,STAGE-32);
    const terraceX=350+175*Math.cos(offset*.39), terraceY=Math.min(y+255,STAGE-16);
    s+=path(`M0,${base+28} Q140,${base-15} 260,${base+12} T540,${base+5} V794 H0Z`,warm?'#224959':'#2d466b');
    s+=path(`M${terraceX-130},${terraceY} q50,-40 163,-49 l48,62 Q${terraceX},${terraceY+24} ${terraceX-277},${terraceY+14}Z`,C.night)+
      path(`M${terraceX-105},${terraceY-11}q51,-28 137,-35l8,10q-90,10 -145,30Z`,near)+
      line(`M${terraceX-33},${terraceY-32}v-29m53,20v-28m-53,8l53,-8`,C.night,3);
    s+=`<g transform="translate(${x},${base}) scale(${scale})">`+
      path('M-17,4 L-8,-30 H8 L18,4 H10 L6,-10 H-6 L-9,4Z',C.night)+
      rect(-15,-37,31,9,C.creamD,3)+path('M-11,-39 Q-3,-58 14,-47 Q8,-39 -11,-39Z',C.cream)+
      circle(11,-49,3.2,C.sun)+'</g>';
    s+=line(`M${x+31},${base+14}Q${x+107},${base+13} ${x+179},${base-11}`,warm ? '#57858c' : '#637b9a',2.2);
  }
  return s;
}
