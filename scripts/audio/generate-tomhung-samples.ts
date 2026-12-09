import fs from 'node:fs/promises';
import path from 'node:path';
import { stableAligner } from '../../src/audio/align/stable.ts';
import { hash, normalizeText, root, temporaryAudioDir, writeAtomic } from '../../src/audio/local-runtime.ts';
import { measureLoudness } from '../../src/audio/mix/ffmpeg.ts';
import { VIENEU_MODEL, vieneuProvider } from '../../src/audio/tts/vieneu.ts';
import { loadAudioRegistry, resolveVoice, restorePronunciation, tomhungEmotionSchema, tomhungVoiceProfile } from '../../src/audio/tts/voices.ts';
import { startSpeechWorker, type SpeechWorker } from '../../src/audio/tts/worker.ts';

const text = 'TomHưng đây. Khoan, ai vừa mở cửa?';
const destination = path.join(root, 'out/tomhung-v1/voice-samples');
const registry = await loadAudioRegistry(root);
const { characterId, voiceId, modelFingerprint, pronunciationMap } = tomhungVoiceProfile;
const samples = [
  ...tomhungEmotionSchema.options.map((emotion) => ({
    id: `tomhung-${emotion}`, voiceId, emotion,
  })),
  { id: 'narrator-comparison', voiceId: 'narrator-vi-cinematic', emotion: undefined },
];
const aligner = stableAligner('faster-base');
let worker: SpeechWorker | undefined;
const tts = vieneuProvider('onnx', (input) => (worker ??= startSpeechWorker()).synthesize(input));
const elapsedMs = (start: number) => Math.round(performance.now() - start);
const staging = await temporaryAudioDir();
try {
  const entries = [];
  for (const sample of samples) {
    const voice = resolveVoice(registry, sample.voiceId, text, { emotion: sample.emotion, pronunciationMap });
    const filename = `${sample.id}.wav`;
    const audioPath = path.join(staging, filename);
    const synthesisStart = performance.now();
    const synthesis = await tts.synthesize({
      shotId: sample.id, text, voiceId: sample.voiceId, model: VIENEU_MODEL,
      emotion: sample.emotion, options: { pronunciationMap }, outPath: audioPath,
    });
    const synthesisMs = elapsedMs(synthesisStart);
    const { durationMs, sampleRate, paramsHash } = synthesis;
    if (sampleRate !== 48_000) throw new Error(`${filename} is not 48 kHz`);

    const alignmentStart = performance.now();
    const alignment = await aligner.alignWithMetadata({ audioPath, text: voice.pronunciation.spoken, language: 'vi' });
    const alignmentMs = elapsedMs(alignmentStart);
    const captions = restorePronunciation(alignment.captions, voice.pronunciation.replacements);
    if (normalizeText(captions.map((caption) => caption.text).join('')) !== text || captions.at(-1)!.endMs > durationMs) {
      throw new Error(`${filename} has a transcript or timing mismatch`);
    }
    const loudness = measureLoudness(audioPath);
    if (!Object.values(loudness).every(Number.isFinite)) {
      throw new Error(`${filename} has invalid loudness measurements`);
    }
    entries.push({
      ...sample, filename, preset: voice.input.voiceId, spokenText: voice.pronunciation.spoken,
      delivery: voice.options, durationMs, sampleRate, captions, ...loudness, paramsHash,
      sha256: hash(await fs.readFile(audioPath)),
      cache: { synthesis: synthesis.cacheStatus, alignment: alignment.cacheStatus },
      synthesisMs, alignmentMs,
    });
    console.log(`${filename} · ${durationMs} ms · ${synthesis.cacheStatus}/${alignment.cacheStatus} · ${synthesisMs}/${alignmentMs} ms`);
  }

  for (const { filename } of entries) {
    await writeAtomic(path.join(destination, filename), await fs.readFile(path.join(staging, filename)));
  }
  const manifest = {
    characterId, text, model: VIENEU_MODEL, modelFingerprint,
    backend: tts.id, aligner: aligner.id, timingSource: 'aligned-vo', sampleRate: 48_000, samples: entries,
  };
  const manifestPath = path.join(destination, 'samples-manifest.json');
  await writeAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(manifestPath);
} finally {
  await worker?.close();
  await fs.rm(staging, { recursive: true, force: true });
}
