import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { LongformFilmSchema } from '../../contracts/longform.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { StoryBibleSchema } from '../../contracts/story-bible.schema.ts';
import { resolveProjectAssets } from '../../src/brief/asset-resolver.ts';
import { lowerLongformToBrief } from '../../src/brief/longform-generator.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { runCinematicQaReport } from '../../src/qa/qa-runner.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';

async function main() {
  const root = process.cwd();
  const projectDirArg = process.argv[2] ?? 'projects/lantern-village-pilot';
  const projectDir = path.resolve(root, projectDirArg);
  const projectId = path.basename(projectDir);
  const outDir = path.join(root, 'out', projectId);
  const audioMasterOut = path.join(root, 'public', 'audio', projectId, 'master.wav');
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.dirname(audioMasterOut), { recursive: true });

  const visualRegistry = VisualRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
  );

  const bible = StoryBibleSchema.parse(
    JSON.parse(fs.readFileSync(path.join(projectDir, 'story-bible.json'), 'utf8')),
  );
  const film = LongformFilmSchema.parse(
    JSON.parse(fs.readFileSync(path.join(projectDir, 'film.json'), 'utf8')),
  );

  const t0 = performance.now();
  const brief = lowerLongformToBrief(film, bible);
  const briefPath = path.join(projectDir, 'brief.json');
  fs.writeFileSync(briefPath, `${JSON.stringify(brief, null, 2)}\n`, 'utf8');

  const assetResolution = resolveProjectAssets(brief, visualRegistry, audioRegistry);
  fs.writeFileSync(
    path.join(projectDir, 'asset-resolution.json'),
    `${JSON.stringify(assetResolution, null, 2)}\n`,
    'utf8',
  );
  if (!assetResolution.okForProduction) {
    throw new Error(
      `Asset resolution blocked production for ${projectId}: ${JSON.stringify(
        assetResolution.items.filter((i) => i.action !== 'reuse-exact'),
      )}`,
    );
  }

  console.log(`Synthesizing real VieNeu-TTS & aligned VO for ${brief.shots.length} shots...`);
  const tAudioStart = performance.now();
  const speechSettingsPath = path.join(projectDir, 'speech-settings.json');
  const manifestArgs = [
    path.join(root, 'scripts/audio/manifest.ts'),
    briefPath,
    'onnx',
    'faster-base',
    ...(fs.existsSync(speechSettingsPath) ? [speechSettingsPath] : []),
  ];
  execFileSync(process.execPath, manifestArgs, {
    stdio: 'inherit',
    env: { ...process.env, HF_HUB_OFFLINE: '1' },
  });
  const audioSynthWallMs = Math.round(performance.now() - tAudioStart);

  const voManifest = VoManifestSchema.parse(
    JSON.parse(fs.readFileSync(path.join(projectDir, 'vo.manifest.json'), 'utf8')),
  );

  const tCompileStart = performance.now();
  const storyboard = buildStoryboard(brief, voManifest);
  fs.writeFileSync(
    path.join(projectDir, 'storyboard.json'),
    `${JSON.stringify(storyboard, null, 2)}\n`,
    'utf8',
  );

  const timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const timelinePath = path.join(projectDir, 'timeline.json');
  fs.writeFileSync(timelinePath, `${JSON.stringify(timeline, null, 2)}\n`, 'utf8');
  const compileTimeMs = performance.now() - tCompileStart;

  console.log(`Mixing 6-track cinematic master & exporting subtitles...`);
  const tMixStart = performance.now();
  execFileSync(
    process.execPath,
    [
      path.join(root, 'scripts/audio/mix-cinematic.ts'),
      timelinePath,
      audioMasterOut,
      '--stems',
      path.join(outDir, 'stems'),
      '--subtitles',
      path.join(outDir, 'subtitles'),
    ],
    { stdio: 'inherit' },
  );
  const mixWallMs = Math.round(performance.now() - tMixStart);

  const qa = runCinematicQaReport({
    brief,
    storyboard,
    timeline,
    visualRegistry,
    audioRegistry,
    compileTimeMs,
  });
  fs.writeFileSync(
    path.join(outDir, 'qa-report.json'),
    `${JSON.stringify(qa, null, 2)}\n`,
    'utf8',
  );

  const summary = {
    projectId,
    shots: timeline.shots.length,
    totalFrames: timeline.totalFrames,
    totalDurationSec: Number((timeline.totalFrames / timeline.fps).toFixed(2)),
    voUtterances: voManifest.utterances.length,
    sfxCues: timeline.sfxCues.length,
    ambienceSpans: timeline.ambienceSpans?.length ?? 0,
    scoreSpans: timeline.scoreSpans?.length ?? 0,
    qaAutomatedStatus: qa.automatedChecks.overallStatus,
    humanApprovalStatus: qa.humanApproval.status,
    assetReuse: assetResolution.reusedCount,
    audioSynthWallMs,
    mixWallMs,
    totalBuildWallMs: Math.round(performance.now() - t0),
  };
  fs.writeFileSync(
    path.join(outDir, 'build-summary.json'),
    `${JSON.stringify(summary, null, 2)}\n`,
    'utf8',
  );
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
