import fs from 'node:fs';
import path from 'node:path';
import { AudioMixPresetSchema, type AudioMixPreset } from '../../contracts/audio.schema.ts';
import { ProductionModeSchema, type ProductionMode } from '../../contracts/memory.schema.ts';
import {
  enqueueProject,
  loadOrCreateQueue,
  processBatchQueue,
} from '../../src/production/batch-queue.ts';
import {
  loadOrCreateProductionState,
  productionStatePath,
  type BatchItemStatus,
} from '../../src/production/checkpoint.ts';
import { checkTopicDuplication, loadStudioMemory } from '../../src/memory/studio-memory.ts';
import {
  approveProjectPreview,
  buildProjectPublishPackage,
  buildPublicReleasePackage,
  compileAndMixProject,
  initProject,
  packageProjectBundle,
  planProjectAssets,
  preflightProject,
  renderProjectMaster,
  renderProjectPreview,
  runFullProduction,
  runProjectSpaceQa,
  synthesizeProjectSpeech,
  validateProject,
} from '../../src/production/pipeline.ts';
import { TOMHUNG_RELEASE_BGM } from '../../src/production/music-license.ts';

function getFlag(prefix: string): string | undefined {
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

function hasFlag(name: string): boolean {
  return process.argv.includes(name);
}

function positionalArgs(): string[] {
  return process.argv.slice(2).filter((a) => !a.startsWith('--'));
}

function slugifyTopic(topic: string): string {
  const ascii = topic
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return `cosmic-${ascii || 'topic'}`;
}

function parseDurationRange(raw: string | undefined): { min: number; max: number } | undefined {
  if (!raw) return undefined;
  const parts = raw.split('-').map((s) => Number(s.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[0] > 0 && parts[1] >= parts[0]) {
    return { min: Math.round(parts[0]), max: Math.round(parts[1]) };
  }
  const single = Number(raw.trim());
  if (Number.isFinite(single) && single > 0) {
    return { min: Math.max(15, Math.round(single - 5)), max: Math.round(single + 5) };
  }
  return undefined;
}

async function main() {
  const root = process.cwd();
  const [cmd, arg1, arg2] = positionalArgs();
  const force = hasFlag('--force');
  const resumeFlag = hasFlag('--resume');
  const dryRun = hasFlag('--dry-run');
  const initOnly = hasFlag('--init-only');
  const previewOnly = hasFlag('--preview-only');
  const preflightFlag = hasFlag('--preflight');
  const masterPreflightFlag = hasFlag('--master-preflight');
  const bundleFlag = hasFlag('--bundle');
  const statusFlag = hasFlag('--status');
  const topicFlag = getFlag('--topic=');
  const projectFlag = getFlag('--project=');
  const modeRaw = getFlag('--mode=') ?? 'quality';
  const mode: ProductionMode = ProductionModeSchema.parse(modeRaw);
  const durationRange = parseDurationRange(getFlag('--duration='));
  const outDir = getFlag('--out=');
  const concurrencyRaw = getFlag('--concurrency=');
  const concurrency = concurrencyRaw ? Number(concurrencyRaw) : undefined;
  const scaleRaw = getFlag('--scale=');
  const previewScale = scaleRaw ? Number(scaleRaw) : mode === 'premium' ? 0.67 : 0.5;
  const visualQaStepRaw = getFlag('--visual-qa-step=');
  const visualQaStepFrames = visualQaStepRaw === undefined ? undefined : Number(visualQaStepRaw);
  if (visualQaStepFrames !== undefined && (!Number.isInteger(visualQaStepFrames) || visualQaStepFrames < 1 || visualQaStepFrames > 3)) {
    throw new Error('--visual-qa-step must be 1, 2 or 3');
  }
  const imageFormatRaw = getFlag('--image-format=');
  const imageFormat = imageFormatRaw === 'jpeg' || imageFormatRaw === 'png' ? imageFormatRaw : undefined;
  const jpegQualityRaw = getFlag('--jpeg-quality=');
  const jpegQuality = jpegQualityRaw ? Number(jpegQualityRaw) : undefined;
  const audioPresetRaw = getFlag('--audio-preset=');
  const audioPreset: AudioMixPreset | undefined = audioPresetRaw ? AudioMixPresetSchema.parse(audioPresetRaw) : undefined;
  const preferredBgmAssetId = getFlag('--bgm=');

  // Standalone flag-driven invocations (no positional subcommand)
  if (!cmd && (topicFlag || projectFlag || statusFlag || dryRun || initOnly || previewOnly || preflightFlag || masterPreflightFlag)) {
    const resolvedProjectDir =
      projectFlag ?? (topicFlag ? path.posix.join('projects', slugifyTopic(topicFlag)) : undefined);
    if (!resolvedProjectDir) {
      throw new Error('Standalone CLI requires --project=<dir> or --topic="<topic>".');
    }

    if (preflightFlag || masterPreflightFlag) {
      const pre = preflightProject({
        root,
        projectDir: resolvedProjectDir,
        outDir,
        forMaster: masterPreflightFlag,
      });
      console.log(JSON.stringify(pre, null, 2));
      if (!pre.ok) process.exit(1);
      return;
    }

    if (statusFlag) {
      const absProjectDir = path.resolve(root, resolvedProjectDir);
      const stateFile = productionStatePath(absProjectDir);
      if (!fs.existsSync(stateFile)) {
        console.log(
          JSON.stringify(
            {
              projectDir: resolvedProjectDir,
              initialized: false,
              status: 'not-initialized',
              completedStages: [],
              pendingStages: ['validate', 'asset-plan', 'speech', 'compile', 'mix', 'qa', 'preview', 'contact-sheet', 'publish-package'],
              failedStages: [],
              approvalStatus: 'pending',
            },
            null,
            2,
          ),
        );
        return;
      }
      const state = loadOrCreateProductionState(absProjectDir, path.basename(absProjectDir));
      const completedStages = Object.entries(state.stages)
        .filter(([, rec]) => rec.status === 'completed')
        .map(([name]) => name);
      const failedStages = Object.entries(state.stages)
        .filter(([, rec]) => rec.status === 'failed')
        .map(([name]) => name);
      console.log(
        JSON.stringify(
          {
            projectDir: resolvedProjectDir,
            initialized: true,
            projectId: state.projectId,
            topic: state.topic ?? null,
            mode: state.mode ?? null,
            status: state.status,
            approvalStatus: state.approval.status,
            completedStages,
            pendingStages: state.pendingStages ?? [],
            failedStages: Array.from(new Set([...(state.failedStages ?? []), ...failedStages])),
            runtimeLock: state.runtimeLock ?? null,
            lastError: state.lastError,
            updatedAt: state.updatedAt,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (dryRun) {
      const absProjectDir = path.resolve(root, resolvedProjectDir);
      const hasMemory = fs.existsSync(path.join(root, 'memory', 'brand-memory.json'));
      const dupCheck =
        hasMemory && topicFlag
          ? checkTopicDuplication(topicFlag, loadStudioMemory(root).topicHistory)
          : { duplicate: false, exactMatch: undefined, relatedMatches: [] };
      const existingBrief = fs.existsSync(path.join(absProjectDir, 'brief.json'));
      const resolvedAudioPreset: AudioMixPreset = audioPreset ?? 'cinematic-balanced';
      console.log(
        JSON.stringify(
          {
            dryRun: true,
            projectDir: resolvedProjectDir,
            topic: topicFlag ?? null,
            mode,
            durationRange: durationRange ?? { min: 45, max: 60 },
            previewScale,
            defaults: {
              voiceId: 'voice-tomhung',
              voicePreset: 'Xuân Vĩnh',
              audioMixPreset: resolvedAudioPreset,
              autoSoundDirection: resolvedAudioPreset !== 'original-soft',
              audioQaV2: true,
              preferredBgmAssetId: preferredBgmAssetId ?? TOMHUNG_RELEASE_BGM,
            },
            existingProject: existingBrief,
            duplicationWarning:
              dupCheck.duplicate || dupCheck.relatedMatches.length > 0
                ? {
                    duplicate: dupCheck.duplicate,
                    exactTopic: dupCheck.exactMatch?.topic ?? null,
                    relatedTopics: dupCheck.relatedMatches.map((m) => m.topic),
                  }
                : null,
            plannedStages: [
              'P01:init-only',
              'P02:research(source-ledger,claim-ledger)',
              'P03:script(script.md,comprehension-questions)',
              'P04:storyboard(brief.json)',
              'P05:validate+asset-plan',
              'P06:speech(VieNeu-TTS voice-tomhung + alignment)',
              'P07:compile+sound-director+mix+audio-qa-v2',
              'P08:qa+preview+publish-package',
              'GATE:HUMAN_REVIEW_PENDING(no-1080p-master)',
            ],
            masterRenderAllowed: false,
            autoPublishAllowed: false,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (initOnly) {
      const topic = topicFlag ?? 'Chủ đề khoa học vũ trụ mới';
      const title = getFlag('--title=');
      const res = initProject({ root, projectDir: resolvedProjectDir, topic, title, mode, durationRange, audioPreset });
      console.log(
        JSON.stringify(
          {
            ...res,
            nextStepWarning:
              'Skeleton initialized only (P01). Author creative research, script.md, source-ledger.json, claim-ledger.json, comprehension-questions.json, and brief.json (P02-P04) before running --preview-only.',
          },
          null,
          2,
        ),
      );
      return;
    }

    if (previewOnly || topicFlag) {
      if (topicFlag && !fs.existsSync(path.resolve(root, resolvedProjectDir, 'brief.json'))) {
        initProject({ root, projectDir: resolvedProjectDir, topic: topicFlag, mode, durationRange, audioPreset });
      }
      const res = await runFullProduction({
        root,
        projectDir: resolvedProjectDir,
        outDir,
        force: force ? true : !resumeFlag,
        concurrency,
        previewScale,
        visualQaStepFrames,
        imageFormat,
        jpegQuality,
        mode,
        previewOnly: true,
        bundle: bundleFlag,
        durationRange,
        audioPreset,
        preferredBgmAssetId,
      });
      console.log(
        JSON.stringify(
          {
            mode,
            previewOnly: true,
            humanApprovalStatus: res.state.approval.status,
            masterRenderSkipped: true,
            bundleZip: res.bundle?.zipPath ?? null,
            qaSummary: res.qaSummary,
            benchmark: res.benchmark,
          },
          null,
          2,
        ),
      );
      return;
    }
  }

  switch (cmd) {
    case 'init': {
      const topic = getFlag('--topic=') ?? 'Chủ đề khoa học vũ trụ mới';
      const projectDir = arg1 ?? getFlag('--project=') ?? path.posix.join('projects', slugifyTopic(topic));
      const title = getFlag('--title=');
      console.log(JSON.stringify(initProject({ root, projectDir, topic, title, mode, durationRange, audioPreset }), null, 2));
      return;
    }
    case 'validate': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      const res = validateProject({ root, projectDir, force });
      console.log(JSON.stringify({ projectId: res.brief.id, cacheStatus: res.cacheStatus, shots: res.brief.shots.length }, null, 2));
      return;
    }
    case 'asset-plan': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      console.log(JSON.stringify(planProjectAssets({ root, projectDir, force }), null, 2));
      return;
    }
    case 'speech': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      const res = await synthesizeProjectSpeech({ root, projectDir, force });
      console.log(JSON.stringify({ cacheStatus: res.cacheStatus, synthCacheHits: res.synthCacheHits, alignCacheHits: res.alignCacheHits, wallMs: Math.round(res.wallMs) }, null, 2));
      return;
    }
    case 'compile': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      const res = compileAndMixProject({ root, projectDir, outDir, force, audioPreset, preferredBgmAssetId,
        nativeDonorStems: hasFlag('--native-donor-stems') });
      console.log(JSON.stringify({ cacheStatus: res.cacheStatus, compileTimeMs: res.compileTimeMs, mixWallMs: res.mixWallMs, outDir: res.outDir }, null, 2));
      return;
    }
    case 'qa': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      const res = runProjectSpaceQa({ root, projectDir, force });
      console.log(JSON.stringify({ overallStatus: res.qa.overallStatus, claimCoveragePct: res.qa.claimCoveragePct, cacheStatus: res.cacheStatus }, null, 2));
      if (res.qa.overallStatus === 'FAIL') process.exit(1);
      return;
    }
    case 'preview': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      console.log(
        JSON.stringify(
          renderProjectPreview({ root, projectDir, outDir, force, concurrency, previewScale, imageFormat, jpegQuality }),
          null,
          2,
        ),
      );
      return;
    }
    case 'run': {
      const projectDir = arg1 ?? getFlag('--project=');
      if (!projectDir) throw new Error('Usage: studio-cli run <projectDir>');
      console.log(
        JSON.stringify(
          await runFullProduction({
            root,
            projectDir,
            outDir,
            force: true,
            concurrency,
            previewScale,
            imageFormat,
            jpegQuality,
            mode,
            previewOnly,
            durationRange,
            audioPreset,
            preferredBgmAssetId,
          }),
          null,
          2,
        ),
      );
      return;
    }
    case 'resume': {
      const projectDir = arg1 ?? getFlag('--project=');
      if (!projectDir) throw new Error('Usage: studio-cli resume <projectDir>');
      console.log(
        JSON.stringify(
          await runFullProduction({
            root,
            projectDir,
            outDir,
            force: false,
            concurrency,
            previewScale,
            imageFormat,
            jpegQuality,
            mode,
            previewOnly,
            durationRange,
            audioPreset,
            preferredBgmAssetId,
          }),
          null,
          2,
        ),
      );
      return;
    }
    case 'approve': {
      const projectDir = arg1 ?? getFlag('--project=');
      const approvedBy = getFlag('--by=') ?? 'user';
      const notes = getFlag('--notes=');
      if (!projectDir) throw new Error('Usage: studio-cli approve <projectDir> --by="user"');
      console.log(JSON.stringify(approveProjectPreview({ root, projectDir, approvedBy, notes, outDir }), null, 2));
      return;
    }
    case 'master': {
      const projectDir = arg1 ?? getFlag('--project=');
      if (!projectDir) throw new Error('Usage: studio-cli master <projectDir>');
      console.log(
        JSON.stringify(
          renderProjectMaster({ root, projectDir, outDir, concurrency, imageFormat, jpegQuality }),
          null,
          2,
        ),
      );
      return;
    }
    case 'publish-package': {
      const projectDir = arg1 ?? getFlag('--project=');
      if (!projectDir) throw new Error('Usage: studio-cli publish-package <projectDir>');
      console.log(JSON.stringify(hasFlag('--public')
        ? buildPublicReleasePackage({ root, projectDir, outDir })
        : buildProjectPublishPackage({ root, projectDir, outDir, force }), null, 2));
      return;
    }
    case 'bundle': {
      const projectDir = arg1 ?? getFlag('--project=');
      const zipPath = getFlag('--out=') ?? 'out/review-bundles/project-review.zip';
      const phase = getFlag('--phase=') ?? 'project-review';
      if (!projectDir) throw new Error('Usage: studio-cli bundle <projectDir> --out=<zip>');
      console.log(JSON.stringify(packageProjectBundle({ root, projectDir, zipPath, phase }), null, 2));
      return;
    }
    case 'queue': {
      const queuePath = path.resolve(root, getFlag('--queue=') ?? 'projects/batch-queue.json');
      if (arg1 === 'add') {
        if (!arg2) throw new Error('Usage: studio-cli queue add <projectDir> [--queue=...]');
        const status = (getFlag('--status=') ?? 'script-ready') as BatchItemStatus;
        const timeoutMs = Number(getFlag('--timeout=') ?? '600000');
        console.log(JSON.stringify(enqueueProject({ root, queuePath, projectDir: arg2, status, timeoutMs }), null, 2));
        return;
      }
      if (arg1 === 'status') {
        console.log(JSON.stringify(loadOrCreateQueue(queuePath), null, 2));
        return;
      }
      if (arg1 === 'run') {
        console.log(JSON.stringify(await processBatchQueue({ root, queuePath, resume: false, audioPreset, preferredBgmAssetId, mode, concurrency }), null, 2));
        return;
      }
      if (arg1 === 'resume') {
        console.log(JSON.stringify(await processBatchQueue({ root, queuePath, resume: true, audioPreset, preferredBgmAssetId, mode, concurrency }), null, 2));
        return;
      }
      throw new Error('Usage: studio-cli queue <add|status|run|resume> ...');
    }
    default:
      throw new Error(
        `Unknown command "${cmd ?? ''}". Supported: init, validate, asset-plan, speech, compile, qa, preview, run, resume, approve, master, publish-package, bundle, queue.`,
      );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
