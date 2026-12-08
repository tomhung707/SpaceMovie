import type { ContactEvent } from '../../../contracts/timeline.schema.ts';
import type { MotionContactInput } from '../../../contracts/visual.types.ts';

/**
 * Pure contact event extractor for visual motions.
 * Used by Timeline Compiler to emit Audio SFX cues without circular imports.
 */
export function extractMotionContacts(input: MotionContactInput): ContactEvent[] {
  const { motion, durationFrames, fps } = input;
  const contacts: ContactEvent[] = [];

  if (motion === 'walk') {
    const firstStep = Math.round(fps * 0.5);
    const stepInterval = Math.max(1, Math.round(fps * 1.0));
    for (let f = firstStep; f < durationFrames; f += stepInterval) {
      contacts.push({
        type: 'footstep',
        localFrame: f,
        intensity: 0.65,
      });
    }
    return contacts;
  }

  if (motion === 'celebrate') {
    const triggerFrame = Math.round(fps * 1.5);
    if (triggerFrame < durationFrames) {
      contacts.push({
        type: 'success',
        localFrame: triggerFrame,
        intensity: 0.65,
      });
    }
    return contacts;
  }

  return contacts;
}
