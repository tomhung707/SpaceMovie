import type { ExplorerDebugOverlay, MotionSceneSpec, MotionTimelineSpec } from './motion.schema.ts';
import type { VisualRegistry } from './registry.schema.ts';
import type { StylePack } from './style.schema.ts';
import type { CompiledShot, CompiledTimeline, ContactEvent } from './timeline.schema.ts';

export type PoseState = {
  x: number;
  y: number;
  head: number;
  leftArm: number;
  rightArm: number;
  leftLeg: number;
  rightLeg: number;
  leftKnee: number;
  rightKnee: number;
};

export type MotionContactInput = {
  motion: string;
  durationFrames: number;
  fps: number;
  seed: number;
  surface?: string;
  interaction?: {
    targetPropId: string;
    action: string;
  };
  motionScene?: MotionSceneSpec;
  motionTimeline?: MotionTimelineSpec;
  shotGlobalStartFrame?: number;
};

/**
 * Pure deterministic function supplied by visual motions so the Timeline Compiler
 * can emit SFX cues without creating a circular dependency between visual and audio.
 */
export type MotionContactExtractor = (input: MotionContactInput) => ContactEvent[];

export type VisualStageProps = {
  shot: CompiledShot;
  localFrame: number;
  fps: number;
  width?: number;
  height?: number;
  stylePack: StylePack;
  visualRegistry: VisualRegistry;
  timeline?: CompiledTimeline;
  globalFrame?: number;
  prevShot?: CompiledShot | null;
  prevLocalFrame?: number;
  transitionProgress?: number;
  debugOverlay?: ExplorerDebugOverlay;
};

export type Hd2dStageProps = VisualStageProps & {
  width: number;
  height: number;
  qualityProfile: 'preview' | 'final';
  transitionOpacity?: number;
};
