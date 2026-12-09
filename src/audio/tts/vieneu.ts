import fs from 'node:fs/promises';
import path from 'node:path';
import { VoUtteranceSchema } from '../../../contracts/audio.schema.ts';
import { cachePath, hash, localWorker, normalizeText, readCache, root, temporaryAudioDir, writeAtomic, writeCache } from '../local-runtime.ts';
import type { TtsProvider } from './provider.ts';
import {
  loadAudioRegistry, preparePronunciation, resolveVoice, speechOptionsSchema, speechTimingOptions,
  EXPLAINER_VOICE_ID, TOMHUNG_VOICE_ID, VIENEU_MODEL_FINGERPRINT, voiceOptionsSchema,
} from './voices.ts';

export const VIENEU_MODEL = 'vieneu-v3-turbo';
export const DEFAULT_VOICE = 'Hải Đăng';
export type TtsBackend = 'onnx' | 'cuda';
const namespace = 'audio-tts';
const metadataSchema = VoUtteranceSchema.pick({ durationMs: true, sampleRate: true }).required();

export function vieneuProvider(
  backend: TtsBackend = 'onnx',
  worker = (input: object) => localWorker('tts', input),
): TtsProvider {
  let registry: ReturnType<typeof loadAudioRegistry> | undefined;
  return {
    id: `vieneu-${backend}`,
    model: VIENEU_MODEL,
    async synthesize({ text, voiceId, model, speed, emotion, preset, options, outPath }) {
      const normalizedText = normalizeText(text);
      if (!normalizedText || !voiceId.trim() || model !== VIENEU_MODEL) throw new Error('Invalid VieNeu synthesis request');
      const isTomhung = voiceId === TOMHUNG_VOICE_ID;
      if (emotion !== undefined && !isTomhung) {
        throw new Error('VieNeu V3 Turbo style is set by the preset voice');
      }
      const overrides = { ...options, speed: speed ?? options?.speed };
      let delivery = speechOptionsSchema.parse(overrides);
      // The manifest supplies the preset name separately from the explainer's delivery defaults.
      if (isTomhung || voiceId === EXPLAINER_VOICE_ID || preset === undefined) {
        const voices = await (registry ??= loadAudioRegistry(root));
        if (isTomhung || voices.voices.some((voice) => voice.id === voiceId && voice.provider === VIENEU_MODEL && voice.language === 'vi')) {
          const registered = resolveVoice(voices, voiceId, normalizedText, voiceOptionsSchema.parse({ ...overrides, emotion }));
          if (isTomhung && preset !== undefined && preset !== registered.input.voiceId) {
            throw new Error('TomHưng synthesis requires the locked voice preset');
          }
          preset ??= registered.input.voiceId;
          delivery = registered.options;
        }
      }
      preset ??= voiceId;
      const pronunciation = Object.entries(delivery.pronunciationMap ?? {}).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
      const spoken = preparePronunciation(normalizedText, Object.fromEntries(pronunciation)).spoken;
      const speech = {
        voiceId: preset, text: spoken,
        ...speechTimingOptions(delivery),
      };
      const changed = preset !== voiceId || pronunciation.length > 0 || Object.keys(speech).length > 2;
      // Older speech workers split decimal commas into separate synthesis calls.
      const decimalComma = speech.punctuationPauses?.commaMs !== undefined && /\p{Nd}[,，]\p{Nd}/u.test(spoken);
      const inputs = {
        normalizedText, voiceId, model, speed: delivery.speed ?? 1, backend, sdk: '3.8.7',
        revision: VIENEU_MODEL_FINGERPRINT, adapter: decimalComma ? 4 : changed ? 3 : 2,
        ...(changed ? { speech, pronunciation } : {}),
      };
      const paramsHash = hash(JSON.stringify(inputs));
      const cached = await readCache(namespace, paramsHash);
      const payload = cached?.payload as { wavHash?: string; metadata?: unknown } | undefined;
      if (payload?.wavHash && /^[0-9a-f]{64}$/.test(payload.wavHash)) {
        const wav = await fs.readFile(cachePath(namespace, `${payload.wavHash}.wav`)).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') throw error;
          return undefined;
        });
        const metadata = metadataSchema.safeParse(payload.metadata);
        if (wav && hash(wav) === payload.wavHash && metadata.success) {
          await writeAtomic(outPath, wav);
          return { audioPath: outPath, paramsHash, ...metadata.data, cacheStatus: 'hit' };
        }
      }

      const temp = await temporaryAudioDir();
      try {
        const audioPath = path.join(temp, 'voice.wav');
        const metadata = metadataSchema.parse(await worker({ ...speech, backend, audioPath }));
        const wav = await fs.readFile(audioPath);
        const wavHash = hash(wav);
        const artifact = cachePath(namespace, `${wavHash}.wav`);
        await writeAtomic(artifact, wav);
        await writeCache(namespace, paramsHash, inputs, { wavHash, metadata }, [artifact]);
        await writeAtomic(outPath, wav);
        return { audioPath: outPath, paramsHash, ...metadata, cacheStatus: 'miss' };
      } finally {
        await fs.rm(temp, { recursive: true, force: true });
      }
    },
  };
}
