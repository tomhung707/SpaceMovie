import type { ContactEvent } from '../../../contracts/timeline.schema.ts';
import type { MotionContactExtractor } from '../../../contracts/visual.types.ts';
import { spriteContacts } from '../hd2d/motion.ts';
import { gestureTiming } from './timing.ts';

export const extractMotionContacts: MotionContactExtractor = (input) => {
  const { motion, durationFrames, fps } = input;
  // Cosmic motion is visual by default. The brief can place explicitly registered SFX on its beats.
  if (['orbit', 'scale-reveal', 'pulse-callout', 'trajectory'].includes(motion)) return [];
  if (motion !== 'celebrate') return spriteContacts(input);
  const contacts: ContactEvent[] = [];
  const { action, hold } = gestureTiming(durationFrames, fps);
  if (hold > action + 1) contacts.push({ type: 'success', localFrame: hold, intensity: 0.65 });
  return contacts;
};
