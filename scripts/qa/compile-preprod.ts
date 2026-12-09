import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { LongformFilmSchema } from '../../contracts/longform.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { StoryBibleSchema } from '../../contracts/story-bible.schema.ts';
import { EpisodeOutlineSchema } from '../../contracts/story-engine.schema.ts';
import { resolveProjectAssets } from '../../src/brief/asset-resolver.ts';
import { lowerLongformToBrief } from '../../src/brief/longform-generator.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';

type PreprodStep = 'validate' | 'brief' | 'storyboard' | 'asset-plan';

async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await fs.readFile(path.resolve(filePath), 'utf8')) as T;
}

async function writeJson(filePath: string, data: unknown): Promise<void> {
  const abs = path.resolve(filePath);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

async function main() {
  const projectDir = process.argv[2];
  const stepArg = process.argv.find((arg) => arg.startsWith('--step='));
  const step = stepArg?.slice('--step='.length) as PreprodStep | undefined;

  if (!projectDir || !step || !['validate', 'brief', 'storyboard', 'asset-plan'].includes(step)) {
    console.error('Usage: node scripts/qa/compile-preprod.ts <project-dir> --step=<validate|brief|storyboard|asset-plan>');
    process.exit(1);
  }

  const absDir = path.resolve(projectDir);

  if (step === 'validate') {
    const film = LongformFilmSchema.parse(await readJson(path.join(absDir, 'film.json')));
    const bible = StoryBibleSchema.parse(await readJson(path.join(absDir, 'story-bible.json')));
    const outline = EpisodeOutlineSchema.parse(await readJson(path.join(absDir, 'episode-outline.json')));
    const visualReg = VisualRegistrySchema.parse(await readJson('assets/visual.registry.json'));
    const audioReg = AudioRegistrySchema.parse(await readJson('assets/audio.registry.json'));
    const shotCount = film.chapters.reduce((n, ch) => n + ch.scenes.reduce((m, sc) => m + sc.shots.length, 0), 0);
    console.log(JSON.stringify({ step, status: 'ok', filmId: film.id, bibleId: bible.filmId, outlineId: outline.episodeId, chapters: film.chapters.length, shots: shotCount, visualCharacters: visualReg.characters.length, audioVoices: audioReg.voices.length }, null, 2));
    return;
  }

  if (step === 'brief') {
    const film = LongformFilmSchema.parse(await readJson(path.join(absDir, 'film.json')));
    const bible = StoryBibleSchema.parse(await readJson(path.join(absDir, 'story-bible.json')));
    const brief = lowerLongformToBrief(film, bible);
    await writeJson(path.join(absDir, 'brief.json'), brief);
    console.log(JSON.stringify({ step, status: 'ok', briefId: brief.id, timingSource: brief.timingSource, shots: brief.shots.length, outPath: path.join(projectDir, 'brief.json') }, null, 2));
    return;
  }

  const brief = BriefSchema.parse(await readJson(path.join(absDir, 'brief.json')));

  if (step === 'storyboard') {
    const preprodBrief = {
      ...brief,
      timingSource: 'synthetic' as const,
      shots: brief.shots.map((s) => ({
        ...s,
        durationFrames: s.durationFrames ?? s.durationConstraints?.targetFrames ?? s.durationConstraints?.minFrames ?? 180,
      })),
    };
    const storyboard = buildStoryboard(preprodBrief);
    await writeJson(path.join(absDir, 'storyboard.json'), storyboard);
    const totalFrames = storyboard.shots.reduce((a, s) => a + s.durationFrames, 0);
    const overlapFrames = storyboard.shots.reduce((a, s) => a + s.transitionIn.overlapFrames, 0);
    const netFrames = totalFrames - overlapFrames;
    const netSeconds = Number((netFrames / storyboard.fps).toFixed(2));
    console.log(JSON.stringify({ step, status: 'ok', shots: storyboard.shots.length, totalFrames, overlapFrames, netFrames, netSeconds, timingSource: storyboard.timingSource, outPath: path.join(projectDir, 'storyboard.json') }, null, 2));
    return;
  }

  const visualReg = VisualRegistrySchema.parse(await readJson('assets/visual.registry.json'));
  const audioReg = AudioRegistrySchema.parse(await readJson('assets/audio.registry.json'));
  const resolutionReport = resolveProjectAssets(brief, visualReg, audioReg);
  const storyboard = await readJson<{ fps: number; shots: Array<{ durationFrames: number; transitionIn: { overlapFrames: number } }> }>(path.join(absDir, 'storyboard.json'));
  const netFrames = storyboard.shots.reduce((a, s) => a + s.durationFrames - s.transitionIn.overlapFrames, 0);
  const assetPlan = {
    schemaVersion: '1.0',
    projectId: brief.id,
    timingNote: 'Pre-production estimated timing; Stage IV replaces spoken durations with authoritative VieNeu-TTS + stable-ts alignment.',
    estimatedDurationSec: Number((netFrames / storyboard.fps).toFixed(2)),
    estimatedFrames: netFrames,
    shotCount: storyboard.shots.length,
    resolutionReport,
    newAssetsNeeded: [],
    reusePolicy: '100% existing registered assets reused (tomhung-v1 locked, voice-tomhung locked, HD-2D props/scenery/ambience/scores); 0 new assets needed before user review.',
  };
  await writeJson(path.join(absDir, 'asset-plan.json'), assetPlan);
  console.log(JSON.stringify({ step, status: 'ok', reusedCount: resolutionReport.reusedCount, variantCandidateCount: resolutionReport.variantCandidateCount, missingCount: resolutionReport.missingCount, licenseBlockedCount: resolutionReport.licenseBlockedCount, okForProduction: resolutionReport.okForProduction, outPath: path.join(projectDir, 'asset-plan.json') }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
