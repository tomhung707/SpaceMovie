import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { validateProjectAssets } from '../../contracts/validate.ts';
import { fitSpokenShotWindows, measureVoSilence, validateSmartEditTimeline } from '../../src/audio/editing/smart-edit.ts';
import { root, writeAtomic } from '../../src/audio/local-runtime.ts';
import { masterSampleRate } from '../../src/audio/mix/cinematic.ts';
import { ffmpeg } from '../../src/audio/mix/ffmpeg.ts';
import { buildAvailableCinematicPlan, formatAudioReport, mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { exportSubtitles } from '../../src/audio/subtitles/export.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { generateVoManifest } from './manifest.ts';

export const episodeOut = path.join(root, 'out/tomhung-ep01-last-guest');
const json = (value: unknown) => `${JSON.stringify(value, formatAudioReport, 2)}\n`;

export async function prepareEpisodeAudio(publicDir = path.join(root, 'public')) {
  process.env.HF_HUB_OFFLINE = '1';
  const project = path.join(root, 'projects/tomhung-ep01-last-guest');
  const { brief, manifest, stats } = await generateVoManifest({
    briefFile: path.join(project, 'brief.json'),
    settingsFile: path.join(project, 'speech-settings.json'),
    outManifest: path.join(episodeOut, 'vo.manifest.json'),
  });
  const registry = CinematicAudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
  const visualRegistry = VisualRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/visual.registry.json'), 'utf8')));
  const assetReport = validateProjectAssets(brief, visualRegistry, registry);
  if (!assetReport.ok) throw new Error(`Episode 01 asset validation failed: ${json(assetReport)}`);

  const originalStoryboard = buildStoryboard(brief, manifest);
  const storyboard = fitSpokenShotWindows(originalStoryboard);
  const durationAdjustments = storyboard.shots.flatMap(({ id, durationFrames }, i) => {
    const originalFrames = originalStoryboard.shots[i].durationFrames;
    return durationFrames === originalFrames ? [] : [{ shotId: id, originalFrames, durationFrames }];
  });
  const timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts, visualRegistry, audioRegistry: registry,
  });
  validateSmartEditTimeline(storyboard, timeline);
  const plan = await buildAvailableCinematicPlan(timeline, registry, publicDir);
  if (plan.unavailableVariants.length) {
    throw new Error(`Missing Phase 6B takes: ${plan.unavailableVariants.join(', ')}. Run scripts/audio/sound_library.py build.`);
  }

  const scoreSilence = brief.shots.filter((shot) => shot.silent && shot.audioCues?.ambience && !shot.audioCues.scoreMood)
    .map(({ id }) => {
      const shot = timeline.shots.find((entry) => entry.id === id)!;
      const start = shot.globalStartFrame * plan.samplesPerFrame;
      const end = shot.globalEndFrame * plan.samplesPerFrame;
      if (plan.tracks.score.some((clip) => clip.start < end && clip.end > start)) {
        throw new Error(`Score overlaps the music break in ${id}`);
      }
      return { shotId: id, start, end };
    });
  return { brief, manifest, stats, timeline, registry, publicDir, plan, scoreSilence, durationAdjustments };
}

export function requireExactMaster(
  { qc }: Awaited<ReturnType<typeof mixCinematic>>,
  expectedSamples: number,
) {
  const pcmDurationMismatchMs = (Math.round(qc.pcmTime.duration * masterSampleRate) - expectedSamples) * 1_000 / masterSampleRate;
  const aacDurationMismatchMs = (Math.round(qc.aacTime.duration * masterSampleRate) - expectedSamples) * 1_000 / masterSampleRate;
  if (!qc.pass || pcmDurationMismatchMs !== 0 || aacDurationMismatchMs !== 0) {
    throw new Error(`Episode master QC failed with PCM/AAC duration differences of ${pcmDurationMismatchMs}/${aacDurationMismatchMs} ms`);
  }
  return { pcmDurationMismatchMs, aacDurationMismatchMs, clippedPcmSamples: 0 };
}

if (import.meta.main) {
  const { values } = parseArgs({ options: { 'public-dir': { type: 'string' } } });
  await buildEpisode(values['public-dir'] && path.resolve(values['public-dir']));
}

async function buildEpisode(publicDir?: string) {
  const { brief, manifest, stats, timeline, registry, publicDir: audioRoot, plan, scoreSilence, durationAdjustments } = await prepareEpisodeAudio(publicDir);
  const stemsDir = path.join(episodeOut, 'stems');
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
  const mix = await mixCinematic({
    timeline, registry, publicDir: audioRoot, stemsDir, output: path.join(episodeOut, 'master.wav'),
  });
  const exact = requireExactMaster(mix, plan.totalSamples);

  for (const { shotId, start, end } of scoreSilence) {
    const log = ffmpeg(['-i', path.join(stemsDir, 'score.wav'), '-af',
      `atrim=start_sample=${start}:end_sample=${end},astats=measure_perchannel=none:measure_overall=Peak_level:reset=0`,
      '-f', 'null', '-']);
    if (!/Peak level dB:\s*-inf/u.test(log)) throw new Error(`Score stem has audible samples in ${shotId}`);
  }
  const subtitles = await exportSubtitles(timeline, path.join(episodeOut, 'subtitles'));
  const editByShot = new Map(brief.shots.map(({ id, editing }) => [id, editing]));
  const utteranceByShot = new Map(manifest.utterances.map((utterance) => [utterance.shotId, utterance]));
  const smartEditing = timeline.voSpans.map((span) => {
    const utterance = utteranceByShot.get(span.shotId)!;
    const editing = editByShot.get(span.shotId);
    return {
      shotId: span.shotId,
      ...measureVoSilence(utterance, editing),
      trimmedSilenceMs: (span.sourceStartMs ?? 0) + utterance.durationMs - (span.sourceEndMs ?? utterance.durationMs),
    };
  });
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
    smartEditing: {
      durationAdjustments,
      trimmedSilenceMs: smartEditing.reduce((sum, shot) => sum + shot.trimmedSilenceMs, 0),
      utterances: smartEditing,
    },
    scoreCrossfades, scoreSilence, missingOptionalTakes: plan.unavailableVariants, phase6bSfxCueCount, sfxCues,
    ...exact, mix, subtitles,
  };
  await writeAtomic(path.join(episodeOut, 'ep01-timeline.json'), json(timeline));
  await writeAtomic(path.join(episodeOut, 'ep01-audio-qc.json'), json(report));
  console.log(`Episode 01: ${report.voice.utterances} utterances, ${timeline.totalFrames} frames, ${sfxCues.length} SFX cues (${phase6bSfxCueCount} Phase 6B), ${mix.qc.pcm.integratedLufs} LUFS, ${mix.qc.pcm.truePeakDbtp} dBTP.`);
}
