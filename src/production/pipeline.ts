import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { VoManifestSchema, type AudioMixPreset } from '../../contracts/audio.schema.ts';
import { BriefSchema, type Brief } from '../../contracts/brief.schema.ts';
import type { ProductionMode } from '../../contracts/memory.schema.ts';
import { MOTION_RUNTIME_VERSION } from '../../contracts/motion.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { DEFAULT_PRODUCTION_VISIBILITY_POLICY } from '../../contracts/visibility.ts';
import { generateVoManifest } from '../../scripts/audio/manifest.ts';
import { createReviewBundleZip } from '../../scripts/qa/package-review-bundle.ts';
import { AUDIO_MIX_PRESETS } from '../audio/mix/audio-presets.ts';
import { applySoundDirection } from '../audio/sound-director.ts';
import { resolveProjectAssets } from '../brief/asset-resolver.ts';
import { buildStoryboard } from '../compiler/storyboard-builder.ts';
import { compileTimeline } from '../compiler/timeline-compiler.ts';
import { checkTopicDuplication, loadStudioMemory } from '../memory/studio-memory.ts';
import { runUnifiedTenLevelQa, type ComprehensionQuestion } from '../qa/advanced-qa.ts';
import { runCreativeQa } from '../qa/creative-qa.ts';
import { readProductionQaEvidence } from '../qa/production-evidence.ts';
import { runRenderedMotionQa } from '../qa/rendered-motion-qa.ts';
import { checkVietnameseReadability } from '../qa/vietnamese-readcheck.ts';
import {
  ClaimLedgerSchema,
  runSpaceExplainerQa,
  SourceLedgerSchema,
} from '../qa/space-explainer-qa.ts';
import type { UnifiedQaStatus } from '../qa/unified-qa.ts';
import { extractMotionContacts } from '../visual/motions/contacts.ts';
import {
  canSkipStage,
  hashFileIfExists,
  loadOrCreateProductionState,
  recordStageCompletion,
  saveProductionState,
  stableHash,
  writeFileAtomic,
  type ProductionState,
} from './checkpoint.ts';
import { buildVideoContactSheet } from './contact-sheet.ts';
import { applyHookPlan, createDraftHookPlan, evaluateHookPlan, finishDraftHook, hookPlanFile, hookPlanHash, normalizeHook,
  prepareProjectHook, readHookPlan } from './hook-director.ts';
import { generatePublishPackage } from './publish-package.ts';
import { assertReleaseMusic, musicMixIsCurrent, musicReleaseReadiness, recordMusicMix, recordMusicPreview,
  TOMHUNG_RELEASE_BGM } from './music-license.ts';
import { assertCurrentPreviewQa, previewQaEvidenceFile, writePreviewQaEvidence } from './preview-evidence.ts';

const DEFAULT_CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const TOMHUNG_PRODUCTION_LOCK = 'tomhung-production-v1.1';

export type AudioQaVerdict = 'AUDIO_QA_PASS' | 'AUDIO_QA_INCOMPLETE' | 'AUDIO_QA_FAIL' | 'NOT_RUN';

export interface CompactQaSummary {
  automatedQaStatus: UnifiedQaStatus;
  overallQaStatus: UnifiedQaStatus;
  renderedVisualQaStatus: UnifiedQaStatus;
  hookQaStatus: UnifiedQaStatus;
  failedHardGates: string[];
  notRunGates: string[];
  spaceQaStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  spaceQaWarnings: Array<{ id: string; status: string; details: string[] }>;
  audioQaVerdict: AudioQaVerdict;
  audioQaDetails: string[];
  audioLoudnessLufs: number | null;
  audioHeadroomDb: number | null;
  audioMixPreset: AudioMixPreset | null;
  audioQaV2Status: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL' | 'NOT_RUN';
  audioBgmGapLu: number | null;
  audioMaskingSnrDb: number | null;
  audioHumanReviewStatus: 'PENDING_HUMAN_REVIEW' | 'NOT_RUN';
  renderedMotionQaStatus: UnifiedQaStatus;
  renderedMotionIssues: number;
  creativeQaStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL' | 'NOT_RUN';
  creativeQaIssues: number;
  previewPath: string;
  contactSheetPath: string;
  renderLogPath: string;
  bundleLitePath: string | null;
}

export function mapAudioQaStatusToVerdict(rawStatus?: string | null): AudioQaVerdict {
  if (!rawStatus) return 'NOT_RUN';
  if (rawStatus === 'pass') return 'AUDIO_QA_PASS';
  if (rawStatus === 'incomplete') return 'AUDIO_QA_INCOMPLETE';
  if (rawStatus === 'fail') return 'AUDIO_QA_FAIL';
  return 'NOT_RUN';
}

export function buildCompactQaSummary(input: {
  spaceQa: ReturnType<typeof runSpaceExplainerQa>;
  unifiedQa?: Pick<Awaited<ReturnType<typeof runUnifiedTenLevelQa>>,
    'automatedStatus' | 'overallStatus' | 'failedHardGates' | 'notRunGates'>;
  renderedVisualStatus?: UnifiedQaStatus;
  hookQaStatus?: UnifiedQaStatus;
  audioQa?: { status?: string; details?: string[]; loudness?: { integratedLufs?: number | null }; minimumHeadroomDb?: number | null } | null;
  audioQaV2?: {
    preset?: AudioMixPreset;
    mixQualityStatus?: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
    humanListeningTest?: { status?: 'PENDING_HUMAN_REVIEW' };
    metrics?: { bgmToVoiceLufsGap?: number | null; speechBandMaskingSnrDb?: number | null };
  } | null;
  renderedMotionStatus?: UnifiedQaStatus;
  renderedMotionIssuesCount?: number;
  creativeQaStatus?: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL' | 'NOT_RUN';
  creativeQaIssuesCount?: number;
  previewPath: string;
  contactSheetPath: string;
  renderLogPath: string;
  bundleLitePath?: string | null;
}): CompactQaSummary {
  const spaceQaWarnings = [...input.spaceQa.automatedChecks.checks, ...input.spaceQa.explainerChecks]
    .filter((c) => c.status === 'warn' || c.status === 'fail')
    .map((c) => ({ id: c.id, status: c.status, details: c.details }));
  return {
    automatedQaStatus: input.unifiedQa?.automatedStatus ?? input.spaceQa.overallStatus,
    overallQaStatus: input.unifiedQa?.overallStatus ?? input.spaceQa.overallStatus,
    renderedVisualQaStatus: input.renderedVisualStatus ?? 'NOT_RUN',
    hookQaStatus: input.hookQaStatus ?? 'NOT_RUN',
    failedHardGates: input.unifiedQa?.failedHardGates ?? [],
    notRunGates: input.unifiedQa?.notRunGates ?? [],
    spaceQaStatus: input.spaceQa.overallStatus,
    spaceQaWarnings,
    audioQaVerdict: mapAudioQaStatusToVerdict(input.audioQa?.status ?? null),
    audioQaDetails: input.audioQa?.details ?? [],
    audioLoudnessLufs: input.audioQa?.loudness?.integratedLufs ?? null,
    audioHeadroomDb: input.audioQa?.minimumHeadroomDb ?? null,
    audioMixPreset: input.audioQaV2?.preset ?? null,
    audioQaV2Status: input.audioQaV2?.mixQualityStatus ?? 'NOT_RUN',
    audioBgmGapLu: input.audioQaV2?.metrics?.bgmToVoiceLufsGap ?? null,
    audioMaskingSnrDb: input.audioQaV2?.metrics?.speechBandMaskingSnrDb ?? null,
    audioHumanReviewStatus: input.audioQaV2?.humanListeningTest?.status ?? 'NOT_RUN',
    renderedMotionQaStatus: input.renderedMotionStatus ?? 'NOT_RUN',
    renderedMotionIssues: input.renderedMotionIssuesCount ?? 0,
    creativeQaStatus: input.creativeQaStatus ?? 'NOT_RUN',
    creativeQaIssues: input.creativeQaIssuesCount ?? 0,
    previewPath: input.previewPath,
    contactSheetPath: input.contactSheetPath,
    renderLogPath: input.renderLogPath,
    bundleLitePath: input.bundleLitePath ?? null,
  };
}

export interface ProductionStageOptions {
  nativeDonorStems?: boolean;
  root?: string;
  projectDir: string;
  outDir?: string;
  force?: boolean;
  allowFailQa?: boolean;
  concurrency?: number;
  previewScale?: number;
  visualQaStepFrames?: number;
  runtimeVersion?: string;
  mode?: ProductionMode;
  previewOnly?: boolean;
  bundle?: boolean;
  durationRange?: { min: number; max: number };
  imageFormat?: 'png' | 'jpeg';
  jpegQuality?: number;
  audioPreset?: AudioMixPreset;
  autoSoundDirection?: boolean;
  preferredBgmAssetId?: string;
}

export function stageEpisodePublicDir(root: string, briefId: string, outDir: string): string {
  const stagedDir = path.join(outDir, 'staged-public');
  const srcMaster = path.join(root, 'public/audio', briefId, 'master.wav');
  const destMaster = path.join(stagedDir, 'audio', briefId, 'master.wav');
  if (!fs.existsSync(srcMaster) || fs.statSync(srcMaster).size === 0) {
    throw new Error(`Missing or empty episode master audio for staging: ${srcMaster}`);
  }
  fs.mkdirSync(path.dirname(destMaster), { recursive: true });
  fs.copyFileSync(srcMaster, destMaster);
  if (!fs.existsSync(destMaster) || fs.statSync(destMaster).size === 0) {
    throw new Error(`Failed staging master audio to: ${destMaster}`);
  }
  return stagedDir;
}

function episodeMasterWav(root: string, briefId: string) {
  return path.join(root, 'public/audio', briefId, 'master.wav');
}

export function resolveDeliveryDir(root: string, projectId: string) {
  return path.join(root, 'out', 'deliveries', projectId);
}

function copyDelivery(source: string, target: string) {
  const content = hashFileIfExists(source);
  if (!content) throw new Error(`Missing delivery artifact: ${source}`);
  if (content === hashFileIfExists(target)) return;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const staging = `${target}.${randomUUID()}.tmp`;
  try {
    fs.copyFileSync(source, staging);
    fs.renameSync(staging, target);
  } finally {
    fs.rmSync(staging, { force: true });
  }
}

export function verifyEncodedVideo(
  videoPath: string,
  expected: { width: number; height: number; fps: number; durationSec?: number },
): {
  ok: boolean;
  videoPath: string;
  bytes: number;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  hasAudio: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!fs.existsSync(videoPath)) {
    return {
      ok: false,
      videoPath,
      bytes: 0,
      width: 0,
      height: 0,
      fps: 0,
      durationSec: 0,
      hasAudio: false,
      errors: [`Encoded video not found: ${videoPath}`],
    };
  }
  const bytes = fs.statSync(videoPath).size;
  if (bytes === 0) errors.push(`Encoded video is 0 bytes: ${videoPath}`);

  const raw = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate,avg_frame_rate', '-show_entries', 'format=duration', '-of', 'json', videoPath],
    { encoding: 'utf8', windowsHide: true },
  );
  const parsed = JSON.parse(raw) as {
    streams?: Array<{ codec_type?: string; width?: number; height?: number; r_frame_rate?: string; avg_frame_rate?: string }>;
    format?: { duration?: string };
  };
  const vStream = (parsed.streams ?? []).find((s) => s.codec_type === 'video');
  const aStream = (parsed.streams ?? []).find((s) => s.codec_type === 'audio');
  const width = Number(vStream?.width ?? 0);
  const height = Number(vStream?.height ?? 0);
  const parseRate = (rate?: string) => {
    if (!rate) return 0;
    const [n, d] = rate.split('/').map(Number);
    return d ? n / d : n || 0;
  };
  const fps = Number((parseRate(vStream?.avg_frame_rate) || parseRate(vStream?.r_frame_rate)).toFixed(2));
  const durationSec = Number(Number(parsed.format?.duration ?? 0).toFixed(2));
  const hasAudio = Boolean(aStream);

  if (width !== expected.width || height !== expected.height) {
    errors.push(`Resolution mismatch: got ${width}x${height}, expected ${expected.width}x${expected.height}.`);
  }
  if (Math.abs(fps - expected.fps) > 0.5) {
    errors.push(`FPS mismatch: got ${fps}, expected ${expected.fps}.`);
  }
  if (!hasAudio) {
    errors.push('Missing audio stream in encoded video.');
  }
  if (expected.durationSec !== undefined && Math.abs(durationSec - expected.durationSec) > 1.25) {
    errors.push(`Duration mismatch: got ${durationSec}s, expected ~${expected.durationSec}s.`);
  }

  return {
    ok: errors.length === 0,
    videoPath,
    bytes,
    width,
    height,
    fps,
    durationSec,
    hasAudio,
    errors,
  };
}

export function preflightProject(options: ProductionStageOptions & { forMaster?: boolean }) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const errors: string[] = [];
  const warnings: string[] = [];
  let projectId = path.basename(projectDir);
  let previewPath = '';

  const requiredFiles = ['brief.json', 'source-ledger.json', 'claim-ledger.json'];
  for (const fn of requiredFiles) {
    if (!fs.existsSync(path.join(projectDir, fn))) {
      errors.push(`Missing required file: ${fn}`);
    }
  }

  if (errors.length === 0) {
    try {
      let brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
      projectId = brief.id;
      const sourceLedger = SourceLedgerSchema.parse(readJson(path.join(projectDir, 'source-ledger.json')));
      const claimLedger = ClaimLedgerSchema.parse(readJson(path.join(projectDir, 'claim-ledger.json')));
      if (sourceLedger.sources.length === 0) errors.push('source-ledger.json has 0 sources.');
      if (claimLedger.claims.length === 0) errors.push('claim-ledger.json has 0 claims.');
      const hook = readHookPlan(projectDir);
      if (hook) {
        const resolved = options.forMaster ? hook : finishDraftHook(hook, brief);
        brief = options.forMaster ? brief : applyHookPlan(brief, resolved);
        errors.push(...evaluateHookPlan({ plan: resolved, brief,
          payoffClaimIds: claimLedger.claims.filter((claim) => claim.shotIds.includes(resolved.payoffShotId)).map((claim) => claim.id),
        }).issues.map(({ code, detail }) => `[${code}] ${detail}`));
        if (!options.forMaster && loadOrCreateProductionState(projectDir, brief.id).productionLockTag === TOMHUNG_PRODUCTION_LOCK &&
            !normalizeHook(resolved.spokenText).startsWith(normalizeHook(resolved.centralQuestion))) {
          warnings.push('[HOOK_SPOKEN_OPENING] Prefer the central question as the first spoken sentence.');
        }
        if (options.forMaster) {
          const qaOut = resolveOutDir(root, brief.id, options.outDir);
          try { assertHookReviewPassed(projectDir, qaOut, path.join(qaOut, resolvePreviewNames(brief.id).video)); }
          catch (err) { errors.push(err instanceof Error ? err.message : String(err)); }
        }
      }

      const { visualRegistry, audioRegistry } = loadRegistries(root);
      const assetRes = resolveProjectAssets(brief, visualRegistry, audioRegistry);
      if (!assetRes.okForProduction) {
        errors.push(`Unregistered/invalid assets detected for ${brief.id}.`);
      }

      const visPolicy = brief.visibilityPolicy ?? DEFAULT_PRODUCTION_VISIBILITY_POLICY;
      if (
        visPolicy.showSourceAttribution ||
        visPolicy.showTechnicalAnnotations ||
        visPolicy.showDebugOverlay ||
        visPolicy.showScaleDisclaimerWhenRequired
      ) {
        errors.push(
          'Clean Visual visibilityPolicy violation: source attribution, technical annotations, debug overlay, and default scale disclaimer must be false in production.',
        );
      }

      const viRead = checkVietnameseReadability(brief);
      for (const issue of viRead.issues) {
        if (issue.severity === 'error') {
          errors.push(`[${issue.code}] ${issue.shotId}/${issue.cueId}: ${issue.message}`);
        } else {
          warnings.push(`[${issue.code}] ${issue.shotId}/${issue.cueId}: ${issue.message}`);
        }
      }

      if (brief.style === 'cosmic-motion-v1' && brief.shots.length >= 4) {
        const hostShots = brief.shots.map((s) =>
          Boolean(s.motionScene?.objects?.some((o) => o.kind === 'tomhung-cosmic-v1' && (o.opacity ?? 1) > 0.05)),
        );
        const hostCount = hostShots.filter(Boolean).length;
        const hasHook = hostShots[0] ?? false;
        const hasPayoff = hostShots[hostShots.length - 1] ?? false;
        const hasMid = hostShots.slice(1, -1).some(Boolean);
        if (hostCount < 3 || !hasHook || !hasMid || !hasPayoff) {
          errors.push(
            `Brand Acting check failed (${hostCount}/${brief.shots.length} host shots; hook=${hasHook}, mid=${hasMid}, payoff=${hasPayoff}). Include tomhung-cosmic-v1 in hook, mid-explanation, and payoff.`,
          );
        }
      }

      const outDir = resolveOutDir(root, brief.id, options.outDir);
      previewPath = path.join(outDir, resolvePreviewNames(brief.id).video);

      if (options.forMaster) {
        if (brief.style === 'cosmic-motion-v1') {
          const music = musicReleaseReadiness(root, outDir, episodeMasterWav(root, brief.id), previewPath, audioRegistry);
          errors.push(...music.errors);
        }
        const state = loadOrCreateProductionState(projectDir, brief.id);
        const currentPreviewHash = hashFileIfExists(previewPath);
        const currentBriefHash = hashFileIfExists(path.join(projectDir, 'brief.json'));
        const currentRuntimeVersion = options.runtimeVersion ?? MOTION_RUNTIME_VERSION;
        try {
          assertMasterRenderAllowed(state, currentPreviewHash, currentBriefHash, currentRuntimeVersion);
          if (brief.style === 'cosmic-motion-v1') {
            assertCurrentPreviewQa(projectDir, outDir, previewPath, episodeMasterWav(root, brief.id), Boolean(hook));
          }
        } catch (err) {
          errors.push(err instanceof Error ? err.message : String(err));
        }
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  return {
    ok: errors.length === 0,
    projectId,
    forMaster: Boolean(options.forMaster),
    previewPath: previewPath ? toRel(root, previewPath) : null,
    errors,
    warnings,
  };
}

export function resolveOutDir(root: string, projectId: string, outOverride?: string): string {
  if (outOverride) return path.resolve(root, outOverride);
  return path.resolve(root, projectId === 'cosmic-pilot-sun-vanish' ? 'out/cosmic-pilot-short' : `out/${projectId}`);
}

export function resolvePreviewNames(projectId: string): { video: string; sheet: string } {
  switch (projectId) {
    case 'cosmic-ep02-black-hole':
      return { video: 'video02-preview.mp4', sheet: 'video02-contact-sheet.webp' };
    case 'cosmic-ep03-saturn-rings':
      return { video: 'video03-preview.mp4', sheet: 'video03-contact-sheet.webp' };
    case 'cosmic-ep04-venus-heat':
      return { video: 'video04-preview.mp4', sheet: 'video04-contact-sheet.webp' };
    case 'cosmic-pilot-sun-vanish':
      return { video: 'pilot-v2-polished-preview.mp4', sheet: 'pilot-v2-contact-sheet.webp' };
    default:
      return { video: 'preview.mp4', sheet: 'contact-sheet.webp' };
  }
}

function readJson(p: string): unknown {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function loadRegistries(root: string) {
  const visualRegistry = VisualRegistrySchema.parse(
    readJson(path.join(root, 'assets/visual.registry.json')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    readJson(path.join(root, 'assets/audio.registry.json')),
  );
  return { visualRegistry, audioRegistry };
}

function readSpeechSettingsIfPresent(projectDir: string): Record<string, { pronunciationMap?: Record<string, string> }> {
  const p = path.join(projectDir, 'speech-settings.json');
  if (!fs.existsSync(p)) return {};
  return readJson(p) as Record<string, { pronunciationMap?: Record<string, string> }>;
}

function toRel(root: string, absPath: string): string {
  return path.relative(root, absPath).replace(/\\/g, '/');
}

export function initProject(options: {
  root?: string;
  projectDir: string;
  topic: string;
  title?: string;
  mode?: ProductionMode;
  durationRange?: { min: number; max: number };
  audioPreset?: AudioMixPreset;
}): {
  projectDir: string;
  createdFiles: string[];
  projectId: string;
  mode: ProductionMode;
  duplicationWarning: { duplicate: boolean; exactTopic?: string; relatedTopics: string[] } | null;
} {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const projectId = path.basename(projectDir);
  const title = options.title ?? options.topic;
  const mode: ProductionMode = options.mode ?? 'quality';
  const durationRange = options.durationRange ?? { min: 45, max: 60 };
  const audioPreset: AudioMixPreset = options.audioPreset ?? 'cinematic-balanced';
  const presetCfg = AUDIO_MIX_PRESETS[audioPreset];
  fs.mkdirSync(projectDir, { recursive: true });

  let duplicationWarning: { duplicate: boolean; exactTopic?: string; relatedTopics: string[] } | null = null;
  if (fs.existsSync(path.join(root, 'memory', 'brand-memory.json'))) {
    const memory = loadStudioMemory(root);
    const dup = checkTopicDuplication(options.topic, memory.topicHistory);
    if (dup.duplicate || dup.relatedMatches.length > 0) {
      duplicationWarning = {
        duplicate: dup.duplicate,
        exactTopic: dup.exactMatch?.topic,
        relatedTopics: dup.relatedMatches.map((m) => m.topic),
      };
    }
  }

  const createdFiles: string[] = [];
  const ensureFile = (name: string, content: string) => {
    const p = path.join(projectDir, name);
    if (!fs.existsSync(p)) {
      writeFileAtomic(p, content);
      createdFiles.push(toRel(root, p));
    }
  };

  ensureFile(hookPlanFile, JSON.stringify(createDraftHookPlan(options.topic, title), null, 2) + '\n');

  ensureFile(
    'script.md',
    `# ${title}\n\n- **Project:** \`${projectId}\`\n- **Format:** YouTube Shorts \`1080×1920\`, \`30 FPS\`\n- **Câu hỏi trung tâm:** *${options.topic}*\n\n> Offline brief mode: populate \`brief.json\`, \`source-ledger.json\`, and \`claim-ledger.json\`, then run \`npm.cmd run produce -- run ${toRel(root, projectDir)}\`.\n`,
  );

  ensureFile(
    'source-ledger.json',
    `${JSON.stringify(
      {
        schemaVersion: '1.0',
        projectId,
        verifiedAt: new Date().toISOString().slice(0, 10),
        sources: [
          {
            id: 'SRC-NASA-PRIMARY',
            publisher: 'NASA Science',
            title: options.topic,
            url: 'https://science.nasa.gov/',
            httpStatus: 200,
            factsSupported: [`Replace with verified NASA/ESA/NOAA facts for: ${options.topic}`],
          },
        ],
      },
      null,
      2,
    )}\n`,
  );

  ensureFile(
    'claim-ledger.json',
    `${JSON.stringify(
      {
        schemaVersion: '1.0',
        projectId,
        claims: [
          {
            id: 'CL-01',
            statement: `Verified core statement for: ${options.topic}`,
            category: 'scientific-fact',
            sourceIds: ['SRC-NASA-PRIMARY'],
            sourceUrls: ['https://science.nasa.gov/'],
            applicabilityConditions: 'Update applicability conditions before production run.',
            confidence: 'high',
            shotIds: ['s01_hook', 's02_mechanism', 's03_payoff'],
          },
        ],
      },
      null,
      2,
    )}\n`,
  );

  const briefTemplate = BriefSchema.parse({
    schemaVersion: '2.0',
    id: projectId,
    title,
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 910,
    style: 'cosmic-motion-v1',
    timingSource: 'aligned-vo',
    captionMode: 'karaoke',
    showProgressBar: true,
    showTitleBanner: false,
    visibilityPolicy: DEFAULT_PRODUCTION_VISIBILITY_POLICY,
    rhythmicAudio: {
      masteringPreset: presetCfg.masteringPreset,
      audioMixPreset: audioPreset,
      autoSoundDirection: presetCfg.autoSoundDirection,
      maxSfxGainDb: presetCfg.maxSfxGainDb,
      minVoHeadroomDb: presetCfg.minVoHeadroomDb,
      breathPockets: [],
      semanticCues: [],
    },
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 54,
      color: '#FFF6E8',
      highlight: '#FFD42A',
      outline: '#061821',
      outlineWidth: 8,
      lineSpacing: 1.24,
      maxLines: 2,
      safeZone: 'mobile-9x16',
    },
    shots: [
      {
        id: 's01_hook',
        chapterId: 'ch01_hook',
        narrativePurpose: `3-second curiosity hook introducing ${options.topic}`,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'surprised',
        camera: 'push',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        role: 'narrator',
        voiceId: 'voice-tomhung',
        dialogueText: `${title}`,
        events: [],
        editing: { trimVoSilence: true, leadInMs: 80, tailOutMs: 140, cameraMotif: 'establish' },
        audioCues: { ambience: 'deep-space-bed', scoreMood: TOMHUNG_RELEASE_BGM, cinematicSfx: [{ id: 'cosmic-whoosh', frame: 2, volume: 0.54 }] },
        cosmicScene: {
          template: 'starfield-hook',
          layout: 'full-bleed-hero',
          headline: title.toUpperCase().slice(0, 72),
          claimIds: ['CL-01'],
          showGuideProbe: false,
          bodies: [{ id: 'primary-body', label: options.topic.slice(0, 48), kind: 'planet', color: '#F5A623', radiusPct: 28 }],
        },
      },
      {
        id: 's02_mechanism',
        chapterId: 'ch01_hook',
        narrativePurpose: 'Explain core physical mechanism',
        background: 'gravity-grid',
        character: 'tomhung-cosmic-v1',
        motion: 'orbit',
        expression: 'focused',
        camera: 'static',
        transitionIn: { type: 'fade', overlapFrames: 6 },
        role: 'narrator',
        voiceId: 'voice-tomhung',
        dialogueText: 'Cơ chế vật lý quyết định hiện tượng này.',
        events: [],
        editing: { trimVoSilence: true, leadInMs: 80, tailOutMs: 140 },
        audioCues: { ambience: 'deep-space-bed', scoreMood: TOMHUNG_RELEASE_BGM, cinematicSfx: [{ id: 'cosmic-pop', frame: 6, volume: 0.54 }] },
        cosmicScene: {
          template: 'gravity-well',
          layout: 'immersive-diagram',
          headline: 'CƠ CHẾ VẬT LÝ',
          claimIds: ['CL-01'],
          showGuideProbe: false,
        },
      },
      {
        id: 's03_payoff',
        chapterId: 'ch02_payoff',
        narrativePurpose: 'Answer central question concisely',
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'orbit',
        expression: 'happy',
        camera: 'pull',
        transitionIn: { type: 'fade', overlapFrames: 6 },
        role: 'narrator',
        voiceId: 'voice-tomhung',
        dialogueText: 'Tóm lại, nguyên lý tự nhiên lý giải trọn vẹn câu hỏi ban đầu.',
        events: [],
        editing: { trimVoSilence: true, leadInMs: 100, tailOutMs: 220 },
        audioCues: { ambience: 'deep-space-bed', scoreMood: TOMHUNG_RELEASE_BGM, cinematicSfx: [{ id: 'cosmic-scale-ping', frame: 6, volume: 0.56 }] },
        cosmicScene: {
          template: 'timeline-sweep',
          layout: 'cinematic-data',
          headline: 'KẾT LUẬN',
          claimIds: ['CL-01'],
          showGuideProbe: false,
        },
      },
    ],
  });

  ensureFile('brief.json', `${JSON.stringify(briefTemplate, null, 2)}\n`);
  ensureFile(
    'comprehension-questions.json',
    `${JSON.stringify(
      [
        {
          id: 'cq_01_central',
          question: options.topic,
          expectedTakeaway: 'Replace with clear takeaway proved visually in the payoff shot.',
          shotId: 's01_hook',
          verifiedByChannel: 'multi-channel',
        },
      ],
      null,
      2,
    )}\n`,
  );
  const state = loadOrCreateProductionState(projectDir, projectId);
  state.topic = options.topic;
  state.mode = mode;
  state.targetDurationSec = durationRange;
  state.pendingStages = [
    'validate',
    'asset-plan',
    'speech',
    'compile',
    'mix',
    'qa',
    'preview',
    'contact-sheet',
    'publish-package',
  ];
  state.runtimeLock = { version: MOTION_RUNTIME_VERSION };
  state.productionLockTag ??= TOMHUNG_PRODUCTION_LOCK;
  saveProductionState(projectDir, state);
  createdFiles.push(toRel(root, path.join(projectDir, 'production-state.json')));
  return { projectDir, createdFiles, projectId, mode, duplicationWarning };
}

export function validateProject(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const t0 = performance.now();
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const sourceLedger = SourceLedgerSchema.parse(readJson(path.join(projectDir, 'source-ledger.json')));
  const claimLedger = ClaimLedgerSchema.parse(readJson(path.join(projectDir, 'claim-ledger.json')));
  const { visualRegistry, audioRegistry } = loadRegistries(root);
  const state = loadOrCreateProductionState(projectDir, brief.id);
  const inputHash = stableHash({ brief, sourceLedger, claimLedger });

  if (!options.force && canSkipStage(state, 'validate', inputHash, root)) {
    return { brief, sourceLedger, claimLedger, visualRegistry, audioRegistry, state, cacheStatus: 'hit' as const };
  }

  const assetResolution = resolveProjectAssets(brief, visualRegistry, audioRegistry);
  if (!assetResolution.okForProduction) {
    throw new Error(`Asset resolution failed for ${brief.id}`);
  }
  state.status = 'script-ready';
  recordStageCompletion(state, 'validate', {
    inputHash,
    wallMs: performance.now() - t0,
    cacheStatus: 'miss',
    outputs: [
      toRel(root, path.join(projectDir, 'brief.json')),
      toRel(root, path.join(projectDir, 'source-ledger.json')),
      toRel(root, path.join(projectDir, 'claim-ledger.json')),
    ],
  });
  saveProductionState(projectDir, state);
  return { brief, sourceLedger, claimLedger, visualRegistry, audioRegistry, state, cacheStatus: 'miss' as const };
}

export function planProjectAssets(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const { visualRegistry, audioRegistry } = loadRegistries(root);
  const state = loadOrCreateProductionState(projectDir, brief.id);
  const t0 = performance.now();
  const inputHash = stableHash({
    shots: brief.shots.map((s) => ({
      id: s.id,
      style: brief.style,
      character: s.character,
      background: s.background,
      motion: s.motion,
      voiceId: s.voiceId,
      audioCues: s.audioCues,
      template: s.cosmicScene?.template,
    })),
  });

  if (!options.force && canSkipStage(state, 'asset-plan', inputHash, root)) {
    return { skipped: true, cacheStatus: 'hit' as const };
  }

  const resolution = resolveProjectAssets(brief, visualRegistry, audioRegistry);
  const resolutionPath = path.join(projectDir, 'asset-resolution.json');
  writeFileAtomic(resolutionPath, `${JSON.stringify(resolution, null, 2)}\n`);

  const planPath = path.join(projectDir, 'asset-plan.json');
  const templates = [...new Set(brief.shots.map((s) => s.cosmicScene?.template).filter(Boolean))];
  const visualAssets = [...new Set([
    brief.style,
    ...brief.shots.flatMap((s) => [s.character, s.background]),
  ])];
  const audioAssets = [...new Set(
    brief.shots.flatMap((s) => [
      s.voiceId,
      s.audioCues?.ambience,
      s.audioCues?.scoreMood,
      ...(s.audioCues?.cinematicSfx?.map((c) => c.id) ?? []),
    ]).filter((x): x is string => Boolean(x)),
  )];
  writeFileAtomic(
    planPath,
    `${JSON.stringify(
      {
        schemaVersion: '1.0',
        projectId: brief.id,
        status: resolution.okForProduction ? 'ready-for-production' : 'blocked',
        stylePack: brief.style,
        reusedTemplates: templates,
        newTemplatesRequired: [],
        reusedVisualAssets: visualAssets,
        newVisualAssetsRequired: [],
        reusedAudioAssets: audioAssets,
        newAudioAssetsRequired: [],
      },
      null,
      2,
    )}\n`,
  );

  recordStageCompletion(state, 'asset-plan', {
    inputHash,
    wallMs: performance.now() - t0,
    cacheStatus: 'miss',
    outputs: [toRel(root, resolutionPath), toRel(root, planPath)],
  });
  saveProductionState(projectDir, state);
  return { skipped: false, cacheStatus: 'miss' as const, resolution };
}

export async function synthesizeProjectSpeech(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const briefPath = path.join(projectDir, 'brief.json');
  const brief = BriefSchema.parse(readJson(briefPath));
  const speechSettings = readSpeechSettingsIfPresent(projectDir);
  const state = loadOrCreateProductionState(projectDir, brief.id);
  const inputHash = stableHash({
    shots: brief.shots.map((s) => ({
      id: s.id,
      dialogueText: s.dialogueText,
      voiceId: s.voiceId,
      role: s.role,
      silent: s.silent,
    })),
    speechSettings,
  });

  const voManifestPath = path.join(projectDir, 'vo.manifest.json');
  if (!options.force && canSkipStage(state, 'speech', inputHash, root)) {
    const manifest = VoManifestSchema.parse(readJson(voManifestPath));
    return { manifest, synthCacheHits: manifest.utterances.length, alignCacheHits: manifest.utterances.length, wallMs: 0, cacheStatus: 'hit' as const };
  }

  process.env.HF_HUB_OFFLINE = '1';
  const t0 = performance.now();
  const { manifest, stats } = await generateVoManifest({
    briefFile: briefPath,
    backend: 'onnx',
    candidate: 'faster-base',
  });
  const wallMs = performance.now() - t0;
  const synthCacheHits = stats.shots.filter((s) => s.synthesisCache === 'hit').length;
  const alignCacheHits = stats.shots.filter((s) => s.alignmentCache === 'hit').length;

  recordStageCompletion(state, 'speech', {
    inputHash,
    wallMs,
    cacheStatus: synthCacheHits === stats.shots.length && stats.shots.length > 0 ? 'hit' : 'miss',
    outputs: [toRel(root, voManifestPath)],
  });
  saveProductionState(projectDir, state);
  return { manifest, synthCacheHits, alignCacheHits, wallMs, cacheStatus: 'miss' as const };
}

export function compileAndMixProject(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  prepareProjectHook(projectDir);
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const outDir = resolveOutDir(root, brief.id, options.outDir);
  const voManifestPath = path.join(projectDir, 'vo.manifest.json');
  const voManifest = VoManifestSchema.parse(readJson(voManifestPath));
  const { visualRegistry, audioRegistry } = loadRegistries(root);
  const state = loadOrCreateProductionState(projectDir, brief.id);

  const audioMasterWav = episodeMasterWav(root, brief.id);
  const audioMasterM4a = path.join(outDir, 'master-audio.m4a');
  const storyboardPath = path.join(projectDir, 'storyboard.json');
  const timelinePath = path.join(projectDir, 'timeline.json');
  const propsPath = path.join(outDir, 'render-props.json');
  const mixReportPath = path.join(outDir, 'mix-report.json');
  const srtPath = path.join(outDir, 'subtitles.srt');
  const sfxTimelinePath = path.join(outDir, 'sfx-event-timeline.json');
  const audioQaV2Path = path.join(outDir, 'audio-qa-v2-report.json');
  const stemsDir = path.join(outDir, 'stems');
  const nativeDonorStems = brief.id.endsWith('-lemo') && options.nativeDonorStems;
  // A cached full export can satisfy a Native donor request. A later request
  // for the full export of the same Native project must have its raw stems.
  const cachedStemProfileAvailable = !brief.id.endsWith('-lemo') ||
    (nativeDonorStems ? ['dialogue.wav', 'ambience.wav', 'bgm.wav', 'background.wav',
      'sfx.wav', 'underscore.wav', 'sfx-post-duck.wav'] :
      ['narration.wav', 'dialogue-track.wav', 'foley.wav', 'score.wav', 'cinematicSfx.wav'])
      .every((name) => (fs.statSync(path.join(stemsDir, name), { throwIfNoEntry: false })?.size ?? 0) > 0);

  const isCosmic = brief.style === 'cosmic-motion-v1';
  const effectivePreset: AudioMixPreset | undefined = isCosmic
    ? (options.audioPreset ?? brief.rhythmicAudio?.audioMixPreset ?? 'cinematic-balanced')
    : options.audioPreset;
  const effectiveAutoSoundDir = isCosmic
    ? (options.autoSoundDirection ??
        (options.audioPreset !== undefined
          ? options.audioPreset !== 'original-soft'
          : (brief.rhythmicAudio?.autoSoundDirection ?? effectivePreset !== 'original-soft')))
    : false;
  const preferredBgmAssetId = options.preferredBgmAssetId ?? state.preferredBgmAssetId ??
    (state.productionLockTag === TOMHUNG_PRODUCTION_LOCK ? TOMHUNG_RELEASE_BGM : undefined);
  if (preferredBgmAssetId && !audioRegistry.bgm.some(({ id }) => id === preferredBgmAssetId)) {
    throw new Error(`Unknown background music: ${preferredBgmAssetId}`);
  }
  state.preferredBgmAssetId = preferredBgmAssetId;

  const inputHash = stableHash({
    brief,
    voManifestHash: hashFileIfExists(voManifestPath),
    runtimeVersion: options.runtimeVersion ?? MOTION_RUNTIME_VERSION,
    effectivePreset: effectivePreset ?? null,
    effectiveAutoSoundDir,
    preferredBgmAssetId: preferredBgmAssetId ?? null,
  });

  if (
    !options.force &&
    canSkipStage(state, 'compile', inputHash, root) &&
    canSkipStage(state, 'mix', inputHash, root) &&
    cachedStemProfileAvailable &&
    (!isCosmic || musicMixIsCurrent(root, outDir, audioMasterWav, audioRegistry))
  ) {
    return {
      storyboard: readJson(storyboardPath),
      timeline: readJson(timelinePath),
      compileTimeMs: 0,
      mixWallMs: 0,
      cacheStatus: 'hit' as const,
      outDir,
    };
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.dirname(audioMasterWav), { recursive: true });

  const tCompile0 = performance.now();
  const storyboard = buildStoryboard(brief, voManifest);
  const storyboardJson = `${JSON.stringify(storyboard, null, 2)}\n`;
  writeFileAtomic(storyboardPath, storyboardJson);
  writeFileAtomic(path.join(outDir, 'storyboard.json'), storyboardJson);
  let timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  if (preferredBgmAssetId && !effectiveAutoSoundDir) {
    timeline.scoreSpans = timeline.scoreSpans?.map((span) => ({ ...span, assetId: preferredBgmAssetId }));
  }

  let useAudioQaV2 = false;
  if (effectivePreset) {
    const soundPreset: AudioMixPreset = effectiveAutoSoundDir ? effectivePreset : 'original-soft';
    const directed = applySoundDirection({
      timeline,
      brief,
      registry: audioRegistry,
      preset: soundPreset,
      seed: brief.seed,
      preferredBgmAssetId,
    });
    const presetCfg = AUDIO_MIX_PRESETS[effectivePreset];
    if (effectiveAutoSoundDir) {
      timeline = directed.timeline;
    } else {
      timeline = {
        ...timeline,
        sfxCues: timeline.sfxCues.map((c) => ({ ...c, volume: Math.min(c.volume, 0.028) })),
        scoreSpans: (timeline.scoreSpans ?? []).map((s) => ({ ...s, volume: Math.min(s.volume, 0.038) })),
        ambienceSpans: (timeline.ambienceSpans ?? []).map((a) => ({ ...a, volume: Math.min(a.volume, 0.016) })),
        rhythmicAudio: {
          masteringPreset: timeline.rhythmicAudio?.masteringPreset ?? presetCfg.masteringPreset,
          audioMixPreset: effectivePreset,
          autoSoundDirection: false,
          maxSfxGainDb: timeline.rhythmicAudio?.maxSfxGainDb ?? presetCfg.maxSfxGainDb,
          minVoHeadroomDb: timeline.rhythmicAudio?.minVoHeadroomDb ?? presetCfg.minVoHeadroomDb,
          breathPockets: timeline.rhythmicAudio?.breathPockets ?? [],
          semanticCues: timeline.rhythmicAudio?.semanticCues ?? [],
        },
      };
    }
    writeFileAtomic(
      sfxTimelinePath,
      `${JSON.stringify(
        {
          schemaVersion: '1.0',
          projectId: brief.id,
          preset: effectivePreset,
          autoSoundDirection: effectiveAutoSoundDir,
          summary: directed.summary,
          musicArc: directed.musicArc,
          sfxTimeline: directed.sfxTimeline,
        },
        null,
        2,
      )}\n`,
    );
    useAudioQaV2 = true;
  }

  const timelineJson = `${JSON.stringify(timeline, null, 2)}\n`;
  writeFileAtomic(timelinePath, timelineJson);
  writeFileAtomic(path.join(outDir, 'timeline.json'), timelineJson);
  const compileTimeMs = Number((performance.now() - tCompile0).toFixed(2));
  recordStageCompletion(state, 'compile', {
    inputHash,
    wallMs: compileTimeMs,
    cacheStatus: 'miss',
    outputs: [toRel(root, storyboardPath), toRel(root, timelinePath)],
  });

  const tMix0 = performance.now();
  const repeatMixWav = path.join(outDir, 'master-repeat.wav');
  execFileSync(
    process.execPath,
    [path.join(root, 'scripts/audio/mix-cinematic.ts'), timelinePath, repeatMixWav],
    { encoding: 'utf8', windowsHide: true },
  );
  const mixArgs = [
    path.join(root, 'scripts/audio/mix-cinematic.ts'),
    timelinePath,
    audioMasterWav,
    '--aac',
    audioMasterM4a,
    '--stems',
    stemsDir,
    '--subtitles',
    path.join(outDir, 'subtitles'),
    '--repeat-mix',
    repeatMixWav,
  ];
  if (nativeDonorStems) mixArgs.push('--native-donor-stems');
  if (fs.existsSync(voManifestPath)) {
    mixArgs.push('--manifest', voManifestPath);
  }
  if (useAudioQaV2) {
    mixArgs.push('--sfx-timeline', sfxTimelinePath, '--audio-qa-v2', audioQaV2Path);
  }
  const mixRaw = execFileSync(process.execPath, mixArgs, { encoding: 'utf8', windowsHide: true });
  if (isCosmic) recordMusicMix(root, outDir, audioMasterWav, audioRegistry);
  const mixWallMs = Math.round(performance.now() - tMix0);
  writeFileAtomic(mixReportPath, mixRaw);
  writeFileAtomic(
    propsPath,
    `${JSON.stringify({ timeline, masterAudioPath: `audio/${brief.id}/master.wav` }, null, 2)}\n`,
  );
  recordStageCompletion(state, 'mix', {
    inputHash,
    wallMs: mixWallMs,
    cacheStatus: 'miss',
    outputs: [
      toRel(root, audioMasterWav),
      toRel(root, audioMasterM4a),
      toRel(root, repeatMixWav),
      toRel(root, mixReportPath),
      toRel(root, propsPath),
      toRel(root, srtPath),
      ...(useAudioQaV2 ? [toRel(root, sfxTimelinePath), toRel(root, audioQaV2Path)] : []),
    ],
  });
  saveProductionState(projectDir, state);

  return { storyboard, timeline, compileTimeMs, mixWallMs, cacheStatus: 'miss' as const, outDir };
}

export function runProjectSpaceQa(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const sourceLedger = SourceLedgerSchema.parse(readJson(path.join(projectDir, 'source-ledger.json')));
  const claimLedger = ClaimLedgerSchema.parse(readJson(path.join(projectDir, 'claim-ledger.json')));
  const storyboard = buildStoryboard(
    brief,
    fs.existsSync(path.join(projectDir, 'vo.manifest.json'))
      ? VoManifestSchema.parse(readJson(path.join(projectDir, 'vo.manifest.json')))
      : undefined,
  );
  const timeline = readJson(path.join(projectDir, 'timeline.json')) as ReturnType<typeof compileTimeline>;
  const { visualRegistry, audioRegistry } = loadRegistries(root);
  const speechSettings = readSpeechSettingsIfPresent(projectDir);
  const voManifest = fs.existsSync(path.join(projectDir, 'vo.manifest.json'))
    ? VoManifestSchema.parse(readJson(path.join(projectDir, 'vo.manifest.json')))
    : undefined;
  const state = loadOrCreateProductionState(projectDir, brief.id);

  const inputHash = stableHash({
    briefHash: hashFileIfExists(path.join(projectDir, 'brief.json')),
    timelineHash: hashFileIfExists(path.join(projectDir, 'timeline.json')),
    sourceHash: hashFileIfExists(path.join(projectDir, 'source-ledger.json')),
    claimHash: hashFileIfExists(path.join(projectDir, 'claim-ledger.json')),
  });

  const qaPath = path.join(projectDir, 'qa-report.json');
  const pacingPath = path.join(projectDir, 'pacing-report.json');
  if (!options.force && canSkipStage(state, 'qa', inputHash, root)) {
    const existing = readJson(qaPath) as ReturnType<typeof runSpaceExplainerQa>;
    return { qa: existing, cacheStatus: 'hit' as const };
  }

  const t0 = performance.now();
  const qa = runSpaceExplainerQa({
    brief,
    storyboard,
    timeline,
    visualRegistry,
    audioRegistry,
    sourceLedger,
    claimLedger,
    speechSettings,
    voManifest,
  });
  writeFileAtomic(qaPath, `${JSON.stringify(qa, null, 2)}\n`);
  writeFileAtomic(pacingPath, `${JSON.stringify(qa.pacingReport, null, 2)}\n`);

  recordStageCompletion(state, 'qa', {
    inputHash,
    wallMs: performance.now() - t0,
    cacheStatus: 'miss',
    outputs: [toRel(root, qaPath), toRel(root, pacingPath)],
  });
  if (qa.overallStatus === 'FAIL') {
    state.status = 'qa-failed';
    state.lastError = 'Space Explainer QA failed';
  }
  saveProductionState(projectDir, state);
  return { qa, cacheStatus: 'miss' as const };
}

export function renderProjectPreview(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const outDir = resolveOutDir(root, brief.id, options.outDir);
  const names = resolvePreviewNames(brief.id);
  const previewPath = path.join(outDir, names.video);
  const sheetPath = path.join(outDir, names.sheet);
  const propsPath = path.join(outDir, 'render-props.json');
  const state = loadOrCreateProductionState(projectDir, brief.id);
  const previewScale = options.previewScale ?? 0.5;
  const runtimeVersion = options.runtimeVersion ?? MOTION_RUNTIME_VERSION;

  const inputHash = stableHash({
    briefHash: hashFileIfExists(path.join(projectDir, 'brief.json')),
    propsHash: hashFileIfExists(propsPath),
    masterWavHash: hashFileIfExists(path.join(root, 'public/audio', brief.id, 'master.wav')),
    runtimeVersion,
    previewScale,
  });

  let previewWallMs = 0;
  let previewCache: 'hit' | 'miss' = 'hit';
  const registry = brief.style === 'cosmic-motion-v1' ? loadRegistries(root).audioRegistry : undefined;
  const masterWav = episodeMasterWav(root, brief.id);
  const staleMusicPreview = registry && musicMixIsCurrent(root, outDir, masterWav, registry) &&
    !musicReleaseReadiness(root, outDir, masterWav, previewPath, registry).mixedPreviewVerified;
  if (options.force || staleMusicPreview || !canSkipStage(state, 'preview', inputHash, root)) {
    state.status = 'rendering';
    saveProductionState(projectDir, state);

    const stagedPublicDir = stageEpisodePublicDir(root, brief.id, outDir);
    const t0 = performance.now();
    const remotionBin = path.join(root, 'node_modules/@remotion/cli/remotion-cli.js');
    const imageFormat = options.imageFormat ?? 'png';
    const args = [
      remotionBin,
      'render',
      'src/index.ts',
      'Demo',
      previewPath,
      '--props',
      propsPath,
      '--public-dir',
      stagedPublicDir,
      `--scale=${previewScale}`,
      `--concurrency=${options.concurrency ?? 3}`,
      `--image-format=${imageFormat}`,
    ];
    if (imageFormat === 'jpeg' && options.jpegQuality !== undefined) {
      args.push(`--jpeg-quality=${Math.max(1, Math.min(100, Math.round(options.jpegQuality)))}`);
    }
    if (fs.existsSync(DEFAULT_CHROME)) {
      args.push('--browser-executable', DEFAULT_CHROME);
    }
    const renderLogPath = path.join(outDir, 'render-preview.log');
    execFileSync(
      process.execPath,
      [path.join(root, 'scripts/production/render-compact-log.mjs'), renderLogPath, ...args],
      { cwd: root, stdio: 'inherit' },
    );
    previewWallMs = Math.round(performance.now() - t0);
    previewCache = 'miss';
    if (registry &&
        stableHash((readJson(propsPath) as { timeline: unknown }).timeline) === stableHash(readJson(path.join(outDir, 'timeline.json')))) {
      recordMusicPreview(root, outDir, masterWav, previewPath, registry);
    }
    if (state.approval.status === 'approved' && state.approval.previewHash !== hashFileIfExists(previewPath)) {
      state.approval = { status: 'pending', approvedBy: null, approvedAt: null, previewHash: null,
        notes: 'Preview changed and requires a new human review.' };
    }
    recordStageCompletion(state, 'preview', {
      inputHash,
      wallMs: previewWallMs,
      cacheStatus: 'miss',
      outputs: [toRel(root, previewPath)],
    });
  } else {
    previewWallMs = state.stages.preview?.wallMs ?? 0;
  }

  const sheetHash = stableHash({
    previewHash: hashFileIfExists(previewPath),
  });
  if (options.force || !canSkipStage(state, 'contact-sheet', sheetHash, root)) {
    const timeline = readJson(path.join(projectDir, 'timeline.json')) as ReturnType<typeof compileTimeline>;
    const tSheet0 = performance.now();
    buildVideoContactSheet({
      root,
      timeline,
      videoPath: previewPath,
      outSheetPath: sheetPath,
    });
    recordStageCompletion(state, 'contact-sheet', {
      inputHash: sheetHash,
      wallMs: performance.now() - tSheet0,
      cacheStatus: 'miss',
      outputs: [toRel(root, sheetPath)],
    });
  }

  if (state.status !== 'qa-failed' && state.status !== 'approved' && state.status !== 'master-rendered') {
    state.status = 'awaiting-approval';
  }
  saveProductionState(projectDir, state);

  return {
    previewPath,
    sheetPath,
    previewBytes: fs.statSync(previewPath).size,
    previewWallMs,
    cacheStatus: previewCache,
  };
}

export function buildProjectPublishPackage(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const outDir = resolveOutDir(root, brief.id, options.outDir);
  const sourceLedger = SourceLedgerSchema.parse(readJson(path.join(projectDir, 'source-ledger.json')));
  const { visualRegistry, audioRegistry } = loadRegistries(root);
  const timeline = readJson(path.join(projectDir, 'timeline.json')) as ReturnType<typeof compileTimeline>;
  const state = loadOrCreateProductionState(projectDir, brief.id);

  const inputHash = stableHash({
    briefHash: hashFileIfExists(path.join(projectDir, 'brief.json')),
    sourceHash: hashFileIfExists(path.join(projectDir, 'source-ledger.json')),
    srtHash: hashFileIfExists(path.join(outDir, 'subtitles.srt')),
    previewHash: hashFileIfExists(path.join(outDir, resolvePreviewNames(brief.id).video)),
    timelineHash: hashFileIfExists(path.join(projectDir, 'timeline.json')),
    musicCatalogHash: stableHash(audioRegistry.bgm),
    layoutVersion: 3,
    hookPlanHash: hashFileIfExists(path.join(projectDir, hookPlanFile)),
    approval: state.approval,
  });

  const metaPath = path.join(projectDir, 'publish-package/metadata.json');
  if (!options.force && canSkipStage(state, 'publish-package', inputHash, root)) {
    return { metadata: readJson(metaPath), cacheStatus: 'hit' as const };
  }

  const t0 = performance.now();
  const { metadata } = generatePublishPackage({
    root,
    projectDir,
    outDir,
    brief,
    sourceLedger,
    visualRegistry,
    audioRegistry,
    durationSec: Number((timeline.totalFrames / timeline.fps).toFixed(2)),
    productionState: state,
    timeline,
  });

  recordStageCompletion(state, 'publish-package', {
    inputHash,
    wallMs: performance.now() - t0,
    cacheStatus: 'miss',
    outputs: [
      toRel(root, metaPath),
      toRel(root, path.join(projectDir, 'publish-package/description.txt')),
      toRel(root, path.join(projectDir, 'publish-package/source-credits.md')),
      toRel(root, path.join(projectDir, 'publish-package/credits-and-licenses.md')),
      toRel(root, path.join(projectDir, 'publish-package/titles.json')),
      toRel(root, path.join(projectDir, 'publish-package/hashtags.txt')),
    ],
  });
  saveProductionState(projectDir, state);
  return { metadata, cacheStatus: 'miss' as const };
}

export async function runFullProduction(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const mode: ProductionMode = options.mode ?? 'quality';
  const tAll0 = performance.now();
  const hookPlan = prepareProjectHook(projectDir);

  const pre = preflightProject({ ...options, forMaster: false });
  if (!pre.ok) {
    throw new Error(`Preflight failed for ${pre.projectId}: ${pre.errors.join(' | ')}`);
  }

  const valRes = validateProject(options);
  planProjectAssets(options);
  const speechRes = await synthesizeProjectSpeech(options);
  const mixRes = compileAndMixProject(options);
  const tQa0 = performance.now();
  const qaRes = runProjectSpaceQa(options);

  if (qaRes.qa.overallStatus === 'FAIL' && !options.allowFailQa) {
    throw new Error(`QA failed for ${valRes.brief.id}: check ${toRel(root, path.join(projectDir, 'qa-report.json'))}`);
  }

  const prevRes = renderProjectPreview(options);
  const tPub0 = performance.now();
  const pubRes = buildProjectPublishPackage(options);
  const publishWallMs = Math.round(performance.now() - tPub0);

  const outDir = resolveOutDir(root, valRes.brief.id, options.outDir);
  const deliveryDir = resolveDeliveryDir(root, valRes.brief.id);
  const releaseMusic = valRes.brief.style === 'cosmic-motion-v1' ?
    musicReleaseReadiness(root, outDir, episodeMasterWav(root, valRes.brief.id), prevRes.previewPath, valRes.audioRegistry) : undefined;
  const voManifest = VoManifestSchema.parse(readJson(path.join(projectDir, 'vo.manifest.json')));
  const timeline = readJson(path.join(projectDir, 'timeline.json')) as ReturnType<typeof compileTimeline>;
  const audioQaV2Path = path.join(outDir, 'audio-qa-v2-report.json');
  const audioQaV2Data = fs.existsSync(audioQaV2Path)
    ? (readJson(audioQaV2Path) as NonNullable<Parameters<typeof buildCompactQaSummary>[0]['audioQaV2']> &
      { issues?: { code: string; detail?: string; message?: string }[] })
    : null;

  let audioQaData: { status?: string; details?: string[]; loudness?: { integratedLufs?: number | null }; minimumHeadroomDb?: number | null } | null = null;
  let unifiedQa: Awaited<ReturnType<typeof runUnifiedTenLevelQa>> | undefined;
  let renderedVisualStatus: UnifiedQaStatus = 'NOT_RUN';
  let hookQaStatus: UnifiedQaStatus = 'NOT_RUN';
  let renderedMotionStatusSummary: UnifiedQaStatus = 'NOT_RUN';
  let renderedMotionIssuesCount = 0;
  let creativeQaStatusSummary: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL' | 'NOT_RUN' = 'NOT_RUN';
  let creativeQaIssuesCount = 0;

  if (valRes.brief.style === 'cosmic-motion-v1' || timeline.motionTimeline) {
    const timelinePath = path.join(projectDir, 'timeline.json');
    const advChromeOut = path.join(outDir, 'rendered-visual-qa.json');
    let renderedVisualQa: { status: UnifiedQaStatus; details: string[] };
    let renderedEvidence = null;
    if (mode === 'fast') {
      renderedVisualQa = {
        status: 'NOT_RUN',
        details: ['Fast preview mode skipped headless Chrome multi-viewport inspection.'],
      };
    } else {
      try {
        execFileSync(
          process.execPath,
          [
            path.join(root, 'scripts/qa/run-advanced-visual-qa.mjs'),
            timelinePath,
            advChromeOut,
            `--step-frames=${options.visualQaStepFrames ?? 3}`,
            '--no-fail-exit',
          ],
          { encoding: 'utf8', windowsHide: true },
        );
        const chromeJson = JSON.parse(fs.readFileSync(advChromeOut, 'utf8'));
        renderedVisualQa = {
          status: chromeJson.passed ? 'PASS' : 'FAIL',
          details: chromeJson.passed
            ? [
                `Chrome L2/L3 QA PASS across 540x960 (${chromeJson.viewports.preview540.samplingCoveragePct}% coverage) & 720x1280 (${chromeJson.viewports.preview720.samplingCoveragePct}% coverage).`,
              ]
            : [`Chrome QA FAIL: ${(chromeJson.errorCodes ?? []).join(', ')}`],
        };
        renderedEvidence = chromeJson.viewports?.preview540 ?? null;
      } catch (err) {
        renderedVisualQa = {
          status: 'FAIL',
          details: [err instanceof Error ? err.message : String(err)],
        };
      }
    }
    renderedVisualStatus = renderedVisualQa.status;
    let hookQa: { status: UnifiedQaStatus; details: string[] } | undefined;
    if (hookPlan) {
      const chrome = mode !== 'fast' && fs.existsSync(advChromeOut) ? readJson(advChromeOut) as {
        viewports: Record<string, { hookEvidence?: { issues: string[]; firstFullTitleFrame: number | null; samples: number } }>;
      } : undefined;
      const viewports = ['preview540', 'preview720'].map((id) => chrome?.viewports[id]?.hookEvidence);
      const composed = evaluateHookPlan({ plan: hookPlan, brief: valRes.brief, timeline,
        payoffClaimIds: valRes.claimLedger.claims.filter((claim) => claim.shotIds.includes(hookPlan.payoffShotId)).map((claim) => claim.id),
        renderedIssues: viewports.flatMap((viewport) => viewport?.issues ?? []),
      });
      hookQaStatus = composed.status === 'FAIL' ? 'FAIL' : renderedVisualStatus === 'FAIL' ? 'FAIL'
        : viewports.every((viewport) => viewport && viewport.samples > 0) ? 'PASS' : 'NOT_RUN';
      hookQa = { status: hookQaStatus, details: composed.issues.map(({ code, detail }) => `[${code}] ${detail}`) };
      if (!hookQa.details.length) hookQa.details.push(hookQaStatus === 'PASS'
        ? 'Both mobile viewports verified and aligned opening cues match the Hook Plan.'
        : 'Rendered hook verification unavailable or failed.');
      writeFileAtomic(path.join(outDir, 'hook-qa-report.json'), JSON.stringify({
        ...composed, status: hookQaStatus, viewports,
        briefSha256: hashFileIfExists(path.join(projectDir, 'brief.json')), timelineSha256: hashFileIfExists(timelinePath),
        previewSha256: hashFileIfExists(prevRes.previewPath),
      }, null, 2) + '\n');
    }

    const questionsPath = path.join(projectDir, 'comprehension-questions.json');
    const comprehensionQuestions: ComprehensionQuestion[] | undefined = fs.existsSync(questionsPath)
      ? (() => {
          const parsedQ = readJson(questionsPath);
          return Array.isArray(parsedQ) ? parsedQ : (parsedQ as { questions?: ComprehensionQuestion[] }).questions;
        })()
      : undefined;

    let renderedMotionQa: { status: UnifiedQaStatus; details: string[] } | undefined;
    if (mode !== 'fast' && fs.existsSync(prevRes.previewPath)) {
      try {
        const motionRes = runRenderedMotionQa({
          timeline,
          videoPath: prevRes.previewPath,
          outDir,
          rootDir: root,
          sampleFps: 6,
        });
        renderedMotionStatusSummary = motionRes.report.status;
        renderedMotionIssuesCount = motionRes.report.issues.length;
        renderedMotionQa = {
          status: motionRes.report.status,
          details:
            motionRes.report.issues.length > 0
              ? motionRes.report.issues.map((i) => `[${i.code}] ${i.message}`)
              : [
                  `Rendered motion PASS: camCoverage=${motionRes.report.metrics.cameraMotionCoveragePct}%, maxDwell=${motionRes.report.metrics.maxUnintendedStaticDwellSec}s, subjFlow=${motionRes.report.metrics.meanSubjectFlowPx ?? 'n/a'}px.`,
                ],
        };
      } catch (err) {
        renderedMotionStatusSummary = 'FAIL';
        renderedMotionIssuesCount = 1;
        renderedMotionQa = {
          status: 'FAIL',
          details: [err instanceof Error ? err.message : String(err)],
        };
      }
    }

    const creativeQa = runCreativeQa({
      brief: valRes.brief,
      timeline,
      voManifest,
      comprehensionQuestions,
    });
    creativeQaStatusSummary = creativeQa.status;
    creativeQaIssuesCount = creativeQa.issues.length;
    writeFileAtomic(path.join(outDir, 'creative-qa-report.json'), `${JSON.stringify(creativeQa, null, 2)}\n`);
    unifiedQa = await runUnifiedTenLevelQa({
      brief: valRes.brief,
      storyboard: buildStoryboard(valRes.brief, voManifest),
      timeline,
      visualRegistry: valRes.visualRegistry,
      audioRegistry: valRes.audioRegistry,
      sourceLedger: valRes.sourceLedger,
      claimLedger: valRes.claimLedger,
      voManifest,
      renderedVisualQa,
      hookQa,
      renderedMotionQa: renderedMotionQa ?? { status: 'NOT_RUN', details: ['Rendered motion QA was not executed.'] },
      renderedEvidence,
      audioMixQa: {
        status: releaseMusic?.mixedPreviewVerified === false ? 'FAIL' : audioQaV2Data?.mixQualityStatus ?? 'NOT_RUN',
        details: releaseMusic?.mixedPreviewVerified === false ? ['The preview could not be bound to the audio mix used by QA.']
          : audioQaV2Data?.issues?.map((i) => `${i.code}: ${i.detail ?? i.message ?? ''}`) ??
          (audioQaV2Data ? ['Audio QA 2.0 report included.'] : ['Audio QA 2.0 report unavailable.']),
      },
      creativeChecks: {
        status: creativeQa.status,
        details: creativeQa.issues.map((i) => `[${i.id}] ${i.message}`),
      },
      ...readProductionQaEvidence(root),
      audioMasterPath: path.join(root, 'public/audio', valRes.brief.id, 'master.wav'),
      audioStemsDir: path.join(outDir, 'stems'),
      repeatMixPath: path.join(outDir, 'master-repeat.wav'),
      comprehensionQuestions,
      requireHumanApproval: true,
    });
    writeFileAtomic(path.join(outDir, 'unified-qa-report.json'), `${JSON.stringify({ ...unifiedQa, releaseMusic }, null, 2)}\n`);
    writeFileAtomic(
      path.join(outDir, 'semantic-visual-qa.json'),
      `${JSON.stringify(unifiedQa.semanticVisual, null, 2)}\n`,
    );
    writeFileAtomic(path.join(outDir, 'audio-qa-report.json'), `${JSON.stringify(unifiedQa.level6, null, 2)}\n`);
    writePreviewQaEvidence(projectDir, outDir, prevRes.previewPath, episodeMasterWav(root, valRes.brief.id), Boolean(hookPlan));
    audioQaData = unifiedQa.level6;
  }
  const qaWallMs = Math.round(performance.now() - tQa0 -
    (prevRes.cacheStatus === 'miss' ? prevRes.previewWallMs : 0) - publishWallMs);

  const state = loadOrCreateProductionState(projectDir, valRes.brief.id);
  state.mode = mode;
  state.pendingStages = options.previewOnly ? ['human-approval'] : state.pendingStages;
  saveProductionState(projectDir, state);
  const previewSec = Number((prevRes.previewWallMs / 1000).toFixed(2));
  const benchmark = {
    schemaVersion: '2.0',
    version: 'phase11b',
    projectId: valRes.brief.id,
    shots: timeline.shots.length,
    totalFrames: timeline.totalFrames,
    fps: timeline.fps,
    totalDurationSec: Number((timeline.totalFrames / timeline.fps).toFixed(2)),
    voUtterances: voManifest.utterances.length,
    sfxCues: timeline.sfxCues.length,
    synthCacheHits: speechRes.synthCacheHits,
    alignCacheHits: speechRes.alignCacheHits,
    synthCacheHitRate: Number((speechRes.synthCacheHits / Math.max(1, voManifest.utterances.length)).toFixed(3)),
    alignCacheHitRate: Number((speechRes.alignCacheHits / Math.max(1, voManifest.utterances.length)).toFixed(3)),
    audioSynthWallMs: Math.round(speechRes.wallMs),
    compileTimeMs: mixRes.compileTimeMs,
    mixWallMs: mixRes.mixWallMs,
    qaWallMs: Math.max(0, qaWallMs),
    publishWallMs,
    previewRender540x960Sec: previewSec,
    previewBytes: prevRes.previewBytes,
    totalWallMs: Math.round(performance.now() - tAll0),
    qaStatus: unifiedQa?.automatedStatus ?? qaRes.qa.overallStatus,
    overallQaStatus: unifiedQa?.overallStatus ?? qaRes.qa.overallStatus,
    spaceQaStatus: qaRes.qa.overallStatus,
    renderedVisualQaStatus: renderedVisualStatus,
    hookQaStatus,
    musicLicenseStatus: releaseMusic?.status ?? 'NOT_RUN',
    renderedMotionQaStatus: renderedMotionStatusSummary,
    audioQaVerdict: mapAudioQaStatusToVerdict(audioQaData?.status),
    failedHardGates: unifiedQa?.failedHardGates ?? [],
    notRunGates: unifiedQa?.notRunGates ?? [],
    claimCoveragePct: qaRes.qa.claimCoveragePct,
    humanApprovalStatus: state.approval.status,
    shotTimingsSec: qaRes.qa.pacingReport.beats,
  };
  writeFileAtomic(path.join(projectDir, 'benchmark.json'), `${JSON.stringify(benchmark, null, 2)}\n`);
  const releaseReadinessPath = path.join(outDir, 'release-readiness.json');
  if (releaseMusic) {
    writeFileAtomic(releaseReadinessPath, JSON.stringify({
      musicLicenseGate: releaseMusic, previewQa: benchmark.qaStatus, humanApproval: state.approval.status,
      masterStatus: state.status === 'master-rendered' ? 'MASTER_RENDERED' : 'NOT_RUN',
      audioQaVerdict: benchmark.audioQaVerdict, autoPublishAllowed: false,
    }, null, 2) + '\n');
  }

  const bundle = options.bundle
    ? packageProjectBundle({
        root,
        projectDir: options.projectDir,
        zipPath: path.join(deliveryDir, 'review-lite.zip'),
        phase: 'standalone-production-lite',
        outDir: options.outDir,
        lite: true,
      })
    : undefined;
  const fullBundle = options.bundle
    ? packageProjectBundle({
        root,
        projectDir: options.projectDir,
        zipPath: path.join(deliveryDir, 'full-archive.zip'),
        phase: 'standalone-production',
        outDir: options.outDir,
        lite: false,
      })
    : undefined;

  const qaSummary = buildCompactQaSummary({
    spaceQa: qaRes.qa,
    unifiedQa,
    renderedVisualStatus,
    hookQaStatus,
    audioQa: audioQaData,
    audioQaV2: audioQaV2Data,
    renderedMotionStatus: renderedMotionStatusSummary,
    renderedMotionIssuesCount,
    creativeQaStatus: creativeQaStatusSummary,
    creativeQaIssuesCount,
    previewPath: toRel(root, prevRes.previewPath),
    contactSheetPath: toRel(root, prevRes.sheetPath),
    renderLogPath: toRel(root, path.join(outDir, 'render-preview.log')),
    bundleLitePath: bundle?.zipPath ?? null,
  });

  const deliverPreview = releaseMusic && ['PASS', 'PASS_WITH_WARNINGS'].includes(benchmark.qaStatus);
  if (deliverPreview) {
    copyDelivery(prevRes.previewPath, path.join(deliveryDir, 'preview.mp4'));
    copyDelivery(prevRes.sheetPath, path.join(deliveryDir, 'contact-sheet.webp'));
    copyDelivery(releaseReadinessPath, path.join(deliveryDir, 'release-readiness.json'));
    copyDelivery(path.join(outDir, previewQaEvidenceFile), path.join(deliveryDir, previewQaEvidenceFile));
  }
  return { benchmark, qa: qaRes.qa, qaSummary, state, publishPackage: pubRes.metadata, bundle, fullBundle,
    deliveryDir: deliverPreview ? toRel(root, deliveryDir) : null };
}

export function approveProjectPreview(options: {
  root?: string;
  projectDir: string;
  approvedBy: string;
  notes?: string;
  outDir?: string;
  runtimeVersion?: string;
}): ProductionState {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const outDir = resolveOutDir(root, brief.id, options.outDir);
  const previewPath = path.join(outDir, resolvePreviewNames(brief.id).video);
  assertHookReviewPassed(projectDir, outDir, previewPath);
  const previewHash = hashFileIfExists(previewPath);
  const briefHash = hashFileIfExists(path.join(projectDir, 'brief.json'));
  const runtimeVersion = options.runtimeVersion ?? MOTION_RUNTIME_VERSION;
  if (!previewHash) {
    throw new Error(`Cannot approve ${brief.id}: preview video missing at ${previewPath}`);
  }
  if (brief.style === 'cosmic-motion-v1' && readHookPlan(projectDir)) {
    assertCurrentPreviewQa(projectDir, outDir, previewPath, episodeMasterWav(root, brief.id), true);
  }

  const qaPath = path.join(projectDir, 'qa-report.json');
  if (fs.existsSync(qaPath)) {
    const qa = readJson(qaPath) as {
      overallStatus?: string;
      humanApproval?: { status: string; approvedBy: string | null; approvedAt: string | null; notes: string };
    };
    if (qa.overallStatus === 'FAIL') {
      throw new Error(`Cannot approve ${brief.id}: automated QA overallStatus is FAIL`);
    }
    qa.humanApproval = {
      status: 'approved',
      approvedBy: options.approvedBy,
      approvedAt: new Date().toISOString(),
      notes: options.notes ?? 'Approved via studio CLI.',
    };
    writeFileAtomic(qaPath, `${JSON.stringify(qa, null, 2)}\n`);
  }

  const state = loadOrCreateProductionState(projectDir, brief.id);
  state.approval = {
    status: 'approved',
    approvedBy: options.approvedBy,
    approvedAt: new Date().toISOString(),
    previewHash,
    briefHash,
    runtimeVersion,
    notes: options.notes ?? 'Approved via studio CLI.',
  };
  state.status = 'approved';
  saveProductionState(projectDir, state);
  buildProjectPublishPackage({ root, projectDir, outDir: options.outDir, force: true });
  return state;
}

function assertHookReviewPassed(projectDir: string, outDir: string, previewPath: string) {
  const plan = readHookPlan(projectDir);
  if (!plan) return;
  const reportPath = path.join(outDir, 'hook-qa-report.json');
  if (!fs.existsSync(reportPath)) throw new Error('Render and verify the Hook Plan before approval.');
  const report = readJson(reportPath) as {
    status?: string; hookPlanSha256?: string; briefSha256?: string; timelineSha256?: string; previewSha256?: string;
  };
  if (plan.state !== 'authored' || report.status !== 'PASS' || report.hookPlanSha256 !== hookPlanHash(plan) ||
      report.briefSha256 !== hashFileIfExists(path.join(projectDir, 'brief.json')) ||
      report.timelineSha256 !== hashFileIfExists(path.join(projectDir, 'timeline.json')) ||
      report.previewSha256 !== hashFileIfExists(previewPath)) {
    throw new Error('Hook QA must pass for the current plan, timeline and preview before approval.');
  }
}

export function assertMasterRenderAllowed(
  state: ProductionState,
  currentPreviewHash: string | null,
  currentBriefHash?: string | null,
  currentRuntimeVersion?: string,
): void {
  if (state.approval.status !== 'approved') {
    throw new Error(
      `Master render blocked for "${state.projectId}": humanApproval status is "${state.approval.status}". Run approve first.`,
    );
  }
  if (
    state.approval.briefHash &&
    currentBriefHash &&
    state.approval.briefHash !== currentBriefHash
  ) {
    throw new Error(
      `Master render blocked for "${state.projectId}": brief has changed since approval (expected ${state.approval.briefHash}, got ${currentBriefHash}). Re-render and re-approve preview first.`,
    );
  }
  if (
    state.approval.runtimeVersion &&
    currentRuntimeVersion &&
    state.approval.runtimeVersion !== currentRuntimeVersion
  ) {
    throw new Error(
      `Master render blocked for "${state.projectId}": runtime version changed since approval (expected ${state.approval.runtimeVersion}, got ${currentRuntimeVersion}). Re-render and re-approve preview first.`,
    );
  }
  if (!currentPreviewHash || state.approval.previewHash !== currentPreviewHash) {
    throw new Error(
      `Master render blocked for "${state.projectId}": preview has changed since approval (expected ${state.approval.previewHash}, got ${currentPreviewHash}). Re-approve updated preview first.`,
    );
  }
}

export function renderProjectMaster(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const outDir = resolveOutDir(root, brief.id, options.outDir);
  const previewPath = path.join(outDir, resolvePreviewNames(brief.id).video);
  const propsPath = path.join(outDir, 'render-props.json');
  const state = loadOrCreateProductionState(projectDir, brief.id);
  const currentPreviewHash = hashFileIfExists(previewPath);
  const currentBriefHash = hashFileIfExists(path.join(projectDir, 'brief.json'));
  const currentRuntimeVersion = options.runtimeVersion ?? MOTION_RUNTIME_VERSION;
  try {
    assertMasterRenderAllowed(state, currentPreviewHash, currentBriefHash, currentRuntimeVersion);
  } catch (err) {
    if (
      state.approval.status === 'approved' &&
      ((state.approval.briefHash && currentBriefHash && state.approval.briefHash !== currentBriefHash) ||
        (state.approval.runtimeVersion && state.approval.runtimeVersion !== currentRuntimeVersion))
    ) {
      state.approval.status = 'pending';
      state.approval.notes = 'Invalidated automatically because brief or runtime version changed after approval.';
      state.status = 'awaiting-approval';
      saveProductionState(projectDir, state);
    }
    throw err;
  }

  assertHookReviewPassed(projectDir, outDir, previewPath);
  if (brief.style === 'cosmic-motion-v1') {
    assertReleaseMusic(musicReleaseReadiness(root, outDir, episodeMasterWav(root, brief.id), previewPath, loadRegistries(root).audioRegistry));
    assertCurrentPreviewQa(projectDir, outDir, previewPath, episodeMasterWav(root, brief.id), Boolean(readHookPlan(projectDir)));
    if (stableHash((readJson(propsPath) as { timeline: unknown }).timeline) !== stableHash(readJson(path.join(outDir, 'timeline.json')))) {
      throw new Error('Master render blocked because render props differ from the music-verified timeline.');
    }
  }
  const stagedPublicDir = stageEpisodePublicDir(root, brief.id, outDir);
  const masterPath = path.join(outDir, `${brief.id}-1080x1920.mp4`);
  const t0 = performance.now();
  const remotionBin = path.join(root, 'node_modules/@remotion/cli/remotion-cli.js');
  const imageFormat = options.imageFormat ?? 'png';
  const args = [
    remotionBin,
    'render',
    'src/index.ts',
    'Demo',
    masterPath,
    '--props',
    propsPath,
    '--public-dir',
    stagedPublicDir,
    `--concurrency=${options.concurrency ?? 3}`,
    `--image-format=${imageFormat}`,
  ];
  if (imageFormat === 'jpeg' && options.jpegQuality !== undefined) {
    args.push(`--jpeg-quality=${Math.max(1, Math.min(100, Math.round(options.jpegQuality)))}`);
  }
  if (fs.existsSync(DEFAULT_CHROME)) {
    args.push('--browser-executable', DEFAULT_CHROME);
  }
  const masterLogPath = path.join(outDir, 'render-master.log');
  execFileSync(
    process.execPath,
    [path.join(root, 'scripts/production/render-compact-log.mjs'), masterLogPath, ...args],
    { cwd: root, stdio: 'inherit' },
  );
  const wallMs = Math.round(performance.now() - t0);
  const timeline = readJson(path.join(projectDir, 'timeline.json')) as ReturnType<typeof compileTimeline>;
  const verification = verifyEncodedVideo(masterPath, {
    width: brief.width,
    height: brief.height,
    fps: brief.fps,
    durationSec: Number((timeline.totalFrames / timeline.fps).toFixed(2)),
  });
  if (!verification.ok) {
    throw new Error(`Master Full HD verification failed for ${brief.id}: ${verification.errors.join(' | ')}`);
  }

  recordStageCompletion(state, 'master', {
    inputHash: stableHash({ previewSha256: currentPreviewHash, masterSha256: hashFileIfExists(masterPath),
      mixSha256: hashFileIfExists(episodeMasterWav(root, brief.id)),
      timelineSha256: hashFileIfExists(path.join(outDir, 'timeline.json')) }),
    wallMs,
    cacheStatus: 'miss',
    outputs: [toRel(root, masterPath)],
  });
  state.status = 'master-rendered';
  saveProductionState(projectDir, state);
  buildProjectPublishPackage({ root, projectDir, outDir: options.outDir, force: true });
  if (brief.style === 'cosmic-motion-v1') copyDelivery(masterPath, path.join(resolveDeliveryDir(root, brief.id), 'master.mp4'));
  return { masterPath, masterBytes: verification.bytes, wallMs, verification };
}

export function buildPublicReleasePackage(options: ProductionStageOptions) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const briefFile = path.join(projectDir, 'brief.json');
  const brief = BriefSchema.parse(readJson(briefFile));
  if (brief.style !== 'cosmic-motion-v1') throw new Error('This public release command is for TomHưng Shorts.');
  const outDir = resolveOutDir(root, brief.id, options.outDir);
  const preview = path.join(outDir, resolvePreviewNames(brief.id).video);
  const mix = episodeMasterWav(root, brief.id);
  const music = musicReleaseReadiness(root, outDir, mix, preview, loadRegistries(root).audioRegistry);
  assertReleaseMusic(music);
  const state = loadOrCreateProductionState(projectDir, brief.id);
  assertMasterRenderAllowed(state, music.previewSha256, hashFileIfExists(briefFile), MOTION_RUNTIME_VERSION);
  assertHookReviewPassed(projectDir, outDir, preview);
  const master = path.join(outDir, `${brief.id}-1080x1920.mp4`);
  const masterHash = hashFileIfExists(master);
  const approvedRenderHash = stableHash({ previewSha256: music.previewSha256, masterSha256: masterHash,
    mixSha256: hashFileIfExists(mix), timelineSha256: hashFileIfExists(path.join(outDir, 'timeline.json')) });
  assertCurrentPreviewQa(projectDir, outDir, preview, mix, Boolean(readHookPlan(projectDir)));
  if (!masterHash || state.stages.master?.inputHash !== approvedRenderHash) {
    throw new Error('Public release requires a verified master of the current approved mix.');
  }
  const draft = buildProjectPublishPackage({ ...options, force: false });
  const directory = path.join(resolveDeliveryDir(root, brief.id), 'public-release');
  for (const file of ['description.txt', 'credits-and-licenses.md', 'source-credits.md', 'titles.json',
    'hashtags.txt', 'subtitles.srt', 'thumbnail-9x16.webp']) {
    const source = path.join(projectDir, 'publish-package', file);
    if (fs.existsSync(source)) copyDelivery(source, path.join(directory, file));
  }
  copyDelivery(master, path.join(directory, 'master.mp4'));
  const report = { status: 'READY_FOR_MANUAL_RELEASE', music, masterSha256: masterHash, autoPublishAllowed: false,
    projectId: brief.id, packagingMetadata: draft.metadata };
  writeFileAtomic(path.join(directory, 'release-readiness.json'), JSON.stringify(report, null, 2) + '\n');
  return { directory, ...report };
}

export function packageProjectBundle(options: {
  root?: string;
  projectDir: string;
  zipPath: string;
  phase: string;
  outDir?: string;
  lite?: boolean;
}) {
  const root = options.root ?? process.cwd();
  const projectDir = path.resolve(root, options.projectDir);
  const brief = BriefSchema.parse(readJson(path.join(projectDir, 'brief.json')));
  const outDir = resolveOutDir(root, brief.id, options.outDir);
  const names = resolvePreviewNames(brief.id);
  const pyExe = path.join(root, '.venv-audio/Scripts/python.exe');
  const commitHash = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

  const rawCandidates = [
    ...(options.lite ? [] : [{ archiveName: names.video, sourcePath: path.join(outDir, names.video) }]),
    { archiveName: names.sheet, sourcePath: path.join(outDir, names.sheet) },
    { archiveName: 'script.md', sourcePath: path.join(projectDir, 'script.md') },
    { archiveName: 'brief.json', sourcePath: path.join(projectDir, 'brief.json') },
    { archiveName: 'source-ledger.json', sourcePath: path.join(projectDir, 'source-ledger.json') },
    { archiveName: 'claim-ledger.json', sourcePath: path.join(projectDir, 'claim-ledger.json') },
    { archiveName: 'comprehension-questions.json', sourcePath: path.join(projectDir, 'comprehension-questions.json') },
    { archiveName: 'science-factcheck-report.json', sourcePath: path.join(projectDir, 'science-factcheck-report.json') },
    { archiveName: 'qa-report.json', sourcePath: path.join(projectDir, 'qa-report.json') },
    { archiveName: 'pacing-report.json', sourcePath: path.join(projectDir, 'pacing-report.json') },
    { archiveName: 'benchmark.json', sourcePath: path.join(projectDir, 'benchmark.json') },
    { archiveName: 'unified-qa-report.json', sourcePath: path.join(outDir, 'unified-qa-report.json') },
    { archiveName: 'hook-plan.json', sourcePath: path.join(projectDir, hookPlanFile) },
    { archiveName: 'hook-qa-report.json', sourcePath: path.join(outDir, 'hook-qa-report.json') },
    { archiveName: 'release-readiness.json', sourcePath: path.join(outDir, 'release-readiness.json') },
    { archiveName: previewQaEvidenceFile, sourcePath: path.join(outDir, previewQaEvidenceFile) },
    { archiveName: 'semantic-visual-qa.json', sourcePath: path.join(outDir, 'semantic-visual-qa.json') },
    { archiveName: 'audio-qa-report.json', sourcePath: path.join(outDir, 'audio-qa-report.json') },
    { archiveName: 'audio-qa-v2-report.json', sourcePath: path.join(outDir, 'audio-qa-v2-report.json') },
    { archiveName: 'sfx-event-timeline.json', sourcePath: path.join(outDir, 'sfx-event-timeline.json') },
    { archiveName: 'subtitles.srt', sourcePath: path.join(outDir, 'subtitles.srt') },
    { archiveName: 'publish-package/metadata.json', sourcePath: path.join(projectDir, 'publish-package/metadata.json') },
    { archiveName: 'publish-package/description.txt', sourcePath: path.join(projectDir, 'publish-package/description.txt') },
    { archiveName: 'publish-package/source-credits.md', sourcePath: path.join(projectDir, 'publish-package/source-credits.md') },
    { archiveName: 'publish-package/credits-and-licenses.md', sourcePath: path.join(projectDir, 'publish-package/credits-and-licenses.md') },
    { archiveName: 'publish-package/titles.json', sourcePath: path.join(projectDir, 'publish-package/titles.json') },
    { archiveName: 'publish-package/hashtags.txt', sourcePath: path.join(projectDir, 'publish-package/hashtags.txt') },
    { archiveName: 'publish-package/thumbnail-9x16.webp', sourcePath: path.join(projectDir, 'publish-package/thumbnail-9x16.webp') },
    { archiveName: 'publish-package/production-report.json', sourcePath: path.join(projectDir, 'publish-package/production-report.json') },
  ];
  const candidates = rawCandidates.filter(
    (c) =>
      fs.existsSync(c.sourcePath) &&
      (!options.lite || !/\.(mp4|wav|mov|mkv)$/i.test(c.archiveName)),
  );

  return createReviewBundleZip({
    zipPath: path.resolve(root, options.zipPath),
    commitHash,
    phase: options.phase,
    readmeMarkdown: `# ${brief.title}\n\n- Project: ${brief.id}\n- Commit: ${commitHash}\n`,
    items: candidates,
    pythonExe: fs.existsSync(pyExe) ? pyExe : 'python',
  });
}
