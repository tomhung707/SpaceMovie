import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { VoManifestSchema, type VoUtterance } from '../../contracts/audio.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { stableAligner } from '../../src/audio/align/stable.ts';
import { hash, normalizeText, root, temporaryAudioDir, writeAtomic } from '../../src/audio/local-runtime.ts';
import { DEFAULT_VOICE, VIENEU_MODEL, vieneuProvider } from '../../src/audio/tts/vieneu.ts';
import { loadAudioRegistry, resolveVoice, restorePronunciation, speechOptionsSchema } from '../../src/audio/tts/voices.ts';
import { startSpeechWorker, type SpeechWorker } from '../../src/audio/tts/worker.ts';

const [briefFile, backend = 'onnx', candidate = 'faster-base', settingsFile] = process.argv.slice(2);
if (!briefFile || !['onnx', 'cuda'].includes(backend) || !['faster-base', 'whisper-base'].includes(candidate)) {
  throw new Error('Usage: node scripts/audio/manifest.ts <brief.json> [onnx|cuda] [faster-base|whisper-base] [settings.json]');
}
const inputBrief = await fs.readFile(briefFile, 'utf8');
const brief = BriefSchema.parse(JSON.parse(inputBrief));
if (brief.timingSource !== 'aligned-vo') throw new Error('The brief must opt into aligned-vo timing');
const registry = await loadAudioRegistry(root);
const inputSettings = settingsFile && await fs.readFile(settingsFile, 'utf8');
const settings = inputSettings ? z.record(z.string(), speechOptionsSchema).parse(JSON.parse(inputSettings)) : {};
for (const id of Object.keys(settings)) {
  if (!brief.shots.some((shot) => shot.id === id)) throw new Error(`Unknown shot in speech settings: ${id}`);
}

const shots = brief.shots.flatMap((shot) => {
  const text = shot.dialogueText ?? '';
  const normalizedText = normalizeText(text);
  if (shot.silent || !normalizedText) {
    if (!(shot.durationFrames ?? shot.durationConstraints?.targetFrames ?? shot.minDurationFrames)) {
      throw new Error(`Silent shot ${shot.id} needs a duration constraint`);
    }
    return [];
  }
  const voiceId = shot.voiceId ?? (shot.role === 'narrator' ? 'narrator-vi-cinematic' : DEFAULT_VOICE);
  return [{ shot, text, normalizedText, voiceId, voice: resolveVoice(registry, voiceId, text, settings[shot.id]) }];
});

let worker: SpeechWorker | undefined;
const usePersistent = backend === 'onnx' && shots.length > 1;
const tts = vieneuProvider(backend === 'cuda' ? 'cuda' : 'onnx', usePersistent
  ? (input) => (worker ??= startSpeechWorker()).synthesize(input)
  : undefined);
const aligner = stableAligner(candidate === 'whisper-base' ? 'whisper-base' : 'faster-base');
const temp = await temporaryAudioDir();
const utterances: VoUtterance[] = [];
const audioHashes: string[] = [];
try {
  for (const { shot, text, normalizedText, voiceId, voice } of shots) {
    const outPath = path.join(temp, 'shot.wav');
    const { durationMs, sampleRate, paramsHash } = await tts.synthesize({
      shotId: shot.id, text, voiceId, model: VIENEU_MODEL, outPath, options: voice.options, preset: voice.input.voiceId,
    });
    const aligned = await aligner.align({ audioPath: outPath, text: voice.pronunciation.spoken, language: 'vi' });
    const captions = restorePronunciation(aligned, voice.pronunciation.replacements);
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
    console.log(`${shot.id} · ${durationMs} ms · ${captions.length} karaoke tokens`);
  }
  const manifest = VoManifestSchema.parse({
    schemaVersion: '2.0', briefId: brief.id, timingSource: 'aligned-vo', utterances,
    audioHash: hash(audioHashes.join('\n')),
  });
  const manifestPath = path.join(path.dirname(briefFile), 'vo.manifest.json');
  if (await fs.readFile(briefFile, 'utf8') !== inputBrief) throw new Error('The brief changed during audio generation');
  if (settingsFile && await fs.readFile(settingsFile, 'utf8') !== inputSettings) {
    throw new Error('Speech settings changed during audio generation');
  }
  await writeAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(manifestPath);
} finally {
  await worker?.close();
  await fs.rm(temp, { recursive: true, force: true });
}
