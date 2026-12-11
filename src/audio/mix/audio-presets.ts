import type { AudioMixPreset, DuckingConfig, MasteringPreset } from '../../../contracts/audio.schema.ts';

export interface AudioMixPresetConfig {
  id: AudioMixPreset;
  label: string;
  description: string;
  masteringPreset: MasteringPreset;
  scoreGain: number;
  ambienceGain: number;
  bedScale: number;
  ducking: DuckingConfig;
  sfxDuckMode: 'bed-linked' | 'independent';
  sfxDuckBaseGain: number;
  sfxDuckFloorGain: number;
  sfxGainScale: number;
  maxSfxGainDb: number;
  bgmEqFilter: string | null;
  sfxFilter: string | null;
  minVoHeadroomDb: number;
  minVoRmsSnrDb: number;
  minSpeechBandSnrDb: number;
  maxBgmBelowVoiceLu: number;
  minBgmBelowVoiceLu: number;
  autoSoundDirection: boolean;
  targetSfxDensityPerMin: [number, number];
}

export const AUDIO_MIX_PRESETS: Record<AudioMixPreset, AudioMixPresetConfig> = {
  'original-soft': {
    id: 'original-soft',
    label: 'A — Original / Soft Baseline',
    description: 'Preserves legacy Phase 12C–13A gain staging as audio regression baseline.',
    masteringPreset: 'shorts-14lufs',
    scoreGain: 0.038,
    ambienceGain: 0.016,
    bedScale: 0.70,
    ducking: {
      baseGain: 0.65,
      duckedGain: 0.20,
      attackFrames: 3,
      releaseFrames: 6,
    },
    sfxDuckMode: 'bed-linked',
    sfxDuckBaseGain: 0.65,
    sfxDuckFloorGain: 0.20,
    sfxGainScale: 1.0,
    maxSfxGainDb: -32,
    bgmEqFilter: null,
    sfxFilter: null,
    minVoHeadroomDb: 14,
    minVoRmsSnrDb: 14,
    minSpeechBandSnrDb: 14,
    maxBgmBelowVoiceLu: 55,
    minBgmBelowVoiceLu: 8,
    autoSoundDirection: false,
    targetSfxDensityPerMin: [2, 12],
  },
  'cinematic-balanced': {
    id: 'cinematic-balanced',
    label: 'B — Cinematic Balanced (Candidate Default)',
    description: 'Warm, clearly audible BGM with 2 kHz speech-carve EQ + gentle bus compression and crisp semantic SFX while maintaining mobile speech clarity.',
    masteringPreset: 'shorts-14lufs',
    scoreGain: 0.21,
    ambienceGain: 0.044,
    bedScale: 0.88,
    ducking: {
      baseGain: 0.92,
      duckedGain: 0.34,
      attackFrames: 4,
      releaseFrames: 10,
    },
    sfxDuckMode: 'independent',
    sfxDuckBaseGain: 1.0,
    sfxDuckFloorGain: 0.38,
    sfxGainScale: 1.0,
    maxSfxGainDb: -12,
    bgmEqFilter:
      'highpass=f=45,equalizer=f=2000:t=q:w=1.1:g=-3.5,acompressor=threshold=-34dB:ratio=8:attack=2:release=120:makeup=1',
    sfxFilter: 'highpass=f=60,acompressor=threshold=-34dB:ratio=8:attack=1:release=80:makeup=1',
    minVoHeadroomDb: 5,
    minVoRmsSnrDb: 11,
    minSpeechBandSnrDb: 13,
    maxBgmBelowVoiceLu: 24,
    minBgmBelowVoiceLu: 10,
    autoSoundDirection: true,
    targetSfxDensityPerMin: [14, 34],
  },
  'cinematic-energetic': {
    id: 'cinematic-energetic',
    label: 'C — Cinematic Energetic',
    description: 'Higher-energy cosmic groove with fuller sub/air EQ, faster duck release, and more forward hook/transition/payoff SFX accents.',
    masteringPreset: 'shorts-14lufs',
    scoreGain: 0.27,
    ambienceGain: 0.056,
    bedScale: 0.92,
    ducking: {
      baseGain: 1.0,
      duckedGain: 0.31,
      attackFrames: 3,
      releaseFrames: 7,
    },
    sfxDuckMode: 'independent',
    sfxDuckBaseGain: 1.0,
    sfxDuckFloorGain: 0.42,
    sfxGainScale: 1.25,
    maxSfxGainDb: -8,
    bgmEqFilter:
      'highpass=f=40,equalizer=f=100:t=q:w=0.9:g=1.5,equalizer=f=2000:t=q:w=1.1:g=-4.5,equalizer=f=7500:t=q:w=1.0:g=1.5,acompressor=threshold=-34dB:ratio=8:attack=2:release=100:makeup=1',
    sfxFilter: 'highpass=f=55,equalizer=f=3200:t=q:w=1.2:g=1.5,acompressor=threshold=-33dB:ratio=8:attack=1:release=70:makeup=1',
    minVoHeadroomDb: 4,
    minVoRmsSnrDb: 9,
    minSpeechBandSnrDb: 11,
    maxBgmBelowVoiceLu: 21,
    minBgmBelowVoiceLu: 8,
    autoSoundDirection: true,
    targetSfxDensityPerMin: [16, 40],
  },
};

export function resolveAudioMixPreset(id?: AudioMixPreset | null): AudioMixPresetConfig {
  return AUDIO_MIX_PRESETS[id ?? 'original-soft'];
}
