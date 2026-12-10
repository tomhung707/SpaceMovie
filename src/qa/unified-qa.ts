import { z } from 'zod';

export const UnifiedQaStatusSchema = z.enum([
  'PASS',
  'PASS_WITH_WARNINGS',
  'FAIL',
  'NOT_RUN',
  'HUMAN_REVIEW_PENDING',
]);
export type UnifiedQaStatus = z.infer<typeof UnifiedQaStatusSchema>;

export const QA_ERROR_CODES = {
  TEXT_CLIPPED: 'FAULT_TEXT_CLIPPING',
  TEXT_DWELL_TOO_SHORT: 'FAULT_TEXT_DWELL_TOO_SHORT',
  CHARACTER_OCCLUDES_DATA: 'FAULT_CHARACTER_OCCLUDES_DATA',
  GESTURE_WRONG_TARGET: 'FAULT_GESTURE_WRONG_TARGET',
  MISSING_T_EMBLEM_FRONT: 'FAULT_MISSING_T_EMBLEM_FRONT',
  INVALID_CROWN_GEOMETRY: 'FAULT_INVALID_CROWN_GEOMETRY',
  CAMERA_LOST_HERO: 'FAULT_CAMERA_LOST_HERO',
  OBJECT_TELEPORT: 'FAULT_OBJECT_TELEPORT',
  SCIENTIFIC_SCALE_ERROR: 'FAULT_SCIENTIFIC_SCALE_ERROR',
  METRIC_COUNTER_WRONG_END: 'FAULT_METRIC_COUNTER_WRONG_END',
  NARRATION_MOTION_DESYNC: 'FAULT_NARRATION_MOTION_DESYNC',
  UNEXPLAINED_DEAD_AIR: 'FAULT_UNEXPLAINED_DEAD_AIR',
  INVALID_LICENSE: 'FAULT_INVALID_LICENSE',
  STALE_APPROVAL: 'FAULT_STALE_APPROVAL',
  CORRUPTED_CACHE: 'FAULT_CORRUPTED_CACHE',
  SAFE_ZONE_VIOLATION: 'SAFE_ZONE_VIOLATION',
  TIMELINE_INVALID: 'TIMELINE_INVALID',
  PARENT_CYCLE: 'PARENT_CYCLE',
  MISSING_OBJECT_REF: 'MISSING_OBJECT_REF',
  SFX_OUT_OF_BOUNDS: 'SFX_OUT_OF_BOUNDS',
  AUDIO_MISSING: 'AUDIO_MISSING',
  AUDIO_CLIPPING: 'AUDIO_CLIPPING',
  AUDIO_LOUDNESS_OUT_OF_RANGE: 'AUDIO_LOUDNESS_OUT_OF_RANGE',
  NARRATION_MASKING: 'NARRATION_MASKING',
  PRONUNCIATION_MISSING: 'PRONUNCIATION_MISSING',
  CREATIVE_SCORE_BELOW_TARGET: 'CREATIVE_SCORE_BELOW_TARGET',
  CAMERA_STATIC_UNMOTIVATED: 'FAULT_CAMERA_STATIC_UNMOTIVATED',
  CAMERA_IMPERCEPTIBLE_ZOOM: 'FAULT_CAMERA_IMPERCEPTIBLE_ZOOM',
  CAMERA_EARLY_FREEZE: 'FAULT_CAMERA_EARLY_FREEZE',
  BACKGROUND_ONLY_MOTION: 'FAULT_BACKGROUND_ONLY_MOTION',
  STATIC_MAIN_SUBJECT: 'FAULT_STATIC_MAIN_SUBJECT',
  STATIC_DWELL_EXCESS: 'FAULT_STATIC_DWELL_EXCESS',
  LOOP_SEAM_JUMP: 'FAULT_LOOP_SEAM_JUMP',
  OBJECT_RESET_BOUNDARY: 'FAULT_OBJECT_RESET_BOUNDARY',
  CAMERA_CHAOS: 'FAULT_CAMERA_CHAOS',
  TEXT_CAMERA_JITTER: 'FAULT_TEXT_CAMERA_JITTER',
  STATIC_TOMHUNG: 'FAULT_STATIC_TOMHUNG',
} as const;

export type QaIssueRecord = {
  code: string;
  severity: 'P0' | 'P1' | 'P2' | 'P3';
  level: number;
  message: string;
  shotId?: string;
  frame?: number;
  timestampSec?: number;
  remediation?: string;
};

export function vietnameseWordCount(text: string): number {
  const tokens = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter((w) => w.length > 0 && !/^[·•\-–—|:]+$/.test(w));
  return tokens.length;
}

/**
 * Shared Vietnamese dwell contract used identically by static QA (src/qa)
 * and Chrome rendered readability QA (scripts/qa). Counts BOTH primary text
 * and subtext unless excluded explicitly by role/animation policy.
 */
export function requiredVietnameseDwellSec(mainText: string, subtext?: string): number {
  const combined = subtext ? `${mainText} ${subtext}` : mainText;
  const words = vietnameseWordCount(combined);
  return Number(Math.max(1.2, words / 3.5 + 0.55).toFixed(2));
}

export type PlannedCueDwell = {
  rawSpanFrames: number;
  rawSpanSec: number;
  effectiveFrames: number;
  effectiveReadableSec: number;
  requiredSec: number;
  overlapBlockedFrames: number;
  fadeBlockedFrames: number;
  exemptReason?: 'noReadCheck' | 'metric-counter' | 'scale-note';
};

export function computePlannedCueDwell(params: {
  startFrame: number;
  endFrame: number;
  shotFrames: number;
  fps: number;
  transitionOverlapFrames: number;
  mainText: string;
  subtext?: string;
  role: string;
  animation: string;
  noReadCheck?: boolean;
}): PlannedCueDwell {
  const clampedStart = Math.max(0, params.startFrame);
  const clampedEnd = Math.min(params.shotFrames, params.endFrame);
  const spanFrames = Math.max(0, clampedEnd - clampedStart);
  const rawSpanSec = Number((spanFrames / params.fps).toFixed(2));

  // Initial opacity ramp (fade-in crosses ~0.75 within ~25% of reveal or max 6 frames;
  // fade-out occupies tail frames up to min(fps*0.15, span/4)).
  const fadeOutFrames = Math.min(Math.round(params.fps * 0.15), Math.floor(spanFrames / 4));
  const fadeInFrames = Math.min(4, Math.floor(spanFrames / 8));
  // First 50% of continuous transition overlap can obscure incoming screen cues.
  const halfOverlap = Math.floor(params.transitionOverlapFrames * 0.5);
  const effectiveStart = Math.max(clampedStart + fadeInFrames, halfOverlap);
  const effectiveEnd = Math.max(effectiveStart, clampedEnd - fadeOutFrames);
  const effectiveFrames = Math.max(0, effectiveEnd - effectiveStart);
  const effectiveReadableSec = Number((effectiveFrames / params.fps).toFixed(2));

  const exemptReason = params.noReadCheck
    ? 'noReadCheck'
    : params.animation === 'metric-counter'
      ? 'metric-counter'
      : params.role === 'scale-note'
        ? 'scale-note'
        : undefined;

  return {
    rawSpanFrames: spanFrames,
    rawSpanSec,
    effectiveFrames,
    effectiveReadableSec,
    requiredSec: requiredVietnameseDwellSec(params.mainText, params.subtext),
    overlapBlockedFrames: Math.max(0, halfOverlap - clampedStart),
    fadeBlockedFrames: fadeInFrames + fadeOutFrames,
    ...(exemptReason ? { exemptReason } : {}),
  };
}

export function mapLegacyStatusToUnified(
  status: 'pass' | 'warn' | 'fail' | 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL' | 'NOT_RUN' | 'HUMAN_REVIEW_PENDING',
): UnifiedQaStatus {
  switch (status) {
    case 'pass':
    case 'PASS':
      return 'PASS';
    case 'warn':
    case 'PASS_WITH_WARNINGS':
      return 'PASS_WITH_WARNINGS';
    case 'fail':
    case 'FAIL':
      return 'FAIL';
    case 'NOT_RUN':
      return 'NOT_RUN';
    case 'HUMAN_REVIEW_PENDING':
      return 'HUMAN_REVIEW_PENDING';
  }
}

export type GateSummaryInput = {
  id: string;
  label: string;
  hardGate: boolean;
  status: UnifiedQaStatus;
  details: string[];
};

/**
 * Unified QA status rollup:
 * 1. Never returns PASS or PASS_WITH_WARNINGS if any hard-gate has FAIL.
 * 2. Never returns PASS if any required gate is NOT_RUN.
 * 3. Preserves HUMAN_REVIEW_PENDING explicitly when automated hard gates pass
 *    but human approval has not been granted.
 */
export function rollupUnifiedQaStatus(
  gates: GateSummaryInput[],
  options: { requireHumanApproval?: boolean } = {},
): {
  automatedStatus: Exclude<UnifiedQaStatus, 'HUMAN_REVIEW_PENDING'>;
  overallStatus: UnifiedQaStatus;
  failedHardGates: string[];
  notRunGates: string[];
  warningGates: string[];
} {
  const failedHardGates = gates
    .filter((g) => (g.hardGate ? g.status === 'FAIL' : false))
    .map((g) => g.id);
  const notRunGates = gates.filter((g) => g.status === 'NOT_RUN').map((g) => g.id);
  const warningGates = gates
    .filter((g) => g.status === 'PASS_WITH_WARNINGS' || (!g.hardGate && g.status === 'FAIL'))
    .map((g) => g.id);

  let automatedStatus: Exclude<UnifiedQaStatus, 'HUMAN_REVIEW_PENDING'>;
  if (failedHardGates.length > 0) {
    automatedStatus = 'FAIL';
  } else if (notRunGates.length > 0) {
    automatedStatus = 'NOT_RUN';
  } else if (warningGates.length > 0) {
    automatedStatus = 'PASS_WITH_WARNINGS';
  } else {
    automatedStatus = 'PASS';
  }

  const hasHumanPending =
    options.requireHumanApproval || gates.some((g) => g.status === 'HUMAN_REVIEW_PENDING');

  const overallStatus: UnifiedQaStatus =
    automatedStatus === 'FAIL' || automatedStatus === 'NOT_RUN'
      ? automatedStatus
      : hasHumanPending
        ? 'HUMAN_REVIEW_PENDING'
        : automatedStatus;

  return {
    automatedStatus,
    overallStatus,
    failedHardGates,
    notRunGates,
    warningGates,
  };
}
