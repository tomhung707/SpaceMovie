import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AudioMixPreset } from '../../contracts/audio.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { runAudioQaV2 } from '../../src/audio/audio-qa-v2.ts';
import { mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { applySoundDirection } from '../../src/audio/sound-director.ts';

interface JobSpec {
  id: string;
  label: string;
  slug: string;
  preset: AudioMixPreset;
  baselineVideoRel: string;
  outputMp4Rel: string;
  workSubdir: string;
}

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const METRICS_DIR = path.join(ROOT, 'out', 'phase13b', 'metrics');
const WORK_DIR = path.join(ROOT, 'out', 'phase13b', 'work-userbgm');
const PREFERRED_BGM = 'tomhung-quirky-cosmic-bgm';

const JOBS: JobSpec[] = [
  {
    id: 'userbgm-03-balanced',
    label: 'Pilot 03 Looking Into Past — User BGM + B (Cinematic Balanced)',
    slug: 'cosmic-tai-sao-khi-nhin-vao-vu-tru-chung-ta-dan',
    preset: 'cinematic-balanced',
    baselineVideoRel: 'out/review/phase13a-03-looking-into-the-past-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-userbgm-03-balanced.mp4',
    workSubdir: 'pilot03-balanced',
  },
  {
    id: 'userbgm-03-energetic',
    label: 'Pilot 03 Looking Into Past — User BGM + C (Cinematic Energetic)',
    slug: 'cosmic-tai-sao-khi-nhin-vao-vu-tru-chung-ta-dan',
    preset: 'cinematic-energetic',
    baselineVideoRel: 'out/review/phase13a-03-looking-into-the-past-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-userbgm-03-energetic.mp4',
    workSubdir: 'pilot03-energetic',
  },
  {
    id: 'userbgm-01-venus-balanced',
    label: 'Pilot 01 Venus — User BGM + B (Cinematic Balanced, voice-tomhung)',
    slug: 'cosmic-tai-sao-tren-sao-kim-mot-vong-tu-quay-la',
    preset: 'cinematic-balanced',
    baselineVideoRel: 'out/review/phase13a-01-venus-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-userbgm-01-venus-balanced.mp4',
    workSubdir: 'pilot01-venus-balanced',
  },
  {
    id: 'userbgm-02-earth-rings-balanced',
    label: 'Pilot 02 Earth Rings — User BGM + B (Cinematic Balanced)',
    slug: 'cosmic-dieu-gi-xay-ra-neu-trai-dat-co-vanh-dai',
    preset: 'cinematic-balanced',
    baselineVideoRel: 'out/review/phase13a-02-earth-rings-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-userbgm-02-earth-rings-balanced.mp4',
    workSubdir: 'pilot02-earth-rings-balanced',
  },
];

function sha256(filePath: string): string {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')) as T;
}

async function main() {
  fs.mkdirSync(METRICS_DIR, { recursive: true });
  fs.mkdirSync(WORK_DIR, { recursive: true });

  const registryRaw = readJson<Parameters<typeof applySoundDirection>[0]['registry']>(
    path.join(ROOT, 'assets', 'audio.registry.json'),
  );
  const cinematicRegistry = CinematicAudioRegistrySchema.parse(registryRaw);

  const results = [];
  for (const job of JOBS) {
    const t0 = performance.now();
    const projDir = path.join(ROOT, 'projects', job.slug);
    const outProjDir = path.join(ROOT, 'out', job.slug);
    const brief = BriefSchema.parse(readJson(path.join(projDir, 'brief.json')));
    const baseTimeline = CompiledTimelineSchema.parse(readJson(path.join(projDir, 'timeline.json')));
    const phase13aAudioQa = readJson<{ status?: string }>(path.join(outProjDir, 'audio-qa-report.json'));
    const alignmentStatus =
      phase13aAudioQa.status === 'pass'
        ? 'AUDIO_QA_PASS'
        : phase13aAudioQa.status === 'incomplete'
          ? 'AUDIO_QA_INCOMPLETE'
          : 'AUDIO_QA_FAIL';

    const directed = applySoundDirection({
      timeline: baseTimeline,
      brief,
      registry: registryRaw,
      preset: job.preset,
      seed: brief.seed,
      preferredBgmAssetId: PREFERRED_BGM,
    });

    const jobWork = path.join(WORK_DIR, job.workSubdir);
    const stemsDir = path.join(jobWork, 'stems');
    const masterWav = path.join(jobWork, 'master.wav');
    const outMp4 = path.join(ROOT, job.outputMp4Rel);
    const baseVideo = path.join(ROOT, job.baselineVideoRel);
    fs.mkdirSync(stemsDir, { recursive: true });
    fs.mkdirSync(path.dirname(outMp4), { recursive: true });

    const mixRes = await mixCinematic({
      timeline: directed.timeline,
      registry: cinematicRegistry,
      publicDir: PUBLIC_DIR,
      output: masterWav,
      encodedOutput: outMp4,
      video: baseVideo,
      stemsDir,
    });

    const durationSec = Number((directed.timeline.totalFrames / directed.timeline.fps).toFixed(2));
    const qaV2 = await runAudioQaV2({
      masterPath: masterWav,
      stemsDir,
      sfxTimeline: directed.sfxTimeline,
      musicArc: directed.musicArc,
      registry: registryRaw,
      preset: job.preset,
      masteringPreset: directed.timeline.rhythmicAudio?.masteringPreset ?? 'shorts-14lufs',
      alignmentStatus,
      durationSec,
      masteringGainDb: mixRes.masteringGainDb,
    });

    const wallMs = Math.round(performance.now() - t0);
    const bytes = fs.statSync(outMp4).size;
    const hash = sha256(outMp4);

    results.push({
      id: job.id,
      label: job.label,
      projectId: job.slug,
      preset: job.preset,
      bgmAssetId: PREFERRED_BGM,
      outputMp4: job.outputMp4Rel,
      bytes,
      sha256: hash,
      processingWallMs: wallMs,
      ttsRegenerated: false,
      videoFramesReRendered: 0,
      masteringGainDb: Number(mixRes.masteringGainDb.toFixed(2)),
      directedSummary: directed.summary,
      qaV2,
    });

    console.log(
      `[${job.id}] wall=${wallMs}ms size=${bytes} mixQA=${qaV2.mixQualityStatus} align=${qaV2.alignmentConfidenceStatus} ` +
        `BGM_est=${qaV2.busLevels.bgm.postMasterEstLufs} BGM_gap=${qaV2.metrics.bgmToVoiceLufsGap}LU ` +
        `SFX_est=${qaV2.busLevels.sfxPostDuck.postMasterEstLufs} HR=${qaV2.metrics.peakHeadroomDb}dB ` +
        `SNR=${qaV2.metrics.voRmsSnrMinDb}dB Mask1-4k=${qaV2.metrics.speechBandMaskingSnrDb}dB SFX=${qaV2.metrics.sfxCount} issues=${qaV2.issues.map((i) => i.code).join(',') || 'none'}`,
    );
  }

  const outJson = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    bgmAssetId: PREFERRED_BGM,
    ttsSynthesizedCount: 0,
    videoFramesRenderedCount: 0,
    jobs: results,
  };
  fs.writeFileSync(path.join(METRICS_DIR, 'user-bgm-metrics.json'), `${JSON.stringify(outJson, null, 2)}\n`, 'utf8');
  console.log('User-BGM preview remux completed cleanly.');
}

main();
