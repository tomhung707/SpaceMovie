import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { QualityProfile } from '../../contracts/brief.schema.ts';
import { MOTION_RUNTIME_VERSION } from '../../contracts/motion.schema.ts';
import type { VisualRegistry } from '../../contracts/registry.schema.ts';
import {
  RenderManifestSchema,
  type RenderManifest,
  type RenderSegmentRecord,
} from '../../contracts/render-cache.schema.ts';
import type { CompiledShot, CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { computeDependencyHash } from '../cache/cache-store.ts';

export const RENDER_ENGINE_VERSION = 'hd2d-render-2.0';

export type PlannedSegment = {
  segmentId: string;
  chapterId?: string;
  shotIds: string[];
  shots: CompiledShot[];
  startFrame: number;
  endFrame: number; // exclusive
  frameCount: number;
  dependencyHash: string;
};

/**
 * Splits a CompiledTimeline into boundary-safe segments.
 * Any shots linked by transitionIn.overlapFrames > 0 stay grouped together
 * so overlap transitions across cuts are never broken by segment concatenation.
 */
export function planRenderSegments(
  timeline: CompiledTimeline,
  options: {
    visualRegistry: VisualRegistry;
    qualityProfile: QualityProfile;
    engineVersion?: string;
    maxHardCutShotsPerGroup?: number;
  },
): PlannedSegment[] {
  const usesMotionEngine =
    Boolean(timeline.motionTimeline) ||
    timeline.shots.some((s) => Boolean(s.motionScene)) ||
    timeline.style === 'cosmic-motion-v1';
  const defaultEngine = usesMotionEngine
    ? `${RENDER_ENGINE_VERSION}+${timeline.motionTimeline?.runtimeVersion ?? MOTION_RUNTIME_VERSION}`
    : RENDER_ENGINE_VERSION;
  const engineVersion = options.engineVersion ?? defaultEngine;
  const maxShots = options.maxHardCutShotsPerGroup ?? 3;

  // Step 1: group any shots bonded by overlap > 0 OR shared motion sceneGroupId into atomic chains
  // so camera choreography never resets across segment boundaries.
  const atomicGroups: CompiledShot[][] = [];
  for (const shot of timeline.shots) {
    const prevGroup = atomicGroups[atomicGroups.length - 1];
    const prevLast = prevGroup?.[prevGroup.length - 1];
    const sameSceneGroup = Boolean(
      prevLast?.motionScene?.sceneGroupId &&
        prevLast.motionScene.sceneGroupId === shot.motionScene?.sceneGroupId,
    );
    if (atomicGroups.length === 0 || (shot.transitionIn.overlapFrames === 0 && !sameSceneGroup)) {
      atomicGroups.push([shot]);
    } else {
      atomicGroups[atomicGroups.length - 1].push(shot);
    }
  }

  // Step 2: optionally pack small consecutive hard-cut groups within the same chapter up to maxShots.
  const segmentGroups: CompiledShot[][] = [];
  for (const group of atomicGroups) {
    const prev = segmentGroups[segmentGroups.length - 1];
    const sameChapter =
      prev &&
      prev[0].chapterId === group[0].chapterId &&
      prev.length + group.length <= maxShots &&
      group[0].transitionIn.overlapFrames === 0;

    if (sameChapter) {
      prev.push(...group);
    } else {
      segmentGroups.push([...group]);
    }
  }

  const charVersionMap = new Map(options.visualRegistry.characters.map((c) => [c.id, c.version]));
  const bgVersionMap = new Map(options.visualRegistry.backgrounds.map((b) => [b.id, b.version]));
  const propVersionMap = new Map(options.visualRegistry.props.map((p) => [p.id, p.version]));
  const styleVersion =
    options.visualRegistry.styles.find((s) => s.id === timeline.style)?.version ?? '0.0.0';

  return segmentGroups.map((shots, idx) => {
    const startFrame = shots[0].globalStartFrame;
    const endFrame = shots[shots.length - 1].globalEndFrame;
    const assetVersions: Record<string, string> = {
      [`style:${timeline.style}`]: styleVersion,
    };

    for (const sh of shots) {
      assetVersions[`char:${sh.character}`] = charVersionMap.get(sh.character) ?? 'unknown';
      assetVersions[`bg:${sh.background}`] = bgVersionMap.get(sh.background) ?? 'unknown';
      for (const ec of sh.characters ?? []) {
        assetVersions[`char:${ec.id}`] = charVersionMap.get(ec.id) ?? 'unknown';
      }
      for (const p of sh.props ?? []) {
        assetVersions[`prop:${p.id}`] = propVersionMap.get(p.id) ?? 'unknown';
      }
    }

    const normalizedShots = shots.map((sh) => ({
      id: sh.id,
      index: sh.index,
      localDurationFrames: sh.localDurationFrames,
      transitionIn: sh.transitionIn,
      background: sh.background,
      character: sh.character,
      motion: sh.motion,
      expression: sh.expression,
      characters: sh.characters ?? [],
      props: sh.props ?? [],
      interaction: sh.interaction ?? null,
      lighting: sh.lighting ?? null,
      vfx: sh.vfx ?? [],
      camera: sh.camera,
      cosmicScene: sh.cosmicScene ?? null,
      motionScene: sh.motionScene ?? null,
      seed: sh.seed,
      captions: sh.captions,
    }));

    const dependencyHash = computeDependencyHash({
      engineVersion,
      qualityProfile: options.qualityProfile,
      width: timeline.width,
      height: timeline.height,
      fps: timeline.fps,
      style: timeline.style,
      captionMode: timeline.captionMode ?? 'cinematic',
      captionStyle: timeline.captionStyle,
      motionTimeline: timeline.motionTimeline ?? null,
      assetVersions,
      shots: normalizedShots,
    });

    const chapterPrefix = shots[0].chapterId ? `${shots[0].chapterId}-` : '';
    return {
      segmentId: `${chapterPrefix}seg-${String(idx + 1).padStart(3, '0')}`,
      ...(shots[0].chapterId ? { chapterId: shots[0].chapterId } : {}),
      shotIds: shots.map((s) => s.id),
      shots,
      startFrame,
      endFrame,
      frameCount: endFrame - startFrame,
      dependencyHash,
    };
  });
}

export function loadRenderManifest(manifestPath: string): RenderManifest | null {
  if (!fs.existsSync(manifestPath)) return null;
  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const parsed = RenderManifestSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function saveRenderManifestAtomic(manifestPath: string, manifest: RenderManifest): void {
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  const tmpPath = `${manifestPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  fs.renameSync(tmpPath, manifestPath);
}

export function isSegmentCacheValid(
  segment: PlannedSegment,
  previousManifest: RenderManifest | null,
  segmentFilePath: string,
): RenderSegmentRecord | null {
  if (!previousManifest || !fs.existsSync(segmentFilePath)) return null;
  const stat = fs.statSync(segmentFilePath);
  if (stat.size <= 0) return null;

  const existing = previousManifest.segments.find((s) => s.segmentId === segment.segmentId);
  if (!existing) return null;
  if (existing.status !== 'cached' && existing.status !== 'rendered') return null;
  if (existing.dependencyHash !== segment.dependencyHash) return null;
  if (existing.frameCount !== segment.frameCount) return null;

  return existing;
}
