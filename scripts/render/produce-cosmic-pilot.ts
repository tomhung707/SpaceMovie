import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { resolveProjectAssets } from '../../src/brief/asset-resolver.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import {
  ClaimLedgerSchema,
  runSpaceExplainerQa,
  SourceLedgerSchema,
} from '../../src/qa/space-explainer-qa.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { generateVoManifest } from '../audio/manifest.ts';

async function main() {
  const root = process.cwd();
  const projectArg =
    process.argv.find((a) => a.startsWith('--project='))?.slice('--project='.length) ??
    'projects/cosmic-pilot-sun-vanish';
  const outArg = process.argv.find((a) => a.startsWith('--out='))?.slice('--out='.length);
  const projectDir = path.resolve(root, projectArg);
  const projectId = path.basename(projectDir);
  const outDir = path.resolve(
    root,
    outArg ?? (projectId === 'cosmic-pilot-sun-vanish' ? 'out/cosmic-pilot-short' : `out/${projectId}`),
  );
  const briefPath = path.join(projectDir, 'brief.json');
  const audioMasterWav = path.join(root, 'public/audio', projectId, 'master.wav');
  const audioMasterM4a = path.join(outDir, 'master-audio.m4a');

  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.dirname(audioMasterWav), { recursive: true });

  const visualRegistry = VisualRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
  );
  const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(briefPath, 'utf8')));
  const sourceLedger = SourceLedgerSchema.parse(
    JSON.parse(fs.readFileSync(path.join(projectDir, 'source-ledger.json'), 'utf8')),
  );
  const claimLedger = ClaimLedgerSchema.parse(
    JSON.parse(fs.readFileSync(path.join(projectDir, 'claim-ledger.json'), 'utf8')),
  );

  const assetResolution = resolveProjectAssets(brief, visualRegistry, audioRegistry);
  fs.writeFileSync(
    path.join(projectDir, 'asset-resolution.json'),
    `${JSON.stringify(assetResolution, null, 2)}\n`,
    'utf8',
  );
  if (!assetResolution.okForProduction) {
    throw new Error(
      `Asset resolution blocked production: ${JSON.stringify(
        assetResolution.items.filter((i) => i.action !== 'reuse-exact'),
      )}`,
    );
  }

  const t0 = performance.now();
  process.env.HF_HUB_OFFLINE = '1';
  console.log(`Synthesizing offline VieNeu-TTS & forced alignment for ${brief.shots.length} shots...`);
  const { manifest: voManifest, stats: voStats } = await generateVoManifest({
    briefFile: briefPath,
    backend: 'onnx',
    candidate: 'faster-base',
  });
  const audioSynthWallMs = Math.round(voStats.wallMs);

  const tCompile0 = performance.now();
  const storyboard = buildStoryboard(brief, voManifest);
  const storyboardPath = path.join(projectDir, 'storyboard.json');
  fs.writeFileSync(storyboardPath, `${JSON.stringify(storyboard, null, 2)}\n`, 'utf8');

  const timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const timelinePath = path.join(projectDir, 'timeline.json');
  fs.writeFileSync(timelinePath, `${JSON.stringify(timeline, null, 2)}\n`, 'utf8');
  const compileTimeMs = Number((performance.now() - tCompile0).toFixed(2));

  console.log('Mixing master audio + exporting SRT/VTT subtitles...');
  const tMix0 = performance.now();
  const mixRaw = execFileSync(
    process.execPath,
    [
      path.join(root, 'scripts/audio/mix-cinematic.ts'),
      timelinePath,
      audioMasterWav,
      '--aac',
      audioMasterM4a,
      '--stems',
      path.join(outDir, 'stems'),
      '--subtitles',
      path.join(outDir, 'subtitles'),
    ],
    { encoding: 'utf8' },
  );
  const mixWallMs = Math.round(performance.now() - tMix0);
  fs.writeFileSync(path.join(outDir, 'mix-report.json'), mixRaw, 'utf8');

  const propsPath = path.join(outDir, 'render-props.json');
  fs.writeFileSync(
    propsPath,
    `${JSON.stringify(
      {
        timeline,
        masterAudioPath: `audio/${projectId}/master.wav`,
      },
      null,
      2,
    )}\n`,
    'utf8',
  );

  const qa = runSpaceExplainerQa({
    brief,
    storyboard,
    timeline,
    visualRegistry,
    audioRegistry,
    sourceLedger,
    claimLedger,
    compileTimeMs,
  });
  fs.writeFileSync(path.join(projectDir, 'qa-report.json'), `${JSON.stringify(qa, null, 2)}\n`, 'utf8');
  fs.writeFileSync(
    path.join(projectDir, 'pacing-report.json'),
    `${JSON.stringify(qa.pacingReport, null, 2)}\n`,
    'utf8',
  );

  const v1Path = path.join(projectDir, 'benchmark-v1.json');
  const v1Bench = fs.existsSync(v1Path) ? JSON.parse(fs.readFileSync(v1Path, 'utf8')) : null;
  const totalUtterances = voStats.shots.length;
  const synthCacheHits = voStats.shots.filter((s) => s.synthesisCache === 'hit').length;
  const alignCacheHits = voStats.shots.filter((s) => s.alignmentCache === 'hit').length;
  const benchmark = {
    schemaVersion: '2.0',
    version: 'v2',
    projectId: brief.id,
    shots: timeline.shots.length,
    totalFrames: timeline.totalFrames,
    fps: timeline.fps,
    totalDurationSec: Number((timeline.totalFrames / timeline.fps).toFixed(2)),
    voUtterances: totalUtterances,
    sfxCues: timeline.sfxCues.length,
    synthCacheHits,
    alignCacheHits,
    synthCacheHitRate: Number((synthCacheHits / Math.max(1, totalUtterances)).toFixed(3)),
    alignCacheHitRate: Number((alignCacheHits / Math.max(1, totalUtterances)).toFixed(3)),
    audioSynthWallMs,
    compileTimeMs,
    mixWallMs,
    totalPrepWallMs: Math.round(performance.now() - t0),
    qaStatus: qa.overallStatus,
    claimCoveragePct: qa.claimCoveragePct,
    v1BaselineComparison: v1Bench
      ? {
          v1DurationSec: v1Bench.totalDurationSec,
          v1Shots: v1Bench.shots,
          v1Frames: v1Bench.totalFrames,
          v1Render1080pSec: v1Bench.final1080x1920RenderSec ?? null,
          previewConditionsNote:
            'Both V1 and V2 previews rendered at 540x960 (--scale=0.5) on identical Windows hardware (RTX 3060 Ti / i5-12400F / 32GB RAM) with local VieNeu-TTS ONNX + faster-base aligner.',
        }
      : null,
    shotTimingsSec: qa.pacingReport.beats,
  };
  fs.writeFileSync(
    path.join(projectDir, 'benchmark.json'),
    `${JSON.stringify(benchmark, null, 2)}\n`,
    'utf8',
  );

  console.log(JSON.stringify(benchmark, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
