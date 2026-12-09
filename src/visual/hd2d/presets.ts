import type { CameraPreset, LightingPreset, VfxPreset } from '../../../contracts/brief.schema.ts';
import { noise } from './blocks.ts';
import { mix, smooth } from './motion.ts';
import type { Camera, Lighting, Particle, Vec3 } from './scene-types.ts';

export const lightingPresets: Record<LightingPreset, Lighting> = {
  daylight:    { sky:'#829DA6',mist:'#A7B5AF',ambient:'#D9E5F2',fill:1.75,key:'#FFF0C9',strength:2.6,sun:[-5,8,3] },
  sunset:      { sky:'#664E68',mist:'#C48683',ambient:'#AF9BC6',fill:1.05,key:'#FFC18B',strength:3.2,sun:[-7,4,0] },
  night:       { sky:'#101927',mist:'#384B67',ambient:'#879FD9',fill:.62,key:'#90ACF6',strength:1.55,sun:[5,7,-4],practical:'#FFC47A' },
  lantern:     { sky:'#1C2840',mist:'#536078',ambient:'#9DAFCF',fill:.84,key:'#A2B6F6',strength:1.35,sun:[5,7,-4],practical:'#FFC078' },
  candlelight: { sky:'#302332',mist:'#71505A',ambient:'#CBAABB',fill:.85,key:'#CAA7CC',strength:1.28,sun:[-4,5,1],practical:'#FFC284' },
  moonlight:   { sky:'#1B2941',mist:'#536E88',ambient:'#A6BAE3',fill:1.02,key:'#B4D6FF',strength:2.05,sun:[4,8,-3] },
  storm:       { sky:'#30374D',mist:'#626C87',ambient:'#A3ADC7',fill:1.2,key:'#BBC8E9',strength:1.7,sun:[-2,8,2] },
};

type Framing = [distance: number, x: number, height: number, follow: number];
const framings: Record<CameraPreset, readonly [Framing, Framing?]> = {
  wide:       [[15.6, 3.3, 1.54, .08]],
  medium:     [[9.8, 1.25, 1.36, .65]],
  'close-up': [[5.3, 1.4, 1.44, 1]],
  insert:     [[3.4, .92, .89, 1]],
  tracking:   [[9.4, 2.6, 1.53, .94], [9.4, 1.8, 1.53, .94]],
  push:       [[14, 2.4, 1.57, .5], [8, 1.35, 1.38, .7]],
  pull:       [[7.5, 1.3, 1.39, .75], [14.3, 3.4, 1.62, .26]],
  'pan-left': [[13.2, 4.3, 1.51, .3], [13.2, -3.6, 1.51, .3]],
  'pan-right':[[13.2, -3.6, 1.51, .3], [13.2, 4.3, 1.51, .3]],
  reveal:     [[12.1, -6, 1.32, .32], [11.3, 3.7, 1.64, .55]],
  ots:        [[6.9, -2.7, 1.47, .72]],
  static:     [[11.8, 2.1, 1.45, 0]],
};

export function cameraAt(
  preset: CameraPreset, progress: number, actor: Vec3, focus: Vec3 | undefined,
  aspect: number, fov: number, pitch: number,
): Camera {
  const [start, end = start] = framings[preset];
  const t = smooth(progress);
  const [distance, x, height, follow] = start.map((value, i) => mix(value, end[i], t));
  const subject = focus && (preset === 'insert' || preset === 'ots') ? focus : actor;
  const center = preset === 'pan-left' || preset === 'pan-right' ? (t - .5)*Math.sign(end[1]-start[1])*3 : 0;
  const target: Vec3 = [
    mix(center, subject[0] + (preset === 'ots' ? .32 : 0), follow),
    preset === 'insert' && focus ? Math.max(.38, focus[1]) : height + subject[1],
    mix(-.65, subject[2], follow),
  ];
  const distanceForAspect = distance / Math.min(1, aspect * 1.34);
  const rise = distanceForAspect * Math.tan(pitch * Math.PI/180);
  return {
    target, eye: [target[0]+x, target[1]+rise, target[2]+distanceForAspect],
    fov, aspect, orthographic: preset === 'static',
    size: distanceForAspect * Math.tan(fov * Math.PI/360),
  };
}

const particleStyles: Record<VfxPreset, { count: number; size: number; color: string; opacity: number }> = {
  rain:      { count: 2, size:.11, color:'#B3CADF', opacity:.58 },
  fog:       { count: 1, size:1.65, color:'#A7C3CA', opacity:.19 },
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
        alpha *= Math.sin(age*Math.PI);
      } else if (kind === 'fog') {
        at[1] = .18+b*.85;
      } else {
        at[1] += Math.sin(phase*2)*.35;
        alpha *= .58+.42*Math.sin(phase*3)**2;
      }
      return { at, kind, color, size:size*(.64+a*.72), opacity:alpha };
    });
  });
}
