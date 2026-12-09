import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { RemotionCaptionSchema } from '../../contracts/audio.schema.ts';
import { hash, localWorker, root } from '../../src/audio/local-runtime.ts';

const [corpus = 'out/audio-real', candidate = 'faster-base'] = process.argv.slice(2);
if (!['faster-base', 'whisper-base'].includes(candidate)) throw new Error('Unknown Stable-ts backend');
const fixture = z.array(z.object({
  file: z.string(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  text: z.string(),
  anchors: z.array(z.tuple([z.number().int().nonnegative(), z.enum(['start', 'end']), z.number().int().nonnegative()])).min(1),
})).min(1);
const samples = fixture.parse(JSON.parse(await fs.readFile(new URL('phase4-alignment-anchors.json', import.meta.url), 'utf8')));
const plain = (text: string) => text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
function statistics(errors: number[]) {
  const sorted = [...errors].sort((a, b) => a - b);
  const middle = (sorted.length - 1) / 2;
  return {
    count: sorted.length,
    maeMs: Number((sorted.reduce((sum, x) => sum + x, 0) / sorted.length).toFixed(2)),
    medianMs: (sorted[Math.floor(middle)] + sorted[Math.ceil(middle)]) / 2,
    maxMs: sorted.at(-1),
  };
}

const rows = [];
for (const sample of samples) {
  const audioPath = path.resolve(corpus, sample.file);
  if (hash(await fs.readFile(audioPath)) !== sample.sha256) throw new Error(`Fixture audio hash mismatch: ${sample.file}`);
  const captions = RemotionCaptionSchema.array().parse(await localWorker('align', {
    audioPath, text: sample.text, candidate, modelCache: path.join(root, '.cache', 'speech-models'),
  }));
  const syllables = sample.text.split(/\s+/u);
  if (captions.length !== syllables.length || captions.some((caption, i) => plain(caption.text) !== plain(syllables[i]))) {
    throw new Error(`Syllable indexing differs from the reference for ${sample.file}`);
  }
  const anchors = sample.anchors.map(([index, edge, referenceMs]) => {
    const token = captions[index];
    if (!token) throw new Error(`Unknown anchor syllable index ${index} in ${sample.file}`);
    const measuredMs = edge === 'start' ? token.startMs : token.endMs;
    return { syllable: syllables[index], edge, referenceMs, measuredMs, errorMs: Math.abs(referenceMs - measuredMs) };
  });
  rows.push({ file: sample.file, ...statistics(anchors.map((anchor) => anchor.errorMs)), anchors });
}
console.log(JSON.stringify({
  candidate,
  ...statistics(rows.flatMap((sample) => sample.anchors.map((anchor) => anchor.errorMs))),
  samples: rows,
}, null, 2));
