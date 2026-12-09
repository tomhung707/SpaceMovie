import path from 'node:path';
import { parseArgs } from 'node:util';
import { writeAtomic } from '../../src/audio/local-runtime.ts';
import { masterSampleRate, publicAudioPath } from '../../src/audio/mix/cinematic.ts';
import { mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { episodeOut, prepareEpisodeAudio, requireExactMaster } from './ep01.ts';

const speakers: Record<string, string> = {
  narrator: 'Người dẫn chuyện',
  'tomhung-v1': 'TomHưng',
  gatekeeper: 'Ông Tám',
  villager: 'Anh Thư',
};

function timestamp(ms: number) {
  const tenths = Math.round(ms / 100);
  const minutes = String(Math.floor(tenths / 600)).padStart(2, '0');
  const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  return `[${minutes}:${seconds}.${tenths % 10}]`;
}

function transcript({ brief, manifest, timeline, registry, plan, publicDir, scoreSilence }: Awaited<ReturnType<typeof prepareEpisodeAudio>>) {
  const notes: { ms: number; text: string }[] = [];
  const atFrame = (frame: number) => frame * 1_000 / timeline.fps;
  const atSample = (sample: number) => sample * 1_000 / masterSampleRate;
  let previousFlashback: string | undefined;
  for (const shot of timeline.shots) {
    const grade = shot.editing?.visualGrade;
    const flashback = grade?.startsWith('flashback-') ? grade : undefined;
    if (flashback === previousFlashback) continue;
    const ms = atFrame(shot.globalStartFrame);
    if (previousFlashback) notes.push({ ms, text: '**Kết thúc hồi tưởng**' });
    if (flashback) notes.push({ ms, text: '**Bắt đầu hồi tưởng**' });
    previousFlashback = flashback;
  }
  if (previousFlashback) notes.push({ ms: atFrame(timeline.totalFrames), text: '**Kết thúc hồi tưởng**' });

  const scoreNames = new Map(registry.bgm.map((asset) => [publicAudioPath(publicDir, asset.path), asset.id]));
  for (const clip of plan.tracks.score) {
    notes.push({ ms: atSample(clip.start), text: `*Nhạc nền — ${scoreNames.get(clip.filename)}*` });
  }
  for (const { start } of scoreSilence) notes.push({ ms: atSample(start), text: '*Ngắt nhạc nền*' });
  const knockNames = new Map([
    ['object-place', 'tiếng gõ cửa'],
    ['lantern-frame-tap', 'tiếng gõ đáp từ cửa sổ sau'],
  ]);
  for (const cue of timeline.sfxCues) {
    if (cue.source !== 'manual-brief') continue;
    const knock = cue.shotId === 's03' ? knockNames.get(cue.sfxAssetId) : undefined;
    const name = knock ?? cue.sfxAssetId.replaceAll('-', ' ');
    notes.push({ ms: atFrame(cue.globalFrame), text: `*Âm thanh — ${name}*` });
  }

  const utterances = new Map(manifest.utterances.map((utterance) => [utterance.shotId, utterance]));
  for (const span of timeline.voSpans) {
    const utterance = utterances.get(span.shotId)!;
    const firstWord = Math.min(...utterance.captions.map(({ startMs }) => startMs));
    const ms = atFrame(span.globalStartFrame) + Math.max(0, firstWord - (span.sourceStartMs ?? 0));
    const speaker = utterance.speakerId ?? utterance.voiceId;
    notes.push({ ms, text: `**${speakers[speaker] ?? speaker}** — ${utterance.text}` });
  }

  notes.sort((a, b) => a.ms - b.ms);
  const lines = notes.map(({ ms, text }) => `- ${timestamp(ms)} ${text}`);
  return `# ${brief.title}\n\n${lines.join('\n')}\n`;
}

const { values } = parseArgs({ options: { 'public-dir': { type: 'string' } } });
const episode = await prepareEpisodeAudio(values['public-dir'] && path.resolve(values['public-dir']));
const { timeline, registry, publicDir, plan } = episode;
const mix = await mixCinematic({
  timeline, registry, publicDir,
  output: path.join(episodeOut, 'radio-play-v2.wav'),
  encodedOutput: path.join(episodeOut, 'radio-play-v2.m4a'),
});
const exact = requireExactMaster(mix, plan.totalSamples);
await writeAtomic(path.join(episodeOut, 'radio-play-transcript.md'), transcript(episode));
console.log(`Radio play: ${timeline.totalFrames} frames, PCM ${mix.qc.pcm.integratedLufs} LUFS / ${mix.qc.pcm.truePeakDbtp} dBTP, AAC ${mix.qc.aac.integratedLufs} LUFS / ${mix.qc.aac.truePeakDbtp} dBTP, ${exact.clippedPcmSamples} clipped PCM samples, ${exact.pcmDurationMismatchMs}/${exact.aacDurationMismatchMs} ms PCM/AAC duration mismatch.`);
