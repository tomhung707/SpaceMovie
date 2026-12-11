import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AudioMixPreset, MasteringPreset } from '../../contracts/audio.schema.ts';
import type { AudioRegistry } from '../../contracts/registry.schema.ts';
import { resolveAudioMixPreset } from './mix/audio-presets.ts';
import { verifyVoHeadroom } from './mix/master-qc.ts';
import { decodeWav } from './mix/wav.ts';
import type { DirectedAudioEvent, MusicSegment } from './sound-director.ts';

export interface StemLevelStats {
  path: string;
  meanVolumeDb: number | null;
  maxVolumeDb: number | null;
  integratedLufs: number | null;
  postMasterEstLufs: number | null;
  lraLu: number | null;
  truePeakDbtp: number | null;
}

export interface AudioQaV2Issue {
  code: string;
  severity: 'error' | 'warn';
  message: string;
}

export interface AudioQaV2Report {
  schemaVersion: '1.0';
  preset: AudioMixPreset;
  masteringPreset: MasteringPreset;
  alignmentConfidenceStatus: 'AUDIO_QA_PASS' | 'AUDIO_QA_INCOMPLETE' | 'AUDIO_QA_FAIL' | 'NOT_RUN';
  mixQualityStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  humanListeningTest: {
    executed: false;
    status: 'PENDING_HUMAN_REVIEW';
  };
  busLevels: {
    voice: StemLevelStats;
    bgm: StemLevelStats;
    ambience: StemLevelStats;
    sfxPostDuck: StemLevelStats;
    underscore: StemLevelStats;
    background: StemLevelStats;
    master: StemLevelStats;
  };
  metrics: {
    durationSec: number;
    masteringGainDb: number;
    peakHeadroomDb: number | null;
    voRmsSnrMeanDb: number | null;
    voRmsSnrMinDb: number | null;
    speechBandMaskingSnrDb: number | null;
    bgmToVoiceLufsGap: number | null;
    sfxToVoiceLufsGap: number | null;
    duckingMeanDeltaDb: number | null;
    excessiveDucking: boolean;
    maxJump400msDb: number | null;
    clippingDetected: boolean;
    sfxCount: number;
    sfxDensityPerMin: number;
    repeatedOveruseAssets: string[];
    missingAssetIds: string[];
    licenseIssues: string[];
  };
  issues: AudioQaV2Issue[];
}

function runFfmpegStats(wavPath: string, filterPrefix = '', masteringGainDb = 0): StemLevelStats {
  const afParts = [...(filterPrefix ? [filterPrefix] : []), 'volumedetect', 'ebur128=framelog=quiet:peak=true'];
  const proc = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', wavPath, '-af', afParts.join(','), '-f', 'null', '-'], {
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 4 * 1024 * 1024,
  });
  const stderr = proc.stderr ?? '';
  const meanM = stderr.match(/mean_volume:\s*([-0-9.]+)\s*dB/);
  const maxM = stderr.match(/max_volume:\s*([-0-9.]+)\s*dB/);
  const lufsMatches = [...stderr.matchAll(/^\s*I:\s*([-0-9.]+)\s*LUFS/gm)];
  const lraMatches = [...stderr.matchAll(/^\s*LRA:\s*([-0-9.]+)\s*LU/gm)];
  const pkMatches = [...stderr.matchAll(/^\s*Peak:\s*([-0-9.]+)\s*dBFS/gm)];

  const meanVolumeDb = meanM ? Number(meanM[1]) : null;
  const maxVolumeDb = maxM ? Number(maxM[1]) : null;
  const integratedLufs = lufsMatches.length ? Number(lufsMatches.at(-1)![1]) : null;
  const postMasterEstLufs =
    integratedLufs !== null && integratedLufs > -69
      ? Number((integratedLufs + masteringGainDb).toFixed(2))
      : integratedLufs;
  const lraLu = lraMatches.length ? Number(lraMatches.at(-1)![1]) : null;
  const truePeakDbtp = pkMatches.length ? Number(pkMatches.at(-1)![1]) : null;

  return {
    path: wavPath,
    meanVolumeDb,
    maxVolumeDb,
    integratedLufs,
    postMasterEstLufs,
    lraLu,
    truePeakDbtp,
  };
}

async function computeWindowedMetrics(voicePath: string, backgroundPath: string, masterPath: string) {
  const [voice, bg, master] = await Promise.all([
    decodeWav(await fs.readFile(voicePath)),
    decodeWav(await fs.readFile(backgroundPath)),
    decodeWav(await fs.readFile(masterPath)),
  ]);
  const sr = voice.stats.sampleRate;
  const frames = Math.min(voice.stats.frames, bg.stats.frames, master.stats.frames);
  const step = Math.max(1, Math.round(sr / 10));
  const win = 4 * step;
  const activeGate = 10 ** (-28 / 20);

  const snrs: number[] = [];
  const masterWinDb: number[] = [];

  for (let start = 0; start < frames; start += step) {
    const end = Math.min(frames, start + win);
    if (end - start < step && start > 0) continue;
    const vRms = voice.rms(start, end);
    const bRms = Math.max(bg.rms(start, end), 1e-9);
    if (vRms >= activeGate) {
      snrs.push(20 * Math.log10(vRms / bRms));
    }
    const mRms = master.rms(start, end);
    if (mRms >= activeGate) {
      masterWinDb.push(20 * Math.log10(mRms));
    }
  }

  let maxJump400msDb = 0;
  for (let i = 1; i < masterWinDb.length; i++) {
    maxJump400msDb = Math.max(maxJump400msDb, Math.abs(masterWinDb[i] - masterWinDb[i - 1]));
  }

  return {
    voRmsSnrMeanDb: snrs.length ? Number((snrs.reduce((a, b) => a + b, 0) / snrs.length).toFixed(2)) : null,
    voRmsSnrMinDb: snrs.length ? Number(Math.min(...snrs).toFixed(2)) : null,
    maxJump400msDb: masterWinDb.length > 1 ? Number(maxJump400msDb.toFixed(2)) : null,
    totalFrames: frames,
  };
}

export async function runAudioQaV2(input: {
  masterPath: string;
  stemsDir: string;
  sfxTimeline: DirectedAudioEvent[];
  musicArc: MusicSegment[];
  registry: AudioRegistry;
  preset: AudioMixPreset;
  masteringPreset: MasteringPreset;
  alignmentStatus: 'AUDIO_QA_PASS' | 'AUDIO_QA_INCOMPLETE' | 'AUDIO_QA_FAIL' | 'NOT_RUN';
  durationSec: number;
  masteringGainDb?: number;
  expectedSfxAssets?: readonly string[];
  allowIntentionalSilence?: boolean;
}): Promise<AudioQaV2Report> {
  const {
    masterPath,
    stemsDir,
    sfxTimeline,
    musicArc,
    registry,
    preset,
    masteringPreset,
    alignmentStatus,
    durationSec,
    masteringGainDb = 0,
    allowIntentionalSilence = false,
  } = input;

  const presetCfg = resolveAudioMixPreset(preset);
  const voicePath = path.join(stemsDir, 'dialogue.wav');
  const bgmPath = path.join(stemsDir, 'bgm.wav');
  const ambPath = path.join(stemsDir, 'ambience.wav');
  const sfxPostDuckPath = path.join(stemsDir, 'sfx-post-duck.wav');
  const sfxDryPath = path.join(stemsDir, 'sfx.wav');
  const underscorePath = path.join(stemsDir, 'underscore.wav');
  const backgroundPath = path.join(stemsDir, 'background.wav');

  const voiceStats = runFfmpegStats(voicePath, '', masteringGainDb);
  const bgmStats = runFfmpegStats(bgmPath, '', masteringGainDb);
  const ambStats = runFfmpegStats(ambPath, '', masteringGainDb);
  const sfxStats = runFfmpegStats(sfxPostDuckPath, '', masteringGainDb);
  const sfxDryStats = runFfmpegStats(sfxDryPath, '', masteringGainDb);
  const underscoreStats = runFfmpegStats(underscorePath, '', masteringGainDb);
  const backgroundStats = runFfmpegStats(backgroundPath, '', masteringGainDb);
  const masterStats = runFfmpegStats(masterPath, '', 0);

  // 1-4 kHz speech-band frequency masking check
  const voiceSpeechBand = runFfmpegStats(voicePath, 'bandpass=f=2200:t=h:w=2600');
  const bgSpeechBand = runFfmpegStats(backgroundPath, 'bandpass=f=2200:t=h:w=2600');
  const speechBandMaskingSnrDb =
    voiceSpeechBand.meanVolumeDb !== null && bgSpeechBand.meanVolumeDb !== null
      ? Number((voiceSpeechBand.meanVolumeDb - bgSpeechBand.meanVolumeDb).toFixed(2))
      : null;

  const winMetrics = await computeWindowedMetrics(voicePath, backgroundPath, masterPath);
  const peakHr = await verifyVoHeadroom(
    {
      voice: voicePath,
      background: backgroundPath,
      underscore: underscorePath,
      sfx: sfxPostDuckPath,
    },
    presetCfg.minVoHeadroomDb,
    winMetrics.totalFrames,
  );
  const peakHeadroomDb = peakHr.minimumDb !== null ? Number(peakHr.minimumDb.toFixed(2)) : null;

  const bgmToVoiceLufsGap =
    voiceStats.integratedLufs !== null && bgmStats.integratedLufs !== null && bgmStats.integratedLufs > -69
      ? Number((voiceStats.integratedLufs - bgmStats.integratedLufs).toFixed(2))
      : null;
  const sfxToVoiceLufsGap =
    voiceStats.integratedLufs !== null && sfxStats.integratedLufs !== null && sfxStats.integratedLufs > -69
      ? Number((voiceStats.integratedLufs - sfxStats.integratedLufs).toFixed(2))
      : null;

  const duckingMeanDeltaDb =
    bgmStats.meanVolumeDb !== null && underscoreStats.meanVolumeDb !== null && bgmStats.meanVolumeDb > -85
      ? Number((bgmStats.meanVolumeDb - underscoreStats.meanVolumeDb).toFixed(2))
      : null;
  const excessiveDucking = duckingMeanDeltaDb !== null && duckingMeanDeltaDb > 18;

  const sfxCount = sfxTimeline.length;
  const sfxDensityPerMin = Number(((sfxCount / Math.max(1, durationSec)) * 60).toFixed(2));

  // Detect consecutive repeats >= 3 or heavy single-asset spam
  const assetCounts = new Map<string, number>();
  let consecutiveSame = 1;
  const repeatedOveruseAssets = new Set<string>();
  for (let i = 0; i < sfxTimeline.length; i++) {
    const id = sfxTimeline[i].assetId;
    assetCounts.set(id, (assetCounts.get(id) ?? 0) + 1);
    if (i > 0 && sfxTimeline[i - 1].assetId === id) {
      consecutiveSame++;
      if (consecutiveSame >= 3) repeatedOveruseAssets.add(id);
    } else {
      consecutiveSame = 1;
    }
    if ((assetCounts.get(id) ?? 0) >= 8 && !id.startsWith('footstep')) {
      repeatedOveruseAssets.add(id);
    }
  }

  // Registry & License check
  const regMap = new Map(registry.sfx.map((s) => [s.id, s]));
  const bgmRegMap = new Map(registry.bgm.map((b) => [b.id, b]));
  const missingAssetIds: string[] = [];
  const licenseIssues: string[] = [];
  for (const ev of sfxTimeline) {
    const a = regMap.get(ev.assetId);
    if (!a) {
      missingAssetIds.push(ev.assetId);
    } else if (!a.license || /NC|NON-COMMERCIAL/i.test(a.license)) {
      licenseIssues.push(`${a.id}: ${a.license ?? 'missing'}`);
    }
  }
  for (const m of musicArc) {
    const b = bgmRegMap.get(m.assetId);
    if (!b) {
      missingAssetIds.push(m.assetId);
    } else if (!b.license || /NC|NON-COMMERCIAL/i.test(b.license)) {
      licenseIssues.push(`${b.id}: ${b.license ?? 'missing'}`);
    }
  }

  const clippingDetected =
    (masterStats.truePeakDbtp !== null && masterStats.truePeakDbtp > -1.0) ||
    (masterStats.maxVolumeDb !== null && masterStats.maxVolumeDb >= 0);

  const issues: AudioQaV2Issue[] = [];

  if (!allowIntentionalSilence && (bgmStats.integratedLufs === null || bgmStats.integratedLufs <= -68)) {
    issues.push({ code: 'BGM_MISSING', severity: 'error', message: 'BGM stem is silent/missing.' });
  } else if (bgmToVoiceLufsGap !== null) {
    if (bgmToVoiceLufsGap > presetCfg.maxBgmBelowVoiceLu) {
      issues.push({
        code: 'BGM_INAUDIBLE',
        severity: preset === 'original-soft' ? 'warn' : 'error',
        message: `BGM sits ${bgmToVoiceLufsGap} LU below voice (max ${presetCfg.maxBgmBelowVoiceLu} LU for ${preset}).`,
      });
    } else if (bgmToVoiceLufsGap < presetCfg.minBgmBelowVoiceLu) {
      issues.push({
        code: 'BGM_TOO_LOUD',
        severity: 'error',
        message: `BGM sits only ${bgmToVoiceLufsGap} LU below voice (min ${presetCfg.minBgmBelowVoiceLu} LU).`,
      });
    }
  }

  if (sfxCount === 0 || (sfxDryStats.integratedLufs !== null && sfxDryStats.integratedLufs <= -68)) {
    issues.push({ code: 'SFX_MISSING', severity: 'warn', message: 'No audible SFX cues present.' });
  }
  if (repeatedOveruseAssets.size > 0) {
    issues.push({
      code: 'SFX_OVERUSE',
      severity: 'warn',
      message: `Overused SFX assets: ${[...repeatedOveruseAssets].join(', ')}`,
    });
  }
  if (missingAssetIds.length > 0) {
    issues.push({ code: 'AUDIO_ASSET_MISSING', severity: 'error', message: `Unregistered audio: ${missingAssetIds.join(', ')}` });
  }
  if (licenseIssues.length > 0) {
    issues.push({ code: 'LICENSE_VIOLATION', severity: 'error', message: licenseIssues.join('; ') });
  }
  if (winMetrics.voRmsSnrMinDb !== null && winMetrics.voRmsSnrMinDb < presetCfg.minVoRmsSnrDb) {
    issues.push({
      code: 'VOICE_RMS_SNR_LOW',
      severity: 'error',
      message: `Min 400ms voice RMS SNR ${winMetrics.voRmsSnrMinDb} dB < ${presetCfg.minVoRmsSnrDb} dB.`,
    });
  }
  if (speechBandMaskingSnrDb !== null && speechBandMaskingSnrDb < presetCfg.minSpeechBandSnrDb) {
    issues.push({
      code: 'FREQUENCY_MASKING_1_4KHZ',
      severity: 'error',
      message: `1–4 kHz speech-band SNR ${speechBandMaskingSnrDb} dB < ${presetCfg.minSpeechBandSnrDb} dB.`,
    });
  }
  if (peakHeadroomDb !== null && !peakHr.pass) {
    issues.push({
      code: 'PEAK_HEADROOM_LOW',
      severity: 'error',
      message: `Peak headroom ${peakHeadroomDb} dB < ${presetCfg.minVoHeadroomDb} dB (${peakHr.limitingStem}).`,
    });
  }
  if (clippingDetected) {
    issues.push({
      code: 'CLIPPING_OR_TRUE_PEAK',
      severity: 'error',
      message: `Master true peak ${masterStats.truePeakDbtp} dBFS exceeded -1.0 dBTP ceiling.`,
    });
  }
  if (masterStats.integratedLufs !== null && Math.abs(masterStats.integratedLufs - -14) > 1.0) {
    issues.push({
      code: 'LOUDNESS_OUT_OF_RANGE',
      severity: preset === 'original-soft' ? 'warn' : 'error',
      message: `Integrated loudness ${masterStats.integratedLufs} LUFS outside -14 ± 1 LUFS.`,
    });
  }
  if (winMetrics.maxJump400msDb !== null && winMetrics.maxJump400msDb > 14.0) {
    issues.push({
      code: 'SUDDEN_VOLUME_JUMP',
      severity: 'warn',
      message: `Max 400ms active volume jump ${winMetrics.maxJump400msDb} dB > 14.0 dB.`,
    });
  }
  if (excessiveDucking) {
    issues.push({
      code: 'EXCESSIVE_DUCKING',
      severity: 'warn',
      message: `BGM mean duck delta ${duckingMeanDeltaDb} dB (> 18 dB).`,
    });
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarn = issues.some((i) => i.severity === 'warn');
  const mixQualityStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL' = hasError
    ? 'FAIL'
    : hasWarn
      ? 'PASS_WITH_WARNINGS'
      : 'PASS';

  return {
    schemaVersion: '1.0',
    preset,
    masteringPreset,
    alignmentConfidenceStatus: alignmentStatus,
    mixQualityStatus,
    humanListeningTest: {
      executed: false,
      status: 'PENDING_HUMAN_REVIEW',
    },
    busLevels: {
      voice: voiceStats,
      bgm: bgmStats,
      ambience: ambStats,
      sfxPostDuck: sfxStats,
      underscore: underscoreStats,
      background: backgroundStats,
      master: masterStats,
    },
    metrics: {
      durationSec: Number(durationSec.toFixed(2)),
      masteringGainDb: Number(masteringGainDb.toFixed(2)),
      peakHeadroomDb,
      voRmsSnrMeanDb: winMetrics.voRmsSnrMeanDb,
      voRmsSnrMinDb: winMetrics.voRmsSnrMinDb,
      speechBandMaskingSnrDb,
      bgmToVoiceLufsGap,
      sfxToVoiceLufsGap,
      duckingMeanDeltaDb,
      excessiveDucking,
      maxJump400msDb: winMetrics.maxJump400msDb,
      clippingDetected,
      sfxCount,
      sfxDensityPerMin,
      repeatedOveruseAssets: [...repeatedOveruseAssets],
      missingAssetIds: [...new Set(missingAssetIds)],
      licenseIssues: [...new Set(licenseIssues)],
    },
    issues,
  };
}
