import type { VoUtterance } from '../../../contracts/audio.schema.ts';
import type { SpeechOptions } from './voices.ts';

export type TtsSynthesisRequest = {
  shotId: string;
  text: string;
  voiceId: string;
  model: string;
  speed?: number;
  emotion?: string;
  preset?: string;
  options?: SpeechOptions;
  outPath: string;
};

export type TtsProvider = {
  readonly id: string;
  readonly model: string;
  synthesize(request: TtsSynthesisRequest): Promise<{
    audioPath: string;
    durationMs: number;
    sampleRate: number;
    paramsHash: string;
    cacheStatus: 'hit' | 'miss';
  }>;
};

export type ForcedAligner = {
  readonly id: string;
  align(input: {
    audioPath: string;
    text: string;
    language: 'vi';
  }): Promise<VoUtterance['captions']>;
};
