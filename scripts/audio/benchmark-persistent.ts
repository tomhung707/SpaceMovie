import fs from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { hash, localWorker, root, temporaryAudioDir } from '../../src/audio/local-runtime.ts';
import { startSpeechWorker } from '../../src/audio/tts/worker.ts';
import { loadAudioRegistry, resolveVoice, type SpeechOptions } from '../../src/audio/tts/voices.ts';

const [backend = 'onnx', repeatsArg = '2'] = process.argv.slice(2);
const repeats = Number(repeatsArg);
if (!['onnx', 'cuda'].includes(backend) || !Number.isInteger(repeats) || repeats < 2) {
  throw new Error('Usage: node scripts/audio/benchmark-persistent.ts [onnx|cuda] [repeats >= 2]');
}

const lines: { voiceId: string; text: string; options?: SpeechOptions }[] = [
  { voiceId: 'Hải Đăng', text: 'Bắt đầu từ một việc nhỏ.' },
  {
    voiceId: 'narrator-vi-cinematic', text: 'Trời đã tối, nhưng đèn ở làng Vọng Nguyệt vẫn sáng.',
    options: { punctuationPauses: { commaMs: 220, sentenceMs: 400 }, pauseAfterMs: 140 },
  },
  {
    voiceId: 'voice-traveler', text: 'Tôi gặp bà Arin ở Đà Nẵng.',
    options: { speed: 1.08, pronunciationMap: { Arin: 'A Rin' } },
  },
  { voiceId: 'voice-gatekeeper', text: 'Đừng mở cổng sau nửa đêm!' },
  { voiceId: 'voice-villager', text: 'Ngọn đèn đâu rồi? Tôi vừa thấy nó ở đây.' },
];

const registry = await loadAudioRegistry(root);
const temp = await temporaryAudioDir();
async function run(mode: 'cold' | 'persistent') {
  const start = performance.now();
  const worker = mode === 'persistent' ? startSpeechWorker() : undefined;
  const rows = [];
  try {
    for (let repeat = 0; repeat < repeats; repeat++) {
      for (const { voiceId, text, options } of lines) {
        const audioPath = path.join(temp, 'sample.wav');
        const { input } = resolveVoice(registry, voiceId, text, options);
        const request = { ...input, audioPath, backend };
        const started = performance.now();
        const metadata = await (worker ? worker.synthesize(request) : localWorker('tts', request));
        rows.push({
          voiceId, repeat, latencyMs: Math.round(performance.now() - started),
          metadata, sha256: hash(await fs.readFile(audioPath)),
        });
      }
    }
  } finally {
    await worker?.close();
  }
  return { totalMs: Math.round(performance.now() - start), rows };
}

try {
  const cold = await run('cold');
  const persistent = await run('persistent');
  const repeatStable = (rows: typeof cold.rows) => rows.every((row, i) => row.sha256 === rows[i % lines.length].sha256);
  const sameWavCount = cold.rows.filter((row, i) => row.sha256 === persistent.rows[i].sha256).length;
  console.log(JSON.stringify({
    backend, offline: process.env.HF_HUB_OFFLINE ?? '1 (worker default)', repeats,
    cold, persistent, sameWavCount, coldRepeatStable: repeatStable(cold.rows),
    persistentRepeatStable: repeatStable(persistent.rows),
    speedup: Number((cold.totalMs / persistent.totalMs).toFixed(2)),
  }, null, 2));
  if (sameWavCount !== cold.rows.length || !repeatStable(cold.rows) || !repeatStable(persistent.rows)) process.exitCode = 1;
} finally {
  await fs.rm(temp, { recursive: true, force: true });
}
