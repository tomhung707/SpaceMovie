import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { VoManifestSchema, type VoUtterance } from '../../contracts/audio.schema.ts';
import { BriefSchema, type Brief } from '../../contracts/brief.schema.ts';
import { stableAligner, type AlignmentCandidate } from '../../src/audio/align/stable.ts';
import { hash, normalizeText, root, temporaryAudioDir, writeAtomic } from '../../src/audio/local-runtime.ts';
import { captionIssues, stabilizeCaptions } from '../../src/audio/subtitles/stabilize.ts';
import { DEFAULT_VOICE, VIENEU_MODEL, vieneuProvider, type TtsBackend } from '../../src/audio/tts/vieneu.ts';
import { loadAudioRegistry, resolveVoice, restorePronunciation, voiceOptionsSchema } from '../../src/audio/tts/voices.ts';
import { startSpeechWorker, type SpeechWorker } from '../../src/audio/tts/worker.ts';

const settingsSchema = z.record(z.string(), voiceOptionsSchema);
type SpeechSettings = z.infer<typeof settingsSchema>;

export function resolveManifestShots(
  brief: Brief,
  registry: Awaited<ReturnType<typeof loadAudioRegistry>>,
  settings: SpeechSettings,
) {
  for (const id of Object.keys(settings)) {
    if (!brief.shots.some((shot) => shot.id === id)) throw new Error(`Unknown shot in speech settings: ${id}`);
  }

  return brief.shots.flatMap((shot) => {
    const text = shot.dialogueText ?? '';
    const normalizedText = normalizeText(text);
    if (shot.silent || !normalizedText) {
      if (!(shot.durationFrames ?? shot.durationConstraints?.targetFrames ?? shot.minDurationFrames)) {
        throw new Error(`Silent shot ${shot.id} needs a duration constraint`);
      }
      return [];
    }
    const voiceId =
      shot.voiceId ??
      (brief.style === 'cosmic-motion-v1'
        ? 'voice-tomhung'
        : shot.role === 'narrator'
          ? 'narrator-vi-cinematic'
          : DEFAULT_VOICE);
    const { emotion, ...options } = settings[shot.id] ?? {};
    const voice = resolveVoice(registry, voiceId, text, settings[shot.id]);
    return [{ shot, text, normalizedText, voiceId, voice, emotion, options }];
  });
}

async function readSpeechSettings(filename: string, optional: boolean) {
  try {
    return await fs.readFile(filename, 'utf8');
  } catch (error) {
    if (optional && (error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

export async function generateVoManifest({
  briefFile, settingsFile, outManifest = path.join(path.dirname(briefFile), 'vo.manifest.json'),
  backend = 'onnx', candidate = 'faster-base',
}: {
  briefFile: string; settingsFile?: string; outManifest?: string;
  backend?: TtsBackend; candidate?: AlignmentCandidate;
}) {
  const start = performance.now();
  const inputBrief = await fs.readFile(briefFile, 'utf8');
  const brief = BriefSchema.parse(JSON.parse(inputBrief));
  if (brief.timingSource !== 'aligned-vo') throw new Error('The brief must opt into aligned-vo timing');
  const registry = await loadAudioRegistry(root);
  const settingsPath = settingsFile ?? path.join(path.dirname(briefFile), 'speech-settings.json');
  const inputSettings = await readSpeechSettings(settingsPath, settingsFile === undefined);
  const settings = inputSettings === undefined ? {} : settingsSchema.parse(JSON.parse(inputSettings));
  const shots = resolveManifestShots(brief, registry, settings);

  let worker: SpeechWorker | undefined;
  const usePersistent = backend === 'onnx' && shots.length > 1;
  const tts = vieneuProvider(backend, usePersistent
    ? (input) => (worker ??= startSpeechWorker()).synthesize(input)
    : undefined);
  const aligner = stableAligner(candidate);
  const temp = await temporaryAudioDir();
  const utterances: VoUtterance[] = [];
  const audioHashes: string[] = [];
  const shotStats = [];
  try {
    for (const { shot, text, normalizedText, voiceId, voice, emotion, options } of shots) {
      const outPath = path.join(temp, 'shot.wav');
      const synthesisStart = performance.now();
      const { durationMs, sampleRate, paramsHash, cacheStatus: synthesisCache } = await tts.synthesize({
        shotId: shot.id, text, voiceId, model: VIENEU_MODEL, outPath, options, emotion, preset: voice.input.voiceId,
      });
      const synthesisMs = performance.now() - synthesisStart;
      const alignmentStart = performance.now();
      const { captions: aligned, cacheStatus: alignmentCache } = await aligner.alignWithMetadata({
        audioPath: outPath, text: voice.pronunciation.spoken, language: 'vi',
      });
      const alignmentMs = performance.now() - alignmentStart;
      const written = restorePronunciation(aligned, voice.pronunciation.replacements);
      const { captions, fallbackCount } = stabilizeCaptions(written);
      if (captions.at(-1)!.endMs > durationMs) throw new Error(`Caption outside WAV in shot ${shot.id}`);
      const wav = await fs.readFile(outPath);
      const wavHash = hash(wav);
      const audioPath = `audio/vo/${wavHash}.wav`;
      await writeAtomic(path.join(root, 'public', audioPath), wav);
      audioHashes.push(wavHash);
      utterances.push({
        shotId: shot.id, text, normalizedText, voiceId, model: VIENEU_MODEL, paramsHash,
        speakerId: shot.speakerId, role: shot.role ?? voice.role, speed: voice.options.speed,
        pauseAfterMs: voice.options.pauseAfterMs,
        pronunciationMap: Object.keys(voice.options.pronunciationMap ?? {}).length ? voice.options.pronunciationMap : undefined,
        audioPath, durationMs, sampleRate, captions, timingSource: 'aligned-vo',
      });
      const issues = aligned.flatMap((token) => {
        const flags = captionIssues(token);
        return flags.lowConfidence || flags.shortDuration ? [{ ...token, ...flags }] : [];
      });
      shotStats.push({
        shotId: shot.id, voiceId, preset: voice.input.voiceId, emotion, delivery: voice.options,
        durationMs, synthesisMs, alignmentMs, synthesisCache, alignmentCache,
        rawTokenCount: aligned.length, finalTokenCount: captions.length, fallbackCount, issues,
      });
      console.log(`${shot.id} · ${durationMs} ms · ${synthesisCache}/${alignmentCache} · ${issues.length} flagged · ${fallbackCount} fallback phrases`);
    }
    const manifest = VoManifestSchema.parse({
      schemaVersion: '2.0', briefId: brief.id, timingSource: 'aligned-vo', utterances,
      audioHash: hash(audioHashes.join('\n')),
    });
    if (await fs.readFile(briefFile, 'utf8') !== inputBrief) throw new Error('The brief changed during audio generation');
    if (await readSpeechSettings(settingsPath, settingsFile === undefined) !== inputSettings) {
      throw new Error('Speech settings changed during audio generation');
    }
    await writeAtomic(outManifest, `${JSON.stringify(manifest, null, 2)}\n`);
    const stats = { backend: tts.id, aligner: aligner.id, wallMs: performance.now() - start, shots: shotStats };
    return { brief, manifest, stats };
  } finally {
    await worker?.close();
    await fs.rm(temp, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const { positionals: [briefFile, backend = 'onnx', candidate = 'faster-base', settingsFile, ...extra], values } = parseArgs({
    allowPositionals: true,
    options: { 'out-manifest': { type: 'string' } },
  });
  if (!briefFile || extra.length || (backend !== 'onnx' && backend !== 'cuda') ||
      (candidate !== 'faster-base' && candidate !== 'whisper-base')) {
    throw new Error('Usage: node scripts/audio/manifest.ts <brief.json> [onnx|cuda] [faster-base|whisper-base] [settings.json] [--out-manifest=path]');
  }
  const outManifest = values['out-manifest'] ?? path.join(path.dirname(briefFile), 'vo.manifest.json');
  await generateVoManifest({ briefFile, backend, candidate, settingsFile, outManifest });
  console.log(outManifest);
}