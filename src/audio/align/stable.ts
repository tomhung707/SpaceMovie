import fs from 'node:fs/promises';
import path from 'node:path';
import { RemotionCaptionSchema, type RemotionCaption } from '../../../contracts/audio.schema.ts';
import { hash, localWorker, normalizeText, readCache, root, temporaryAudioDir, writeCache } from '../local-runtime.ts';
import type { ForcedAligner } from '../tts/provider.ts';

export type AlignmentCandidate = 'faster-base' | 'whisper-base';
const namespace = 'audio-align';
const captionSchema = RemotionCaptionSchema.array().min(1);

export function stableAligner(candidate: AlignmentCandidate = 'faster-base') {
  const id = `stable-ts-${candidate}`;
  async function alignWithMetadata({ audioPath, text, language }: Parameters<ForcedAligner['align']>[0]) {
    const normalizedText = normalizeText(text);
    if (!normalizedText || language !== 'vi') throw new Error('Vietnamese alignment requires a transcript');
    const wav = await fs.readFile(audioPath);
    const inputs = { wavHash: hash(wav), normalizedText, id, version: '2.19.1/3', language };
    const key = hash(JSON.stringify(inputs));
    const cached = captionSchema.safeParse((await readCache(namespace, key))?.payload);
    if (cached.success && isOrdered(cached.data)) return { captions: cached.data, cacheStatus: 'hit' as const };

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
      return { captions, cacheStatus: 'miss' as const };
    } finally {
      await fs.rm(temp, { recursive: true, force: true });
    }
  }

  return {
    id,
    alignWithMetadata,
    async align(input: Parameters<ForcedAligner['align']>[0]) {
      return (await alignWithMetadata(input)).captions;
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
