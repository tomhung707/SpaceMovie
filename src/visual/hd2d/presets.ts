import type { CameraMotif, CameraPreset, LightingPreset, VfxPreset } from '../../../contracts/brief.schema.ts';
import { noise } from './blocks.ts';
import { mix, smooth } from './motion.ts';
import type { Camera, Lighting, Particle, Vec3 } from './scene-types.ts';

export const lightingPresets: Record<LightingPreset, Lighting> = {
  daylight:    { sky:'#829DA6',mist:'#A7B5AF',ambient:'#D9E5F2',fill:1.75,key:'#FFF0C9',strength:2.6,sun:[-5,8,3] },
  sunset:      { sky:'#664E68',mist:'#C48683',ambient:'#AF9BC6',fill:1.05,key:'#FFC18B',strength:3.2,sun:[-7,4,0] },
  night:       { sky:'#182437',mist:'#263852',ambient:'#91A9DC',fill:.81,key:'#AAC5FF',strength:2.15,sun:[-5,8,3] },
  lantern:     { sky:'#1C2840',mist:'#263852',ambient:'#9AACC9',fill:.78,key:'#BBCBF3',strength:1.55,sun:[-5,7,3] },
  candlelight: { sky:'#302332',mist:'#634957',ambient:'#D3A3BA',fill:.82,key:'#F0C2AD',strength:1.35,sun:[-4,5,3] },
  moonlight:   { sky:'#263A54',mist:'#263852',ambient:'#93ABD7',fill:.84,key:'#B2D6F1',strength:2.08,sun:[-4,8,3] },
  storm:       { sky:'#30374D',mist:'#626C87',ambient:'#A3ADC7',fill:1.2,key:'#BBC8E9',strength:1.7,sun:[-2,8,2] },
};

type Framing = [distance: number, x: number, height: number, follow: number, pitch: number];
const framings: Record<CameraPreset, readonly [Framing, Framing?]> = {
  wide:       [[12.9, 1.35, 1.94, .22, 21]],
  medium:     [[8.2, 1.25, 1.25, .72, 13]],
  'close-up': [[4.9, .5, 1.28, 1, 10]],
  insert:     [[2.49, .24, .89, 1, 28]],
  tracking:   [[8.5, 1.1, 1.42, .85, 16], [8.5, .48, 1.43, .85, 15]],
  push:       [[12.7, 2.1, 1.57, .5, 19], [6.75, .82, 1.38, .88, 12]],
  pull:       [[6.8, .9, 1.39, .83, 12], [12.3, 2.0, 1.75, .35, 20]],
  'pan-left': [[11.9, 3.8, 1.51, .3, 18], [11.9, -3.2, 1.51, .3, 18]],
  'pan-right':[[11.9, -3.2, 1.51, .3, 18], [11.9, 3.8, 1.51, .3, 18]],
  reveal:     [[11.7, -3.9, 1.52, .39, 20], [10.4, 2.6, 1.67, .55, 17]],
  ots:        [[5.55, -2.08, 1.39, .82, 11]],
  static:     [[11.5, 1.8, 1.55, 0, 19]],
};

type CameraStaging = {
  motif: CameraMotif;
  subject: Vec3;
  partner?: Vec3;
  facingX: number;
  detail?: Vec3;
};

function motifCamera(staging: CameraStaging, preset: CameraPreset, t: number, aspect: number, fov: number, pitch: number): Camera {
  const { motif, subject, partner, facingX, detail } = staging;
  const side = Math.sign(partner ? partner[0]-subject[0] : 0) || Math.sign(facingX) || -1;
  let target: Vec3 = [subject[0],subject[1]+1.16,subject[2]];
  let distance = 5;
  let lateral = side*.9;
  let angle = 8;

  switch (motif) {
    case 'reverse-shot':
      distance = preset === 'close-up' ? 4.1 : 5.8;
      lateral = side*2.35;
      if (partner) target[0] = mix(subject[0],partner[0],.14);
      break;
    case 'reaction':
      distance = mix(3.55,3.28,t);
      target[1] += .27;
      break;
    case 'ots':
      distance = 2.9;
      lateral = side*2.7;
      angle = 7;
      target[1] += .14;
      break;
    case 'clue-insert':
      if (detail) target = [...detail];
      distance = 2.15;
      lateral = .29;
      angle = 24;
      break;
    case 'reveal-closeup':
      distance = mix(3.3,2.83,t);
      target[1] += .29;
      lateral = side*.84;
      angle = 6;
      break;
    case 'match-cut':
    case 'flashback':
      distance = preset === 'medium' || motif === 'flashback' && partner ? 7.9 : 10.75;
      lateral = .85;
      angle = 16;
      target[0] += (Math.sign(facingX) || 1)*.52;
      target[1] += .08;
      break;
  }

  distance /= Math.min(1,aspect*1.34);
  const rise = Math.hypot(distance,lateral)*Math.tan((angle+pitch-24)*Math.PI/180);
  return {
    target, eye:[target[0]+lateral,target[1]+rise,target[2]+distance], fov, aspect,
    orthographic:false, size:distance*Math.tan(fov*Math.PI/360),
  };
}

export function cameraAt(
  preset: CameraPreset, progress: number, actor: Vec3, focus: Vec3 | undefined,
  aspect: number, fov: number, pitch: number, staging?: CameraStaging,
): Camera {
  const [start, end = start] = framings[preset];
  const t = smooth(progress);
  if (staging && staging.motif !== 'establish') return motifCamera(staging,preset,t,aspect,fov,pitch);
  const [distance, x, height, follow, pitchDeg] = start.map((value, i) => mix(value, end[i], t));
  const subject = focus && (preset === 'insert' || preset === 'ots') ? focus
    : focus && preset === 'close-up' ? [mix(actor[0],focus[0],.43),actor[1],mix(actor[2],focus[2],.26)] as Vec3 : actor;
  const center = preset === 'pan-left' || preset === 'pan-right' ? (t - .5)*Math.sign(end[1]-start[1])*3 : 0;
  const target: Vec3 = [
    mix(center, subject[0] + (preset === 'ots' ? .32 : 0), follow),
    preset === 'insert' && focus ? Math.max(.20, focus[1]) : height + subject[1],
    mix(-.65, subject[2], follow),
  ];
  const distanceForAspect = distance / Math.min(1, aspect * 1.34);
  const rise = Math.hypot(distanceForAspect,x) * Math.tan((pitchDeg+pitch-24) * Math.PI/180);
  return {
    target, eye: [target[0]+x, target[1]+rise, target[2]+distanceForAspect],
    fov, aspect, orthographic: preset === 'static',
    size: distanceForAspect * Math.tan(fov * Math.PI/360),
  };
}

const particleStyles: Record<VfxPreset, { count: number; size: number; color: string; opacity: number }> = {
  rain:      { count: 2, size:.11, color:'#B3CADF', opacity:.58 },
  fog:       { count: .6, size:.68, color:'#263852', opacity:.10 },
  smoke:     { count: .7, size:.63, color:'#B8A4AC', opacity:.3 },
  fire:      { count: .8, size:.075, color:'#FFA656', opacity:.92 },
  dust:      { count: 1.2, size:.039, color:'#C9B797', opacity:.63 },
  fireflies: { count: .65, size:.063, color:'#F6E498', opacity:.88 },
  wind:     { count: .8, size:.065, color:'#BCA878', opacity:.57 },
};

const wrap = (value: number, length: number) => ((value % length) + length) % length;

export function particlesAt(
  vfx: VfxPreset[], frame: number, fps: number, seed: number, density: number, source: Vec3,
): Particle[] {
  const time = frame / fps;
  return [...new Set(vfx)].flatMap((kind) => {
    const { count, size, color, opacity } = particleStyles[kind];
    const channel = Object.keys(particleStyles).indexOf(kind) * 7;
    return Array.from({length: Math.round(density*count)}, (_,i) => {
      const a = noise(seed,i,channel), b = noise(seed,i,channel+1), c = noise(seed,i,channel+2);
      const phase = time * (.66+a*.5) + c*7;
      const at: Vec3 = [wrap(a*16 + time*(kind === 'wind' ? 2.7 : .3),16)-8, .25+b*3.7, c*10-7];
      let alpha = opacity;
      if (kind === 'rain') {
        at[1] = wrap(b*6-time*(4+a*3),6);
        at[0] -= at[1]*.15;
      } else if (kind === 'fire' || kind === 'smoke') {
        const age = wrap(phase,1);
        at[0] = source[0]+(a-.5)*.8+age*age*(kind === 'smoke' ? 1.7 : .45);
        at[1] = source[1]+age*(kind === 'smoke' ? 2.7 : 1.8);
        at[2] = source[2]+(b-.5)*.65;
        if (kind === 'smoke') alpha *= .58;
        alpha *= Math.sin(age*Math.PI);
      } else if (kind === 'fog') {
        at[1] = .04+b*.29;
        alpha = .06+b*.04;
      } else {
        at[1] += Math.sin(phase*2)*.35;
        alpha *= .58+.42*Math.sin(phase*3)**2;
      }
      return { at, kind, color, size:size*(.64+a*.72), opacity:alpha };
    });
  });
}
