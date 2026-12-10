import fs from 'node:fs/promises';
import path from 'node:path';
import type { RemotionCaption, SfxCue, VoManifest } from '../../contracts/audio.schema.ts';
import type { CharacterSfxEventType } from '../../contracts/motion.schema.ts';
import type { AudioRegistry } from '../../contracts/registry.schema.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { extractManifestEmphasis } from './emphasis-cues.ts';
import { hash, normalizeText } from './local-runtime.ts';
import { ffmpeg, measureLoudness } from './mix/ffmpeg.ts';
import {
  CHARACTER_SFX, CHARACTER_SFX_MAX_GAIN, CHARACTER_SFX_MIN_GAP_MS, characterSfxEventForAsset, mapMotionEventMarkersToSfx,
} from './motion-sfx-mapper.ts';
import { EXPLAINER_VOICE_ID, preparePronunciation, prepareScientificPronunciation, restorePronunciation } from './tts/voices.ts';

export const LEVEL_6_AUDIO_TARGETS = {
  integratedLufs: -16,
  loudnessTolerance: 1.5,
  truePeakDbtp: -1,
  maskingHeadroomDb: 12,
  maxSpeechPauseMs: 2500,
  syncToleranceFrames: 2,
} as const;

const toDb = (amplitude: number) => amplitude > 0 ? 20 * Math.log10(amplitude) : -Infinity;
const quantize = (value: number) => Number.isFinite(value) ? Number(value.toFixed(3)) : null;

function decodeWav(wav: Buffer) {
  const invalid = () => new Error('Invalid or unsupported RIFF/WAVE PCM');
  if (wav.length < 12 || wav.toString('ascii', 0, 4) !== 'RIFF' ||
      wav.toString('ascii', 8, 12) !== 'WAVE' || wav.readUInt32LE(4) !== wav.length - 8) throw invalid();

  let format: Buffer | undefined;
  let pcm: Buffer | undefined;
  for (let offset = 12; offset < wav.length;) {
    if (offset + 8 > wav.length) throw invalid();
    const name = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    offset = end + (size % 2);
    if (offset > wav.length) throw invalid();
    if (name === 'fmt ') {
      if (format) throw invalid();
      format = wav.subarray(start, end);
    }
    if (name === 'data') {
      if (pcm) throw invalid();
      pcm = wav.subarray(start, end);
    }
  }
  if (!format || format.length < 16 || !pcm?.length) throw invalid();
  const channels = format.readUInt16LE(2);
  const sampleRate = format.readUInt32LE(4);
  const frameBytes = format.readUInt16LE(12);
  const bitsPerSample = format.readUInt16LE(14);
  let codec = format.readUInt16LE(0);
  let validBits = bitsPerSample;
  let channelMask = channels === 1 ? 4 : 3;
  if (codec === 0xfffe) {
    if (format.length < 40 || format.readUInt16LE(16) < 22 ||
        format.toString('hex', 28, 40) !== '00001000800000aa00389b71') throw invalid();
    validBits = format.readUInt16LE(18);
    channelMask = format.readUInt32LE(20) || channelMask;
    codec = format.readUInt32LE(24);
  }
  const float = codec === 3 && bitsPerSample === 32 && validBits === 32;
  const integer = codec === 1 && [16, 24, 32].includes(bitsPerSample);
  if ((!float && !integer) || (channels !== 1 && channels !== 2) || sampleRate < 1 ||
    validBits < 1 || validBits > bitsPerSample || frameBytes !== bitsPerSample / 8 * channels ||
    format.readUInt32LE(8) !== frameBytes * sampleRate || pcm.length % frameBytes !== 0) throw invalid();

  const bytes = bitsPerSample / 8;
  const integerScale = 2 ** (bitsPerSample - 1);
  const positiveRail = integer ? 1 - 2 ** (1 - validBits) : 1;
  const frames = pcm.length / frameBytes;
  const data = pcm;
  const sample = float
    ? (offset: number) => data.readFloatLE(offset)
    : (offset: number) => data.readIntLE(offset, bytes) / integerScale;
  let peak = 0;
  let clippedSamples = 0;
  for (let offset = 0; offset < data.length; offset += bytes) {
    const value = sample(offset);
    if (!Number.isFinite(value)) throw new Error('Non-finite float WAV sample');
    peak = Math.max(peak, Math.abs(value));
    if (value >= positiveRail || value <= -1) clippedSamples++;
  }

  const signature = hash(Buffer.concat([
    Buffer.from([codec, channels, bitsPerSample, validBits]),
    Buffer.from(sampleRate + ':' + channelMask + ':', 'ascii'), data,
  ]));
  return {
    stats: { channels, sampleRate, bitsPerSample, validBits, frames, durationMs: frames * 1000 / sampleRate,
      samplePeakDbfs: peak === 0 ? null : toDb(peak), clippedSamples, silent: peak === 0, signature },
    rms(start: number, end: number) {
      let sum = 0;
      for (let offset = start * frameBytes; offset < end * frameBytes; offset += bytes) sum += sample(offset) ** 2;
      return Math.sqrt(sum / ((end - start) * channels));
    },
  };
}

export async function inspectWav(filename: string) {
  return decodeWav(await fs.readFile(filename)).stats;
}

function measureEbuR128(filename: string) {
  const log = ffmpeg(['-i', filename, '-map', '0:a:0', '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-']);
  const summary = log.slice(log.lastIndexOf('Integrated loudness:'));
  const integrated = /I:\s*(-?[\d.]+)\s+LUFS/u.exec(summary)?.[1];
  const truePeak = /True peak:\s+Peak:\s*(-?(?:[\d.]+|inf))\s+dBFS/u.exec(summary)?.[1];
  if (!integrated || !truePeak) throw new Error('FFmpeg did not return EBU R128 integrated loudness and true peak');
  const integratedLufs = Number(integrated);
  const truePeakDbtp = truePeak === '-inf' ? null : Number(truePeak);
  const { integratedLufs: target, loudnessTolerance, truePeakDbtp: ceiling } = LEVEL_6_AUDIO_TARGETS;
  // The EBU summary rounds to a tenth. Re-measure near a gate with FFmpeg's finer input stats.
  if (truePeakDbtp === ceiling || Math.abs(Math.abs(integratedLufs - target) - loudnessTolerance) < 0.01) {
    return measureLoudness(filename);
  }
  return { integratedLufs, truePeakDbtp };
}

type AudioIssue = {
  code: string;
  severity: 'error' | 'unverified';
  subject: string;
  detail: string;
};
type ExpectedCue = Pick<SfxCue, 'sfxAssetId' | 'globalFrame'> & { shotId?: string };
type ActualCue = ExpectedCue & Pick<SfxCue, 'volume'> & { characterEvent?: CharacterSfxEventType };
export type PronunciationFixture = {
  written: string;
  spoken: string;
  captions: RemotionCaption[];
  overrides?: Record<string, string>;
  /** Manifest captions have already been restored to their written form. */
  captionForm?: 'written' | 'spoken';
  voiceId?: string;
  shotId?: string;
};

type Level6Input = {
  masterPath: string;
  repeatMixPath?: string;
  expectedMixSignature?: string;
  /** Combined VO and summed non-VO stems, respectively, at the master timeline origin. */
  voiceStemPath?: string;
  backgroundStemPath?: string;
  manifest?: VoManifest;
  publicDir?: string;
  emphasisByShot?: Readonly<Partial<Record<string, readonly string[]>>>;
  requiredAudioPaths?: readonly string[];
  pronunciationFixtures?: readonly PronunciationFixture[];
  motion?: {
    fps: number;
    cues: readonly ActualCue[];
    /** Supply desired audible gestures after intentional cue suppression. */
    expected: readonly ExpectedCue[];
    toleranceFrames?: number;
    whooshCooldownFrames?: number;
    popCooldownFrames?: number;
  };
  ffmpeg?: boolean;
};

type Level6BuildOptions = Omit<Level6Input, 'voiceStemPath' | 'backgroundStemPath' | 'motion' | 'pronunciationFixtures'> & {
  stemsDir?: string;
  timeline?: CompiledTimeline;
  registry?: AudioRegistry;
};

function buildMotionAudit(timeline: CompiledTimeline, registry?: AudioRegistry): Level6Input['motion'] {
  // The compiler applies the restraint policy independently to each shot's markers.
  if (!registry && timeline.shots.some((shot) => shot.motionScene?.motionEvents.length)) return undefined;
  const expected = timeline.shots.flatMap((shot) => {
    const contacts = new Map(shot.contactEvents.map(({ type, localFrame, intensity }) => [
      JSON.stringify([type, localFrame]), { type, localFrame, intensity },
    ]));
    const markers = shot.motionScene?.motionEvents ?? [];
    const mapped = registry ? mapMotionEventMarkersToSfx(markers, { fps: timeline.fps, audioRegistry: registry }) : [];
    for (const { type, frame: localFrame, volume: intensity } of mapped) {
      const key = JSON.stringify([type, localFrame]);
      if (!contacts.has(key)) contacts.set(key, { type, localFrame, intensity });
    }
    return [...contacts.values()].filter(({ intensity }) => intensity > 0).map(({ type, localFrame }) => ({
      sfxAssetId: type, globalFrame: shot.globalStartFrame + localFrame, shotId: shot.id,
    }));
  });
  return { fps: timeline.fps, cues: timeline.sfxCues, expected };
}

/** Build a Level 6 audit from published mix stems and the original timeline and VO evidence. */
export function buildLevel6AudioAuditInput({ stemsDir, timeline, registry, ...input }: Level6BuildOptions): Level6Input {
  const pronunciationFixtures: PronunciationFixture[] | undefined = input.manifest?.utterances.map((utterance) => {
    const { shotId, text: written, normalizedText, captions, voiceId, pronunciationMap: overrides } = utterance;
    // Existing manifests store normalized written text and record the synthesis dictionary separately.
    const spoken = normalizedText === normalizeText(written)
      ? preparePronunciation(normalizedText, overrides).spoken
      : normalizedText;
    return { shotId, written, spoken, captions, voiceId, overrides, captionForm: 'written' };
  });
  return {
    ...input,
    voiceStemPath: stemsDir ? path.join(stemsDir, 'dialogue.wav') : undefined,
    backgroundStemPath: stemsDir ? path.join(stemsDir, 'background.wav') : undefined,
    pronunciationFixtures,
    motion: timeline && buildMotionAudit(timeline, registry),
  };
}

type DecodedWav = ReturnType<typeof decodeWav>;
const QUIET_SPEECH = 10 ** (-50 / 20);
const windowFrames = (rate: number, ms: number) => Math.max(1, Math.round(rate * ms / 1000));

function measureSpeech(voice: DecodedWav, intentionalTailMs = 0) {
  const { sampleRate, frames } = voice.stats;
  const block = windowFrames(sampleRate, 20);
  const pauses: { startMs: number; endMs: number }[] = [];
  let speechOnsetMs: number | null = null;
  let speechEndMs: number | null = null;
  let quietStart: number | undefined;
  for (let start = 0; start < frames; start += block) {
    const end = Math.min(start + block, frames);
    const isQuiet = voice.rms(start, end) < QUIET_SPEECH;
    if (isQuiet) {
      quietStart ??= start;
      if (end !== frames) continue;
    } else {
      speechOnsetMs ??= start * 1000 / sampleRate;
      speechEndMs = end * 1000 / sampleRate;
    }
    if (quietStart === undefined) continue;
    const startMs = quietStart * 1000 / sampleRate;
    const endMs = isQuiet ? Math.max(startMs, end * 1000 / sampleRate - intentionalTailMs) : start * 1000 / sampleRate;
    if (endMs - startMs > LEVEL_6_AUDIO_TARGETS.maxSpeechPauseMs) pauses.push({ startMs, endMs });
    quietStart = undefined;
  }
  return {
    pauses, speechOnsetMs, speechEndMs,
    trailingSilenceMs: speechEndMs === null ? null : frames * 1000 / sampleRate - speechEndMs,
  };
}

function auditMotion(motion: NonNullable<Level6Input['motion']>, issues: AudioIssue[]) {
  const { fps, toleranceFrames = LEVEL_6_AUDIO_TARGETS.syncToleranceFrames, whooshCooldownFrames = 24, popCooldownFrames = 18 } = motion;
  const error = (code: string, subject: string, detail: string) => issues.push({ code, severity: 'error', subject, detail });
  if (!Number.isFinite(fps) || fps <= 0 ||
      [toleranceFrames, whooshCooldownFrames, popCooldownFrames].some((frames) => !Number.isInteger(frames) || frames < 0)) {
    error('INVALID_MOTION_TIMING', 'motion', 'Expected positive fps and nonnegative frame tolerances');
    return;
  }
  const byFrame = <T extends ExpectedCue>(a: T, b: T) => a.globalFrame - b.globalFrame;
  const actual = motion.cues.filter(({ globalFrame, sfxAssetId, volume }) => {
    const valid = Number.isInteger(globalFrame) && globalFrame >= 0 && sfxAssetId.length > 0 &&
      Number.isFinite(volume) && volume >= 0 && volume <= 1;
    if (!valid) error('INVALID_SFX_CUE', sfxAssetId, 'Expected a valid cue frame and gain');
    return valid;
  }).filter(({ volume }) => volume > 0).sort(byFrame);
  const used = new Set<number>();
  for (const { globalFrame, sfxAssetId, shotId } of [...motion.expected].sort(byFrame)) {
    const index = actual.findIndex((cue, i) => !used.has(i) && cue.sfxAssetId === sfxAssetId &&
      (shotId === undefined || cue.shotId === shotId) &&
      Math.abs(cue.globalFrame - globalFrame) <= toleranceFrames);
    if (!Number.isInteger(globalFrame) || globalFrame < 0 || index < 0) {
      error('GESTURE_SFX_DESYNC', sfxAssetId, 'No unused matching sound within ' + toleranceFrames + ' frames of ' + globalFrame);
    } else {
      used.add(index);
    }
  }

  const last = new Map<string, number>();
  for (const { globalFrame, sfxAssetId, volume, characterEvent, shotId } of actual) {
    const assetEvent = characterSfxEventForAsset(sfxAssetId);
    const events = new Set([characterEvent, assetEvent].filter((event) => event !== undefined));
    const rules: [string, number][] = [];
    if (events.size) {
      if (volume > CHARACTER_SFX_MAX_GAIN) error('CHARACTER_SFX_GAIN', sfxAssetId, 'Gain ' + volume + ' exceeds character cue cap');
      rules.push(['character-gap', Math.ceil(CHARACTER_SFX_MIN_GAP_MS * fps / 1000)]);
      for (const event of events) rules.push([event, Math.ceil(CHARACTER_SFX[event].cooldownMs * fps / 1000)]);
    }
    if (sfxAssetId === 'cosmic-pop') rules.push(['pop', popCooldownFrames]);
    if (sfxAssetId === 'cinematic-threshold-whoosh' || sfxAssetId === 'cosmic-whoosh') rules.push(['whoosh', whooshCooldownFrames]);
    for (const [rule, frames] of rules) {
      const key = JSON.stringify([shotId, rule]);
      const previous = last.get(key) ?? -Infinity;
      if (globalFrame - previous < frames) {
        error('SFX_COOLDOWN', sfxAssetId, rule + ' requires ' + frames + ' frames between ' + previous + ' and ' + globalFrame);
      }
      last.set(key, globalFrame);
    }
  }
}

/** Audit a mix and its inputs. Missing evidence yields an incomplete result, with pass set to false. */
export async function auditLevel6Audio(input: Level6Input) {
  const issues: AudioIssue[] = [];
  const report = (code: string, subject: string, detail: string, severity: AudioIssue['severity'] = 'error') =>
    issues.push({ code, severity, subject, detail });
  const cache = new Map<string, Promise<DecodedWav>>();
  async function load(filename: string) {
    const key = path.resolve(filename);
    let pending = cache.get(key);
    if (!pending) {
      pending = fs.readFile(key).then(decodeWav);
      cache.set(key, pending);
    }
    try {
      return await pending;
    } catch (error) {
      const cause = error as NodeJS.ErrnoException;
      const code = cause.code === 'ENOENT' ? 'MISSING_AUDIO' : cause.code ? 'UNREADABLE_AUDIO' : 'INVALID_WAV';
      report(code, filename, cause.message);
      return undefined;
    }
  }

  const master = await load(input.masterPath);
  const checkedSignals = new Set<DecodedWav>();
  function checkSignal(audio: DecodedWav, subject: string, allowSilence = false) {
    if (!checkedSignals.has(audio) && audio.stats.clippedSamples > 0) report('SAMPLE_CLIPPING', subject, audio.stats.clippedSamples + ' samples at or beyond a PCM rail');
    checkedSignals.add(audio);
    if (!allowSilence && audio.stats.silent) report('SILENT_AUDIO', subject, 'WAV contains no signal');
  }

  let loudness: ReturnType<typeof measureEbuR128> | null = null;
  if (master) {
    checkSignal(master, input.masterPath);
    if (master.stats.channels !== 2 || master.stats.sampleRate !== 48_000) {
      report('MASTER_FORMAT', input.masterPath, 'Expected stereo 48 kHz WAV');
    }
    if ((master.stats.samplePeakDbfs ?? -Infinity) > LEVEL_6_AUDIO_TARGETS.truePeakDbtp) {
      report('SAMPLE_PEAK', input.masterPath, 'Sample peak exceeds the -1 dB ceiling');
    }
    if (input.ffmpeg !== false) {
      try {
        loudness = measureEbuR128(input.masterPath);
      } catch (error) {
        const cause = error as NodeJS.ErrnoException;
        report('LOUDNESS_UNVERIFIED', input.masterPath, cause.code === 'ENOENT' ? 'FFmpeg unavailable' : cause.message, 'unverified');
      }
      if (loudness) {
        if (Math.abs(loudness.integratedLufs - LEVEL_6_AUDIO_TARGETS.integratedLufs) > LEVEL_6_AUDIO_TARGETS.loudnessTolerance) {
          report('INTEGRATED_LOUDNESS', input.masterPath, 'Measured ' + loudness.integratedLufs + ' LUFS');
        }
        if (loudness.truePeakDbtp === null || !Number.isFinite(loudness.truePeakDbtp) || loudness.truePeakDbtp > LEVEL_6_AUDIO_TARGETS.truePeakDbtp) {
          report('TRUE_PEAK', input.masterPath, 'Measured ' + loudness.truePeakDbtp + ' dBTP');
        }
      }
    } else {
      report('LOUDNESS_UNVERIFIED', input.masterPath, 'EBU R128 metering disabled', 'unverified');
    }
    if (input.expectedMixSignature !== undefined && master.stats.signature !== input.expectedMixSignature) {
      report('MIX_SIGNATURE_MISMATCH', input.masterPath, 'Decoded mix differs from the expected SHA-256');
    }
    if (input.repeatMixPath) {
      const repeat = await load(input.repeatMixPath);
      if (repeat && (path.resolve(input.repeatMixPath) === path.resolve(input.masterPath) ||
          repeat.stats.signature !== master.stats.signature)) {
        report('MIX_SIGNATURE_MISMATCH', input.repeatMixPath, 'Expected a separate repeat mix with identical decoded audio');
      }
      if (!repeat && input.expectedMixSignature === undefined) {
        report('MIX_REPRODUCIBILITY_UNVERIFIED', input.repeatMixPath, 'The repeat mix could not be decoded', 'unverified');
      }
    } else if (input.expectedMixSignature === undefined) {
      report('MIX_REPRODUCIBILITY_UNVERIFIED', input.masterPath, 'Supply an independent repeat mix or expected SHA-256', 'unverified');
    }
  } else {
    report('LOUDNESS_UNVERIFIED', input.masterPath, 'The master could not be decoded', 'unverified');
    report('MIX_REPRODUCIBILITY_UNVERIFIED', input.masterPath, 'The master could not be decoded', 'unverified');
  }

  for (const filename of input.requiredAudioPaths ?? []) {
    const audio = await load(filename);
    if (audio) checkSignal(audio, filename);
  }

  const alignment = input.manifest && extractManifestEmphasis(input.manifest, input.emphasisByShot);
  // Times are local to the source VO WAV and measured in 20 ms RMS windows.
  const speechTiming: {
    shotId: string;
    speechOnsetMs: number | null;
    speechEndMs: number | null;
    trailingSilenceMs: number | null;
    lowConfidenceTokens: RemotionCaption[];
  }[] = [];
  if (input.manifest && alignment && alignment.length > 0) {
    for (const [index, entry] of alignment.entries()) {
      const utterance = input.manifest.utterances[index];
      const diagnostics = entry.diagnostics;
      if (!diagnostics.usableAlignment) report('ALIGNMENT_INVALID', entry.shotId, 'Missing, out-of-bounds, or mismatched forced alignment');
      if (diagnostics.unmatchedAnchors.length) report('EMPHASIS_UNMATCHED', entry.shotId, diagnostics.unmatchedAnchors.join(', '));
      if (diagnostics.lowConfidenceIndices.length || diagnostics.unknownConfidenceIndices.length || diagnostics.fallbackCount) {
        report('ALIGNMENT_FALLBACK', entry.shotId,
          diagnostics.lowConfidenceIndices.length + ' low-confidence and ' + diagnostics.unknownConfidenceIndices.length +
          ' unscored captions, ' + diagnostics.fallbackCount + ' fallback anchors', 'unverified');
      }

      const filename = path.resolve(input.publicDir ?? 'public', utterance.audioPath);
      const audio = await load(filename);
      const timing = audio && measureSpeech(audio, utterance.pauseAfterMs);
      speechTiming.push({
        shotId: entry.shotId,
        speechOnsetMs: timing?.speechOnsetMs ?? null,
        speechEndMs: timing?.speechEndMs ?? null,
        trailingSilenceMs: timing?.trailingSilenceMs ?? null,
        lowConfidenceTokens: diagnostics.lowConfidenceIndices.map((i) => utterance.captions[i]),
      });
      if (timing?.speechOnsetMs == null) {
        report('SPEECH_TIMING_UNVERIFIED', entry.shotId, 'No active speech windows could be measured in the VO file', 'unverified');
      }
      if (!audio) continue;
      checkSignal(audio, entry.shotId);
      if (audio.stats.sampleRate !== utterance.sampleRate || Math.abs(audio.stats.durationMs - utterance.durationMs) > 2) {
        report('VO_MANIFEST_AUDIO_MISMATCH', entry.shotId, 'VO file rate or duration differs from the manifest');
      }
      for (const { startMs, endMs } of timing?.pauses ?? []) {
        report('DEAD_AIR', entry.shotId, 'Quiet voiced-shot audio from ' + startMs + ' to ' + endMs + ' ms');
      }
    }
  } else {
    report('ALIGNMENT_UNVERIFIED', 'manifest', 'Supply a forced-alignment manifest to verify VO files, pauses and speech timing', 'unverified');
    report('SPEECH_TIMING_UNVERIFIED', 'manifest', 'Supply a manifest with VO file paths to measure speech timing', 'unverified');
  }

  let minimumHeadroomDb: number | null = null;
  if (input.voiceStemPath && input.backgroundStemPath) {
    const voice = await load(input.voiceStemPath);
    const background = await load(input.backgroundStemPath);
    if (voice && background && master) {
      checkSignal(voice, input.voiceStemPath);
      checkSignal(background, input.backgroundStemPath, true);
      const { frames, sampleRate } = master.stats;
      if (![voice, background].every(({ stats }) => stats.sampleRate === sampleRate && stats.frames === frames &&
        stats.channels === master.stats.channels)) {
        report('STEM_FORMAT', 'masking', 'Expected coextensive voice and background stems in the master rate and channel layout');
      } else {
        const ACTIVE_NARRATION_GATE = 10 ** (-28 / 20);
        const block = windowFrames(sampleRate, 400);
        const step = windowFrames(sampleRate, 100);
        const scanMasking = (gate: number) => {
          let minDb = Infinity;
          let minAtMs = 0;
          let windows = 0;
          for (let start = 0; start < frames; start += step) {
            const end = Math.min(frames, start + block);
            if (end - start < step && start > 0) continue;
            const speech = voice.rms(start, end);
            const bed = background.rms(start, end);
            if (speech < gate) continue;
            windows++;
            if (bed === 0) continue;
            const headroom = toDb(speech / bed);
            if (headroom < minDb) {
              minDb = headroom;
              minAtMs = start * 1000 / sampleRate;
            }
          }
          return { minDb, minAtMs, windows };
        };
        let masking = scanMasking(ACTIVE_NARRATION_GATE);
        if (!masking.windows) masking = scanMasking(QUIET_SPEECH);
        const minimum = masking.minDb;
        const worstAt = masking.minAtMs;
        const activeWindows = masking.windows;
        minimumHeadroomDb = quantize(minimum);
        if (!activeWindows) report('NARRATION_INAUDIBLE', 'masking', 'The voice stem has no active speech windows');
        if (minimum < LEVEL_6_AUDIO_TARGETS.maskingHeadroomDb) {
          report('NARRATION_MASKING', 'masking', 'Voice headroom falls to ' + minimumHeadroomDb + ' dB at ' + worstAt + ' ms');
        }
      }
    } else report('MASKING_UNVERIFIED', 'masking', 'The master or stems could not be decoded', 'unverified');
  } else {
    report('MASKING_UNVERIFIED', 'masking', 'Supply common-origin voice and background stems', 'unverified');
  }

  if (!input.pronunciationFixtures?.length) {
    report('PRONUNCIATION_UNVERIFIED', 'pronunciation', 'Supply an expected spoken form and aligned captions', 'unverified');
  }
  for (const fixture of input.pronunciationFixtures ?? []) {
    const subject = fixture.shotId ?? fixture.written;
    try {
      const prepare = fixture.voiceId === undefined || fixture.voiceId === EXPLAINER_VOICE_ID
        ? prepareScientificPronunciation : preparePronunciation;
      const prepared = prepare(fixture.written, fixture.overrides);
      const transcript = (captions: RemotionCaption[]) => normalizeText(captions.map(({ text }) => text).join(''));
      const writtenCaptions = fixture.captionForm === 'written'
        ? fixture.captions : restorePronunciation(fixture.captions, prepared.replacements);
      if (prepared.spoken !== fixture.spoken || transcript(writtenCaptions) !== normalizeText(fixture.written) ||
          (fixture.captionForm !== 'written' && transcript(fixture.captions) !== fixture.spoken)) {
        report('PRONUNCIATION_FIXTURE', subject, 'Spoken form or restored caption text differs from the fixture');
      }
    } catch (error) {
      report('PRONUNCIATION_FIXTURE', subject, (error as Error).message);
    }
  }
  if (input.motion) auditMotion(input.motion, issues);
  else report('SFX_SYNC_UNVERIFIED', 'motion', 'Supply actual audio cues and independent gesture expectations', 'unverified');

  return {
    pass: issues.length === 0,
    status: issues.some(({ severity }) => severity === 'error') ? 'fail' as const
      : issues.length ? 'incomplete' as const : 'pass' as const,
    master: master?.stats ?? null, loudness, minimumHeadroomDb, alignment: alignment ?? null, speechTiming,
    unverifiedChecks: [...new Set(issues.filter(({ severity }) => severity === 'unverified').map(({ code }) => code))],
    issues,
  };
}
