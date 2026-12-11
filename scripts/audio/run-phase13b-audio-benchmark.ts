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
const WORK_DIR = path.join(ROOT, 'out', 'phase13b', 'work');

const BASELINE_MP4S = [
  'out/review/phase13a-01-venus-preview.mp4',
  'out/review/phase13a-02-earth-rings-preview.mp4',
  'out/review/phase13a-03-looking-into-the-past-preview.mp4',
];

const JOBS: JobSpec[] = [
  {
    id: 'abc-a-original',
    label: 'A — Original Soft (Pilot 03 Baseline Mix)',
    slug: 'cosmic-tai-sao-khi-nhin-vao-vu-tru-chung-ta-dan',
    preset: 'original-soft',
    baselineVideoRel: 'out/review/phase13a-03-looking-into-the-past-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-audio-original.mp4',
    workSubdir: 'abc-original',
  },
  {
    id: 'abc-b-balanced',
    label: 'B — Cinematic Balanced (Pilot 03 Enhanced)',
    slug: 'cosmic-tai-sao-khi-nhin-vao-vu-tru-chung-ta-dan',
    preset: 'cinematic-balanced',
    baselineVideoRel: 'out/review/phase13a-03-looking-into-the-past-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-audio-cinematic-balanced.mp4',
    workSubdir: 'abc-balanced',
  },
  {
    id: 'abc-c-energetic',
    label: 'C — Cinematic Energetic (Pilot 03)',
    slug: 'cosmic-tai-sao-khi-nhin-vao-vu-tru-chung-ta-dan',
    preset: 'cinematic-energetic',
    baselineVideoRel: 'out/review/phase13a-03-looking-into-the-past-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-audio-cinematic-energetic.mp4',
    workSubdir: 'abc-energetic',
  },
  {
    id: 'pilot-01-venus-enhanced',
    label: 'Pilot 01 Venus — Cinematic Balanced Enhanced',
    slug: 'cosmic-tai-sao-tren-sao-kim-mot-vong-tu-quay-la',
    preset: 'cinematic-balanced',
    baselineVideoRel: 'out/review/phase13a-01-venus-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-venus-enhanced.mp4',
    workSubdir: 'venus-enhanced',
  },
  {
    id: 'pilot-02-earth-rings-enhanced',
    label: 'Pilot 02 Earth Rings — Cinematic Balanced Enhanced',
    slug: 'cosmic-dieu-gi-xay-ra-neu-trai-dat-co-vanh-dai',
    preset: 'cinematic-balanced',
    baselineVideoRel: 'out/review/phase13a-02-earth-rings-preview.mp4',
    outputMp4Rel: 'out/review/phase13b-earth-rings-enhanced.mp4',
    workSubdir: 'earth-rings-enhanced',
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

  const baselineHashesBefore = Object.fromEntries(
    BASELINE_MP4S.map((rel) => [rel, sha256(path.join(ROOT, rel))]),
  );

  const registryRaw = readJson<Parameters<typeof applySoundDirection>[0]['registry']>(
    path.join(ROOT, 'assets', 'audio.registry.json'),
  );
  const cinematicRegistry = CinematicAudioRegistrySchema.parse(registryRaw);

  const jobResults = [];
  const allSfxTimelines: Record<string, unknown> = {};
  const usedAssetIds = new Set<string>();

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
    });

    for (const ev of directed.sfxTimeline) usedAssetIds.add(ev.assetId);
    for (const seg of directed.musicArc) usedAssetIds.add(seg.assetId);
    for (const amb of directed.timeline.ambienceSpans ?? []) usedAssetIds.add(amb.assetId);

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
      allowIntentionalSilence: job.preset === 'original-soft' && directed.musicArc.length === 0,
    });

    const wallMs = Math.round(performance.now() - t0);
    const mp4Bytes = fs.statSync(outMp4).size;
    const mp4Sha = sha256(outMp4);

    allSfxTimelines[job.id] = {
      projectId: job.slug,
      preset: job.preset,
      durationSec,
      summary: directed.summary,
      musicArc: directed.musicArc,
      events: directed.sfxTimeline,
    };

    jobResults.push({
      id: job.id,
      label: job.label,
      projectId: job.slug,
      preset: job.preset,
      outputMp4: job.outputMp4Rel,
      bytes: mp4Bytes,
      sha256: mp4Sha,
      processingWallMs: wallMs,
      ttsRegenerated: false,
      videoFramesReRendered: 0,
      masteringGainDb: Number(mixRes.masteringGainDb.toFixed(2)),
      directedSummary: directed.summary,
      qaV2,
    });

    console.log(
      `[${job.id}] wall=${wallMs}ms size=${mp4Bytes} mixQA=${qaV2.mixQualityStatus} align=${qaV2.alignmentConfidenceStatus} ` +
        `BGM_est=${qaV2.busLevels.bgm.postMasterEstLufs} BGM_gap=${qaV2.metrics.bgmToVoiceLufsGap}LU ` +
        `SFX_est=${qaV2.busLevels.sfxPostDuck.postMasterEstLufs} HR=${qaV2.metrics.peakHeadroomDb}dB ` +
        `SNR=${qaV2.metrics.voRmsSnrMinDb}dB Mask1-4k=${qaV2.metrics.speechBandMaskingSnrDb}dB SFX=${qaV2.metrics.sfxCount} issues=${qaV2.issues.map((i) => i.code).join(',') || 'none'}`,
    );
  }

  // Verify original Phase 13A baseline MP4s untouched
  const baselineHashesAfter = Object.fromEntries(
    BASELINE_MP4S.map((rel) => [rel, sha256(path.join(ROOT, rel))]),
  );
  const baselinesUnchanged = BASELINE_MP4S.every((rel) => baselineHashesBefore[rel] === baselineHashesAfter[rel]);
  if (!baselinesUnchanged) {
    throw new Error('Phase 13A baseline MP4 hash changed unexpectedly!');
  }

  const audioMetrics = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    ttsSynthesizedCount: 0,
    videoFramesRenderedCount: 0,
    phase13aBaselinesPreserved: baselinesUnchanged,
    phase13aBaselineChecksums: baselineHashesAfter,
    jobs: jobResults,
  };
  fs.writeFileSync(path.join(METRICS_DIR, 'audio-metrics.json'), `${JSON.stringify(audioMetrics, null, 2)}\n`, 'utf8');
  fs.writeFileSync(path.join(METRICS_DIR, 'sfx-event-timeline.json'), `${JSON.stringify(allSfxTimelines, null, 2)}\n`, 'utf8');

  const usedDigest = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    newPhase13bAssets: ['cosmic-riser', 'cosmic-digital-tick', 'cosmic-energy-pulse', 'cosmic-sweep-wide'],
    usedAssets: {
      sfx: registryRaw.sfx.filter((s) => usedAssetIds.has(s.id)).map((s) => ({
        id: s.id, path: s.path, category: s.category, durationMs: s.durationMs, license: s.license, tags: (s as { tags?: string[] }).tags ?? [],
      })),
      bgm: registryRaw.bgm.filter((b) => usedAssetIds.has(b.id)).map((b) => ({
        id: b.id, path: b.path, durationMs: b.durationMs, license: b.license,
      })),
      ambience: registryRaw.ambience.filter((a) => usedAssetIds.has(a.id)).map((a) => ({
        id: a.id, path: a.path, durationMs: a.durationMs, license: a.license,
      })),
    },
  };
  fs.writeFileSync(path.join(METRICS_DIR, 'audio-registry-digest.json'), `${JSON.stringify(usedDigest, null, 2)}\n`, 'utf8');

  const licenseManifest = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    commercialSafe: true,
    assets: [
      ...usedDigest.usedAssets.sfx.map((a) => ({ type: 'sfx', id: a.id, path: a.path, license: a.license })),
      ...usedDigest.usedAssets.bgm.map((a) => ({ type: 'bgm', id: a.id, path: a.path, license: a.license })),
      ...usedDigest.usedAssets.ambience.map((a) => ({ type: 'ambience', id: a.id, path: a.path, license: a.license })),
    ],
  };
  fs.writeFileSync(path.join(METRICS_DIR, 'license-manifest.json'), `${JSON.stringify(licenseManifest, null, 2)}\n`, 'utf8');

  const qaSummary = {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    pilot02KnownMotionQaNote: 'Phase 13A Pilot 02 L12-rendered-motion FAIL (analyze_rendered_motion.py:197 empty bg ROI on s03_equator) was outside Phase 13B audio scope and remains documented unchanged.',
    results: jobResults.map((j) => ({
      id: j.id,
      preset: j.preset,
      alignmentConfidenceStatus: j.qaV2.alignmentConfidenceStatus,
      mixQualityStatus: j.qaV2.mixQualityStatus,
      humanListeningTest: j.qaV2.humanListeningTest,
      issues: j.qaV2.issues,
    })),
  };
  fs.writeFileSync(path.join(METRICS_DIR, 'audio-qa-v2-summary.json'), `${JSON.stringify(qaSummary, null, 2)}\n`, 'utf8');

  console.log('Phase 13B A/B/C benchmark & pilot remux completed cleanly.');
}

main();
