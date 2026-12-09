import type { ContactEvent } from '../../../contracts/timeline.schema.ts';
import type { MotionContactExtractor } from '../../../contracts/visual.types.ts';
import { spriteContacts } from '../hd2d/motion.ts';
import { gestureTiming } from './timing.ts';

export const extractMotionContacts: MotionContactExtractor = (input) => {
  const { motion, durationFrames, fps } = input;
  if (motion !== 'celebrate') return spriteContacts(input);
  const contacts: ContactEvent[] = [];
  const { action, hold } = gestureTiming(durationFrames, fps);
  if (hold > action + 1) contacts.push({ type: 'success', localFrame: hold, intensity: 0.65 });
  return contacts;
};
