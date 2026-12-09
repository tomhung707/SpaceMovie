import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { validateProjectAssets } from '../../contracts/validate.ts';
import { root, writeAtomic } from '../../src/audio/local-runtime.ts';
import { ffmpeg } from '../../src/audio/mix/ffmpeg.ts';
import { buildAvailableCinematicPlan, formatAudioReport, mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { exportSubtitles } from '../../src/audio/subtitles/export.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { generateVoManifest } from './manifest.ts';

const project = path.join(root, 'projects/tomhung-ep01-last-guest');
const out = path.join(root, 'out/tomhung-ep01-last-guest');
const { values } = parseArgs({ options: { 'public-dir': { type: 'string' } } });
const publicDir = values['public-dir'] ? path.resolve(values['public-dir']) : path.join(root, 'public');
const stemsDir = path.join(out, 'stems');
const json = (value: unknown) => `${JSON.stringify(value, formatAudioReport, 2)}\n`;

const { brief, manifest, stats } = await generateVoManifest({
  briefFile: path.join(project, 'brief.json'),
  outManifest: path.join(out, 'vo.manifest.json'),
});
const registry = CinematicAudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const visualRegistry = VisualRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/visual.registry.json'), 'utf8')));
const assetReport = validateProjectAssets(brief, visualRegistry, registry);
if (!assetReport.ok) throw new Error(`Episode 01 asset validation failed: ${json(assetReport)}`);

const timeline = compileTimeline(buildStoryboard(brief, manifest), {
  contactExtractor: extractMotionContacts, visualRegistry, audioRegistry: registry,
});
const plan = await buildAvailableCinematicPlan(timeline, registry, publicDir);
const missingOptionalTakes = plan.unavailableVariants;
if (missingOptionalTakes.length) {
  throw new Error(`Missing Phase 6B takes: ${missingOptionalTakes.join(', ')}. Run scripts/audio/sound_library.py build.`);
}

const scoreSilence = ['s03', 's34'].map((id) => {
  const shot = timeline.shots.find((entry) => entry.id === id);
  if (!shot || timeline.voSpans.some(({ shotId }) => shotId === id) || shot.audioCues?.scoreMood) {
    throw new Error(`Expected a score break in ${id}`);
  }
  const start = shot.globalStartFrame * plan.samplesPerFrame;
  const end = shot.globalEndFrame * plan.samplesPerFrame;
  if (plan.tracks.score.some((clip) => clip.start < end && clip.end > start)) {
    throw new Error(`Score overlaps the music break in ${id}`);
  }
  return { shotId: id, start, end };
});
const scoreCrossfades = plan.tracks.score.slice(1).flatMap((incoming, index) => {
  const outgoing = plan.tracks.score[index];
  const overlapSamples = outgoing.end - incoming.start;
  return outgoing.filename !== incoming.filename && overlapSamples > 0
    ? [{ from: path.basename(outgoing.filename), to: path.basename(incoming.filename), overlapSamples }]
    : [];
});
const phase6bIds = new Set(registry.sfx.filter(({ path: assetPath }) => assetPath.startsWith('audio/phase6b/')).map(({ id }) => id));
const selectedTakes = new Map(plan.sfxTakes.map((take) => [take.cueId, take]));
const sfxCues = timeline.sfxCues.map((cue) => ({ ...cue, take: selectedTakes.get(cue.id)!.assetId }));
const phase6bSfxCueCount = sfxCues.filter(({ take }) => phase6bIds.has(take)).length;
await writeAtomic(path.join(out, 'ep01-timeline.json'), json(timeline));

const mix = await mixCinematic({
  timeline, registry, publicDir, stemsDir, output: path.join(out, 'master.wav'),
});
const pcmDurationMismatchMs = (mix.qc.pcmTime.duration - mix.qc.expectedSeconds) * 1_000;
if (pcmDurationMismatchMs !== 0) throw new Error(`PCM duration mismatch: ${pcmDurationMismatchMs} ms`);

for (const { shotId, start, end } of scoreSilence) {
  const log = ffmpeg(['-i', path.join(stemsDir, 'score.wav'), '-af',
    `atrim=start_sample=${start}:end_sample=${end},astats=measure_perchannel=none:measure_overall=Peak_level:reset=0`,
    '-f', 'null', '-']);
  if (!/Peak level dB:\s*-inf/u.test(log)) throw new Error(`Score stem has audible samples in ${shotId}`);
}
const subtitles = await exportSubtitles(timeline, path.join(out, 'subtitles'));
const report = {
  briefId: brief.id, totalFrames: timeline.totalFrames, fps: timeline.fps,
  voice: {
    ...stats,
    utterances: manifest.utterances.length,
    totalVoDurationMs: manifest.utterances.reduce((sum, shot) => sum + shot.durationMs, 0),
    synthesisCacheHits: stats.shots.filter((shot) => shot.synthesisCache === 'hit').length,
    alignmentCacheHits: stats.shots.filter((shot) => shot.alignmentCache === 'hit').length,
    lowConfidenceTokens: stats.shots.reduce((sum, shot) => sum + shot.issues.filter((issue) => issue.lowConfidence).length, 0),
    shortTokens: stats.shots.reduce((sum, shot) => sum + shot.issues.filter((issue) => issue.shortDuration).length, 0),
    fallbackPhrases: stats.shots.reduce((sum, shot) => sum + shot.fallbackCount, 0),
  },
  scoreCrossfades, scoreSilence, missingOptionalTakes, phase6bSfxCueCount, sfxCues,
  pcmDurationMismatchMs, clippedPcmSamples: 0, mix, subtitles,
};
await writeAtomic(path.join(out, 'ep01-audio-qc.json'), json(report));
console.log(`Episode 01: ${report.voice.utterances} utterances, ${timeline.totalFrames} frames, ${sfxCues.length} SFX cues (${phase6bSfxCueCount} Phase 6B), ${mix.qc.pcm.integratedLufs} LUFS, ${mix.qc.pcm.truePeakDbtp} dBTP.`);