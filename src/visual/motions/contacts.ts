import type { ContactEvent } from '../../../contracts/timeline.schema.ts';
import type { MotionContactExtractor } from '../../../contracts/visual.types.ts';
import { gestureTiming, walkTiming } from './timing.ts';

export const extractMotionContacts: MotionContactExtractor = ({ motion, durationFrames, fps }) => {
  const contacts: ContactEvent[] = [];
  if (motion === 'walk') {
    const { first, interval, last } = walkTiming(durationFrames, fps);
    for (let frame = first; frame <= last; frame += interval) {
      contacts.push({ type: 'footstep', localFrame: frame, intensity: 0.65 });
    }
  }
  if (motion === 'celebrate') {
    const { action, hold } = gestureTiming(durationFrames, fps);
    if (hold > action + 1) contacts.push({ type: 'success', localFrame: hold, intensity: 0.65 });
  }
  return contacts;
};
