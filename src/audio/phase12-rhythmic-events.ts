const shotIds = [
  's01_hook', 's02_sunlight', 's03_nearest_star', 's04_milky_way', 's05_expansion', 's06_payoff',
] as const;

export const PHASE12_SAMPLE_RATE = 48_000;
export const PHASE12_SFX_GAIN_CAP_DB = -24;
export const PHASE12_MIN_HEADROOM_DB = 14;

export const PHASE12_UNDERSCORE = {
  music: { assetId: 'cosmic-curiosity-bed', gainDb: -28, lowpassHz: 3600 },
  ambience: { assetId: 'deep-space-bed', gainDb: -37, lowpassHz: 900 },
  openingFadeMs: 500,
  closingFadeMs: 1450,
} as const;

export type Phase12TimingMap = {
  fps: number;
  totalFrames: number;
  totalDurationSec: number;
  shots: {
    shotId: string;
    startFrame: number;
    endFrame: number;
    localDurationFrames: number;
    voOffsetMs: number;
    utterances: { audioPath: string; durationMs: number; words: { endMs: number }[] }[];
  }[];
};

type Cue = {
  id: string;
  assetId: 'cosmic-orbit-chime' | 'cosmic-scale-ping' | 'cosmic-impact-soft' | 'cosmic-pop';
  offsetMs: number;
  durationMs: number;
  gainDb: number;
  fadeOutMs: number;
  fadeInMs?: number;
  lowpassHz?: number;
  reverse?: boolean;
  edit?: 'J-cut' | 'L-cut';
};

// Offsets are relative to the relevant visual cut. Millisecond offsets allow
// subframe placements such as the 50 ms delay on the expansion bloom.
const cuesByShot: Record<typeof shotIds[number], readonly Cue[]> = {
  s01_hook: [
    { id: 'establish-chime', assetId: 'cosmic-orbit-chime', offsetMs: 280, durationMs: 680,
      gainDb: -31, fadeOutMs: 160, lowpassHz: 3200 },
  ],
  s02_sunlight: [
    { id: 'sunlight-anticipation', assetId: 'cosmic-orbit-chime', offsetMs: -250, durationMs: 470,
      gainDb: -27, fadeInMs: 250, fadeOutMs: 220, lowpassHz: 2200, reverse: true, edit: 'J-cut' },
    { id: 'photon-departure', assetId: 'cosmic-scale-ping', offsetMs: 1500, durationMs: 240,
      gainDb: -25, fadeOutMs: 90 },
    { id: 'photon-mid-flight', assetId: 'cosmic-scale-ping', offsetMs: 3700, durationMs: 180,
      gainDb: -27, fadeOutMs: 75, lowpassHz: 3800 },
    { id: 'photon-earth-impact', assetId: 'cosmic-scale-ping', offsetMs: 6100, durationMs: 360,
      gainDb: -24, fadeOutMs: 120 },
  ],
  s03_nearest_star: [
    { id: 'proxima-bridge', assetId: 'cosmic-orbit-chime', offsetMs: -230, durationMs: 680,
      gainDb: -29, fadeOutMs: 230, edit: 'L-cut' },
    { id: 'star-arrival', assetId: 'cosmic-orbit-chime', offsetMs: 14000 / 3, durationMs: 580,
      gainDb: -29, fadeOutMs: 180 },
  ],
  s04_milky_way: [],
  s05_expansion: [
    { id: 'expansion-bloom', assetId: 'cosmic-impact-soft', offsetMs: 50, durationMs: 600,
      gainDb: -30, fadeInMs: 35, fadeOutMs: 150, lowpassHz: 180 },
    { id: 'stretch-tick-1', assetId: 'cosmic-pop', offsetMs: 1850, durationMs: 130,
      gainDb: -36, fadeOutMs: 45 },
    { id: 'stretch-tick-2', assetId: 'cosmic-pop', offsetMs: 3450, durationMs: 130,
      gainDb: -36, fadeOutMs: 45 },
    { id: 'stretch-tick-3', assetId: 'cosmic-pop', offsetMs: 6050, durationMs: 130,
      gainDb: -35, fadeOutMs: 45 },
  ],
  s06_payoff: [
    { id: 'payoff-bloom', assetId: 'cosmic-impact-soft', offsetMs: 200 / 3, durationMs: 600,
      gainDb: -25, fadeOutMs: 180, lowpassHz: 330 },
    { id: 'payoff-resonance', assetId: 'cosmic-orbit-chime', offsetMs: 200 / 3, durationMs: 680,
      gainDb: -24, fadeOutMs: 220, lowpassHz: 3800 },
  ],
};

const breathPockets = [
  { id: 'before-expansion', nextShot: 's05_expansion', durationMs: 750, depthDb: -24, attackMs: 150, releaseMs: 300 },
  { id: 'before-payoff', nextShot: 's06_payoff', durationMs: 1900 / 3, depthDb: -30, attackMs: 150, releaseMs: 340 },
] as const;

export function phase12Samples(ms: number) {
  return Math.round(ms * PHASE12_SAMPLE_RATE / 1000);
}

export function buildPhase12RhythmicSchedule(timing: Phase12TimingMap) {
  const { fps, totalFrames, totalDurationSec, shots } = timing;
  if (fps !== 30 || totalFrames !== 1379 || totalDurationSec !== 45.967 || shots.length !== shotIds.length) {
    throw new Error('Expected the six-shot Phase 12 benchmark at 30 fps and 1379 frames');
  }

  const samplesPerFrame = PHASE12_SAMPLE_RATE / fps;
  const totalSamples = totalFrames * samplesPerFrame;
  const shotStarts = new Map<string, number>();
  const voice = shots.map((shot, index) => {
    const { shotId, startFrame, endFrame, voOffsetMs, utterances } = shot;
    if (shotId !== shotIds[index] || startFrame !== (shots[index - 1]?.endFrame ?? 0) ||
        !Number.isInteger(endFrame) || endFrame <= startFrame || endFrame > totalFrames ||
        (index === shotIds.length - 1 && endFrame !== totalFrames) ||
        shot.localDurationFrames !== endFrame - startFrame || !Number.isFinite(voOffsetMs) || voOffsetMs < 0 ||
        utterances.length !== 1) {
      throw new Error(`Invalid Phase 12 shot timing for ${shotId}`);
    }
    const [utterance] = utterances;
    shotStarts.set(shotId, startFrame * samplesPerFrame);
    const startSample = startFrame * samplesPerFrame + phase12Samples(voOffsetMs);
    const sourceSamples = phase12Samples(utterance.durationMs);
    const endSample = Math.min(endFrame * samplesPerFrame, startSample + sourceSamples);
    const alignedEndMs = Math.max(...utterance.words.map((word) => word.endMs));
    const trimmedTailSamples = startSample + sourceSamples - endSample;
    const tailFadeSamples = trimmedTailSamples > 0 ? phase12Samples(5) : 0;
    if (!/^audio\/vo\/[a-f0-9]{64}\.wav$/i.test(utterance.audioPath) || endSample <= startSample ||
        !Number.isFinite(alignedEndMs) || !Number.isFinite(sourceSamples) ||
        startSample + phase12Samples(alignedEndMs) > endSample - tailFadeSamples) {
      throw new Error(`Invalid Phase 12 voice clip or aligned words exceed its shot for ${shotId}`);
    }
    return { shotId, audioPath: utterance.audioPath, sourceSamples, startSample, endSample, trimmedTailSamples, tailFadeSamples };
  });
  const events = shotIds.flatMap((shotId) => cuesByShot[shotId].map((cue) => {
    const cutSample = shotStarts.get(shotId)!;
    const startSample = cutSample + phase12Samples(cue.offsetMs);
    const endSample = startSample + phase12Samples(cue.durationMs);
    if (startSample < 0 || endSample > totalSamples || cue.gainDb > PHASE12_SFX_GAIN_CAP_DB ||
        (cue.edit && !(startSample < cutSample && cutSample < endSample))) {
      throw new Error(`Invalid Phase 12 cue ${cue.id}`);
    }
    return { ...cue, shotId, cutSample, startSample, endSample };
  }));
  const silencePockets = breathPockets.map((pocket) => {
    const endSample = shotStarts.get(pocket.nextShot)!;
    return { ...pocket, startSample: endSample - phase12Samples(pocket.durationMs), endSample };
  });
  if (silencePockets.some((pocket) => events.some((event) =>
    event.startSample < pocket.endSample && event.endSample > pocket.startSample))) {
    throw new Error('A Phase 12 cue overlaps a silence pocket');
  }
  return { fps, totalFrames, sampleRate: PHASE12_SAMPLE_RATE, totalSamples, voice, events, silencePockets };
}
