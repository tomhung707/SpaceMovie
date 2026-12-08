import fs from 'node:fs/promises';
import path from 'node:path';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { stableAligner } from '../../src/audio/align/stable.ts';
import { hash, normalizeText, root, temporaryAudioDir, writeAtomic } from '../../src/audio/local-runtime.ts';
import { DEFAULT_VOICE, VIENEU_MODEL, vieneuProvider } from '../../src/audio/tts/vieneu.ts';

const [briefFile, backend = 'onnx', candidate = 'faster-base'] = process.argv.slice(2);
if (!briefFile || !['onnx', 'cuda'].includes(backend) || !['faster-base', 'whisper-base'].includes(candidate)) {
  throw new Error('Usage: node scripts/audio/manifest.ts <brief.json> [onnx|cuda] [faster-base|whisper-base]');
}
const inputBrief = await fs.readFile(briefFile, 'utf8');
const brief = BriefSchema.parse(JSON.parse(inputBrief));
if (brief.timingSource !== 'aligned-vo') throw new Error('The brief must opt into aligned-vo timing');
const registry = AudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const voices = new Set(registry.voices.filter((voice) => voice.provider === VIENEU_MODEL && voice.language === 'vi').map((voice) => voice.id));
for (const shot of brief.shots) {
  if (!normalizeText(shot.dialogueText ?? '')) throw new Error(`Shot ${shot.id} requires dialogueText`);
  if (!voices.has(shot.voiceId ?? DEFAULT_VOICE)) throw new Error(`Shot ${shot.id} requires a registered VieNeu voice`);
}

const tts = vieneuProvider(backend === 'cuda' ? 'cuda' : 'onnx');
const aligner = stableAligner(candidate === 'whisper-base' ? 'whisper-base' : 'faster-base');
const temp = await temporaryAudioDir();
const utterances = [];
const audioHashes = [];
try {
  for (const shot of brief.shots) {
    const text = shot.dialogueText!;
    const normalizedText = normalizeText(text);
    const voiceId = shot.voiceId ?? DEFAULT_VOICE;
    const outPath = path.join(temp, 'shot.wav');
    const { durationMs, sampleRate, paramsHash } = await tts.synthesize({
      shotId: shot.id, text, voiceId, model: VIENEU_MODEL, outPath,
    });
    const captions = await aligner.align({ audioPath: outPath, text: normalizedText, language: 'vi' });
    if (captions.at(-1)!.endMs > durationMs) throw new Error(`Caption outside WAV in shot ${shot.id}`);
    const wav = await fs.readFile(outPath);
    const wavHash = hash(wav);
    const audioPath = `audio/vo/${wavHash}.wav`;
    await writeAtomic(path.join(root, 'public', audioPath), wav);
    audioHashes.push(wavHash);
    utterances.push({
      shotId: shot.id, text, normalizedText, voiceId, model: VIENEU_MODEL, paramsHash,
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
  await writeAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(manifestPath);
} finally {
  await fs.rm(temp, { recursive: true, force: true });
}
