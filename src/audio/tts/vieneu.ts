import fs from 'node:fs/promises';
import path from 'node:path';
import { VoUtteranceSchema } from '../../../contracts/audio.schema.ts';
import { cachePath, hash, localWorker, normalizeText, readCache, temporaryAudioDir, writeAtomic, writeCache } from '../local-runtime.ts';
import type { TtsProvider } from './provider.ts';

export const VIENEU_MODEL = 'vieneu-v3-turbo';
export const DEFAULT_VOICE = 'Hải Đăng';
export type TtsBackend = 'onnx' | 'cuda';
const namespace = 'audio-tts';
const metadataSchema = VoUtteranceSchema.pick({ durationMs: true, sampleRate: true }).required();

export function vieneuProvider(backend: TtsBackend = 'onnx'): TtsProvider {
  return {
    id: `vieneu-${backend}`,
    model: VIENEU_MODEL,
    async synthesize({ text, voiceId, model, speed = 1, emotion, outPath }) {
      const normalizedText = normalizeText(text);
      if (!normalizedText || !voiceId.trim() || model !== VIENEU_MODEL) throw new Error('Invalid VieNeu synthesis request');
      if (speed !== 1 || emotion !== undefined) throw new Error('This VieNeu adapter supports native speed and preset voice style');
      const inputs = {
        normalizedText, voiceId, model, speed, backend, sdk: '3.8.7',
        revision: 'b5daee790bf7f94da74232259b4d8388dd2b80a7', adapter: 2,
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
          return { audioPath: outPath, paramsHash, ...metadata.data };
        }
      }

      const temp = await temporaryAudioDir();
      try {
        const audioPath = path.join(temp, 'voice.wav');
        const metadata = metadataSchema.parse(await localWorker('tts', { text: normalizedText, voiceId, backend, audioPath }));
        const wav = await fs.readFile(audioPath);
        const wavHash = hash(wav);
        const artifact = cachePath(namespace, `${wavHash}.wav`);
        await writeAtomic(artifact, wav);
        await writeCache(namespace, paramsHash, inputs, { wavHash, metadata }, [artifact]);
        await writeAtomic(outPath, wav);
        return { audioPath: outPath, paramsHash, ...metadata };
      } finally {
        await fs.rm(temp, { recursive: true, force: true });
      }
    },
  };
}
