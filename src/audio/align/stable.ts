import fs from 'node:fs/promises';
import path from 'node:path';
import { RemotionCaptionSchema, type RemotionCaption } from '../../../contracts/audio.schema.ts';
import { hash, localWorker, normalizeText, readCache, root, temporaryAudioDir, writeCache } from '../local-runtime.ts';
import type { ForcedAligner } from '../tts/provider.ts';

export type AlignmentCandidate = 'faster-base' | 'whisper-base';
const namespace = 'audio-align';
const captionSchema = RemotionCaptionSchema.array().min(1);

export function stableAligner(candidate: AlignmentCandidate = 'faster-base'): ForcedAligner {
  const id = `stable-ts-${candidate}`;
  return {
    id,
    async align({ audioPath, text, language }) {
      const normalizedText = normalizeText(text);
      if (!normalizedText || language !== 'vi') throw new Error('Vietnamese alignment requires a transcript');
      const wav = await fs.readFile(audioPath);
      const inputs = { wavHash: hash(wav), normalizedText, id, version: '2.19.1/2', language };
      const key = hash(JSON.stringify(inputs));
      const cached = captionSchema.safeParse((await readCache(namespace, key))?.payload);
      if (cached.success && isOrdered(cached.data)) return cached.data;

      const temp = await temporaryAudioDir();
      try {
        const snapshot = path.join(temp, 'alignment.wav');
        await fs.writeFile(snapshot, wav);
        const modelCache = path.join(root, '.cache', 'speech-models');
        const captions = captionSchema.parse(await localWorker('align', {
          audioPath: snapshot, text: normalizedText, candidate, modelCache,
        }));
        if (!isOrdered(captions)) throw new Error('Invalid karaoke timing sequence');
        await writeCache(namespace, key, inputs, captions);
        return captions;
      } finally {
        await fs.rm(temp, { recursive: true, force: true });
      }
    },
  };
}

function isOrdered(captions: RemotionCaption[]) {
  let previousEnd = 0;
  for (const caption of captions) {
    if (caption.startMs < previousEnd || caption.timestampMs !== caption.startMs) return false;
    previousEnd = caption.endMs;
  }
  return true;
}
