import type { MotionContactInput } from '../../../contracts/visual.types.ts';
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
