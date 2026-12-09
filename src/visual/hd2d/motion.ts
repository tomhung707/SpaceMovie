import type { MotionContactInput } from '../../../contracts/visual.types.ts';
import type { Direction, Vec3 } from './scene-types.ts';
import { walkTiming } from '../motions/timing.ts';

export const spriteMotions = [
  'idle', 'walk', 'run', 'turn', 'sit', 'reach', 'pick-up', 'carry',
  'open-door', 'place-object', 'look-around', 'shock',
] as const;

export const interactionActions = new Set(['sit', 'reach', 'pick-up', 'carry', 'open-door', 'place-object']);
export const resolveAction = (motion: string, action?: string) =>
  action && interactionActions.has(action) ? action : motion;

export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
export const range = (frame: number, start: number, end: number) =>
  smooth((frame - start) / Math.max(1, end - start));

export function gaitTiming(motion: string, durationFrames: number, fps: number) {
  if (motion === 'walk') return walkTiming(durationFrames, fps);
  const interval = Math.max(3, Math.round(fps * (motion === 'run' ? 0.4 : 0.8)));
  const first = Math.round(interval / 2);
  return { first, interval, last: durationFrames - 1 };
}

export function actionTiming(duration: number) {
  const end = Math.max(0, duration - 1);
  return {
    approach: Math.floor(end * 0.42),
    grip: Math.floor(end * 0.55),
    release: Math.floor(end * 0.72),
    end,
  };
}

const surfaceIds = new Set(['dirt', 'wood', 'grass', 'stone']);

export function spriteContacts({ motion, durationFrames, fps, surface, interaction }: MotionContactInput) {
  const action = resolveAction(motion, interaction?.action);
  if (action === 'walk' || action === 'run' || (action === 'carry' && !interaction)) {
    const { first, interval, last } = gaitTiming(action, durationFrames, fps);
    const type = surface && surfaceIds.has(surface) ? `footstep-${surface}` : 'footstep';
    const events = [];
    for (let localFrame = first; localFrame <= last; localFrame += interval) {
      events.push({ type, localFrame, intensity: action === 'run' ? 0.8 : 0.65 });
    }
    return events;
  }

  if (durationFrames < 3) return [];
  const { grip, release } = actionTiming(durationFrames);
  switch (action) {
    case 'open-door': return [{ type: 'wooden-door', localFrame: grip, intensity: 0.62 }];
    case 'pick-up': return [{ type: 'object-pick', localFrame: grip, intensity: 0.58 }];
    case 'place-object': return [{ type: 'object-place', localFrame: release, intensity: 0.55 }];
    case 'sit':
    case 'reach':
    case 'turn':
    case 'shock':
    case 'look-around':
    case 'carry': return [{ type: 'cloth', localFrame: grip, intensity: 0.34 }];
    default: return [];
  }
}

export const tomhungDirections = ['front','three-quarter-right','right','back','left','three-quarter-left'] as const;
const cardinalViews: readonly Direction[] = ['front','right','back','left'];

export function turnDirection(direction: Direction, action: 'turn'|'look-around', t: number, sixViews: boolean) {
  const views: readonly Direction[] = sixViews ? tomhungDirections : cardinalViews;
  const initial = views.indexOf(direction);
  const start = initial >= 0 ? initial : direction === 'three-quarter-right' ? 1 : 3;
  const advance = action === 'turn' ? Math.floor(t*(sixViews ? 3.99 : 2.99)) : t<.25 ? 0 : t<.56 ? 1 : t<.82 ? -1 : 0;
  return views[(start+advance+views.length)%views.length];
}

/** One planted sole stays fixed in world space while the other traverses its next stride. */
export function sampleGait(cycle: number, stride: number, rise: number) {
  const index = Math.floor(cycle);
  const progress = cycle-index;
  const swinging = ((index%2)+2)%2 === 0 ? 1 : 0;
  const step = (progress-.5)*stride*(swinging ? 1 : -1);
  const lift = stride === 0 ? 0 : Math.sin(progress*Math.PI)*(swinging ? 1 : -1);
  return {step,lift,raised:Math.abs(lift)*rise,swinging};
}

export function actionAnticipation(frame: number, duration: number) {
  const { approach,grip } = actionTiming(duration);
  const peak = Math.max(1,approach);
  return range(frame,Math.max(0,peak-Math.max(4,Math.round(duration*.13))),peak) *
    (1-range(frame,peak,Math.max(peak+1,grip)));
}

/** Short approaches settle at both ends so a turn through a door can join two paths cleanly. */
export function approachFeet(from: Vec3,to: Vec3,progress: number) {
  const travel = Math.hypot(to[0]-from[0],to[2]-from[2]);
  const count = travel > 1e-6 ? Math.max(2,Math.ceil(travel/.31)) : 0;
  const point = (fraction: number,side: number): Vec3 => [
    mix(from[0],to[0],fraction)+side*.125,mix(from[1],to[1],fraction),mix(from[2],to[2],fraction)+side*.048,
  ];
  const feet = [-1,1].map((side) => ({at:point(0,side),raised:false}));
  const phase = clamp01(progress)*count;
  for (let i=0;i<count && i<=phase;i++) {
    const side = i%2;
    const t = clamp01(phase-i);
    const initial = feet[side].at;
    const goal = point(i >= count-2 ? 1 : (i+1)/count,side ? 1 : -1);
    feet[side] = {
      at:[mix(initial[0],goal[0],smooth(t)),mix(initial[1],goal[1],t)+Math.sin(t*Math.PI)*Math.min(.135,travel*.4),
        mix(initial[2],goal[2],smooth(t))],
      raised:t>0 && t<1,
    };
  }
  return feet;
}
