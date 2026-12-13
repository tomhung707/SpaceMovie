import fs from 'node:fs';
import path from 'node:path';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { masterSampleRate } from '../audio/mix/sound-library.ts';
import { decodeWav } from '../audio/mix/wav.ts';

export function nativeStemProfileMatches(
  directory: string,
  timeline: Pick<CompiledTimeline, 'fps' | 'totalFrames' | 'rhythmicAudio'>,
  donorOnly: boolean,
): boolean {
  const names = ['dialogue.wav', 'ambience.wav', 'bgm.wav', 'background.wav', 'sfx.wav'];
  if (timeline.rhythmicAudio) names.push('underscore.wav', 'sfx-post-duck.wav');
  if (!donorOnly) names.push('narration.wav', 'dialogue-track.wav', 'foley.wav', 'score.wav', 'cinematicSfx.wav');

  const expectedFrames = timeline.totalFrames * masterSampleRate / timeline.fps;
  if (!Number.isSafeInteger(expectedFrames) || expectedFrames <= 0) return false;

  return names.every((name) => {
    try {
      const { stats } = decodeWav(fs.readFileSync(path.join(directory, name)));
      return stats.channels === 2 && stats.sampleRate === masterSampleRate && stats.frames === expectedFrames;
    } catch {
      return false;
    }
  });
}
