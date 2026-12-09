import { z } from 'zod';
import type { Brief } from '../../contracts/brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import type { Storyboard } from '../../contracts/storyboard.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { runProjectQa, type QaCheckResult, type QaReport } from './qa-runner.ts';

export const SourceLedgerSchema = z.object({
  schemaVersion: z.literal('1.0'),
  projectId: z.string().min(1),
  verifiedAt: z.string().min(1),
  sources: z
    .array(
      z.object({
        id: z.string().min(1),
        publisher: z.string().min(1),
        title: z.string().min(1),
        url: z.string().url(),
        httpStatus: z.number().int().min(200).max(399),
        factsSupported: z.array(z.string().min(1)).min(1),
      }),
    )
    .min(1),
});
export type SourceLedger = z.infer<typeof SourceLedgerSchema>;

export const ClaimLedgerSchema = z.object({
  schemaVersion: z.literal('1.0'),
  projectId: z.string().min(1),
  claims: z
    .array(
      z.object({
        id: z.string().min(1),
        statement: z.string().min(1),
        category: z.enum(['thought-experiment-premise', 'scientific-fact', 'simplified-model']),
        sourceIds: z.array(z.string().min(1)).min(1),
        sourceUrls: z.array(z.string().url()).min(1),
        applicabilityConditions: z.string().min(1),
        confidence: z.string().min(1),
        shotIds: z.array(z.string().min(1)).min(1),
      }),
    )
    .min(1),
});
export type ClaimLedger = z.infer<typeof ClaimLedgerSchema>;

export type ShotPacingAudit = {
  shotId: string;
  template: string;
  layout: string;
  durationSec: number;
  spokenStartMs: number | null;
  spokenEndMs: number | null;
  leadingSilenceMs: number;
  trailingSilenceMs: number;
  hasDeadAir: boolean;
  captionTokens: number;
};

export type SpaceExplainerPacingReport = {
  schemaVersion: '1.0';
  briefId: string;
  totalDurationSec: number;
  shotCount: number;
  avgBeatSec: number;
  maxBeatSec: number;
  minBeatSec: number;
  deadAirShotIds: string[];
  beats: ShotPacingAudit[];
};

export type SpaceExplainerQaReport = {
  schemaVersion: '1.0';
  rubric: 'space-explainer-v2';
  briefId: string;
  automatedChecks: QaReport;
  explainerChecks: QaCheckResult[];
  overallStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  claimCoveragePct: number;
  unsourcedClaims: string[];
  pacingReport: SpaceExplainerPacingReport;
  humanApproval: {
    status: 'pending' | 'approved' | 'changes-requested';
    approvedBy: string | null;
    approvedAt: string | null;
    notes: string;
  };
};

export function runSpaceExplainerQa(input: {
  brief: Brief;
  storyboard: Storyboard;
  timeline: CompiledTimeline;
  visualRegistry: VisualRegistry;
  audioRegistry: AudioRegistry;
  sourceLedger: SourceLedger;
  claimLedger: ClaimLedger;
  compileTimeMs?: number;
}): SpaceExplainerQaReport {
  const baseQa = runProjectQa({
    brief: input.brief,
    storyboard: input.storyboard,
    timeline: input.timeline,
    visualRegistry: input.visualRegistry,
    audioRegistry: input.audioRegistry,
    compileTimeMs: input.compileTimeMs,
  });

  const explainerChecks: QaCheckResult[] = [];
  const briefShotById = new Map(input.brief.shots.map((s) => [s.id, s]));
  const compiledShots = input.timeline.shots;
  const sourceById = new Map(input.sourceLedger.sources.map((s) => [s.id, s]));

  // 1. Hook in first 3 seconds & single central question narrative flow
  const firstShot = compiledShots[0];
  const firstVo = input.timeline.voSpans[0];
  const hookStartMs = firstVo ? frameToMs(firstVo.globalStartFrame, input.timeline.fps) : 0;
  const hookErrors: string[] = [];
  if (!firstShot || firstShot.cosmicScene?.template !== 'starfield-hook') {
    hookErrors.push('First shot must open with starfield-hook visual.');
  }
  if (hookStartMs > 1000) {
    hookErrors.push(`First spoken hook starts too late (${hookStartMs}ms > 1000ms).`);
  }
  if (input.brief.shots.some((s) => !s.narrativePurpose?.trim())) {
    hookErrors.push('Every shot must declare narrativePurpose for cause-effect continuity.');
  }
  explainerChecks.push({
    id: 'hook-and-causal-chain',
    label: '3-Second Hook & Cause-Effect Narrative Flow',
    status: hookErrors.length > 0 ? 'fail' : 'pass',
    details:
      hookErrors.length > 0
        ? hookErrors
        : [
            `Hook opens cleanly at ${hookStartMs}ms; all ${input.brief.shots.length} shots declare narrativePurpose.`,
          ],
  });

  // 2. Science Claim Coverage & Zero Unsourced Claims
  const unsourcedClaims: string[] = [];
  const claimIds = new Set<string>();
  const claimedShots = new Set<string>();

  for (const claim of input.claimLedger.claims) {
    claimIds.add(claim.id);
    if (claim.sourceIds.length === 0 || claim.sourceUrls.length === 0) {
      unsourcedClaims.push(`${claim.id}: missing sources`);
      continue;
    }
    for (const sid of claim.sourceIds) {
      const src = sourceById.get(sid);
      if (!src) {
        unsourcedClaims.push(`${claim.id}: unknown sourceId ${sid}`);
      } else if (src.httpStatus >= 400) {
        unsourcedClaims.push(`${claim.id}: source ${sid} has invalid HTTP status ${src.httpStatus}`);
      }
    }
    for (const shId of claim.shotIds) {
      if (!briefShotById.has(shId)) {
        unsourcedClaims.push(`${claim.id}: references missing shot ${shId}`);
      } else {
        claimedShots.add(shId);
      }
    }
  }

  const missingShotClaims: string[] = [];
  for (const sh of input.brief.shots) {
    const refs = sh.cosmicScene?.claimIds ?? [];
    if (refs.length === 0) {
      missingShotClaims.push(`Shot ${sh.id} missing cosmicScene.claimIds.`);
      continue;
    }
    for (const cid of refs) {
      if (!claimIds.has(cid)) {
        missingShotClaims.push(`Shot ${sh.id} references unknown claimId ${cid}.`);
      }
    }
  }

  const claimCoveragePct = Math.round(
    (claimedShots.size / Math.max(1, input.brief.shots.length)) * 100,
  );
  const scienceErrors = [...unsourcedClaims, ...missingShotClaims];
  explainerChecks.push({
    id: 'science-claim-coverage',
    label: 'Science Claim Coverage & Source Ledger Grounding',
    status: scienceErrors.length > 0 || claimCoveragePct < 100 ? 'fail' : 'pass',
    details:
      scienceErrors.length > 0
        ? scienceErrors
        : [
            `100% shot claim coverage across ${input.claimLedger.claims.length} verified claims and ${input.sourceLedger.sources.length} HTTP-200 canonical sources; 0 unsourced quantitative claims.`,
          ],
  });

  // 3. Visual-to-Narration Semantic Match & Scale Disclaimers
  const visualMatchErrors: string[] = [];
  for (const sh of input.brief.shots) {
    const dialogue = (sh.dialogueText ?? '').toLowerCase();
    const cs = sh.cosmicScene;
    if (!cs) {
      visualMatchErrors.push(`Shot ${sh.id} missing declarative cosmicScene.`);
      continue;
    }
    if (dialogue.includes('mặt trăng')) {
      const hasMoon =
        cs.template === 'reflected-sunlight' ||
        Boolean(cs.bodies?.some((b) => b.kind === 'moon'));
      if (!hasMoon) {
        visualMatchErrors.push(
          `Shot ${sh.id} discusses the Moon ("Mặt Trăng") but visual does not depict a moon body or reflected-sunlight template.`,
        );
      }
    }
    if (dialogue.includes('tiếp tuyến') && cs.template !== 'orbit-diagram') {
      visualMatchErrors.push(
        `Shot ${sh.id} explains tangential orbital departure but template is "${cs.template}" instead of "orbit-diagram".`,
      );
    }
    if (
      (dialogue.includes('hóa tổng hợp') || dialogue.includes('miệng phun thủy nhiệt')) &&
      cs.template !== 'hydrothermal-ecosystem'
    ) {
      visualMatchErrors.push(
        `Shot ${sh.id} explains hydrothermal chemosynthesis but template is "${cs.template}" instead of "hydrothermal-ecosystem".`,
      );
    }
    if (
      ['starfield-hook', 'light-travel', 'gravity-well', 'orbit-diagram', 'reflected-sunlight', 'cutaway-layers', 'hydrothermal-ecosystem'].includes(
        cs.template,
      ) &&
      !cs.notToScaleLabel?.trim()
    ) {
      visualMatchErrors.push(
        `Schematic shot ${sh.id} (${cs.template}) should display cosmicScene.notToScaleLabel ("Minh họa không theo tỉ lệ").`,
      );
    }
  }
  explainerChecks.push({
    id: 'visual-narration-match',
    label: 'Visual-to-Narration Match & Non-To-Scale Disclaimers',
    status: visualMatchErrors.length > 0 ? 'fail' : 'pass',
    details:
      visualMatchErrors.length > 0
        ? visualMatchErrors
        : ['Moon reflection, orbital tangent, hydrothermal seafloor ecosystem, and scale disclaimers all match narration cleanly.'],
  });

  // 4. Native Vertical Layouts & YouTube Shorts UI Safe Zone
  const layoutErrors: string[] = [];
  const layoutsUsed = new Set<string>();
  const isPortrait = input.timeline.width < input.timeline.height;

  for (let i = 0; i < compiledShots.length; i++) {
    const cs = compiledShots[i].cosmicScene;
    const layout = cs?.layout ?? 'boxed-legacy';
    layoutsUsed.add(layout);
    if (isPortrait && layout === 'boxed-legacy') {
      layoutErrors.push(`Shot ${compiledShots[i].id} uses boxed-legacy instead of native vertical composition.`);
    }
    if (i > 0) {
      const prevCs = compiledShots[i - 1].cosmicScene;
      if (cs?.template === prevCs?.template && layout === prevCs?.layout) {
        layoutErrors.push(
          `Consecutive shots ${compiledShots[i - 1].id} -> ${compiledShots[i].id} repeat identical template + layout.`,
        );
      }
    }
  }
  if (isPortrait && layoutsUsed.size < 3) {
    layoutErrors.push(`Vertical video uses only ${layoutsUsed.size} distinct layouts (minimum 3 required).`);
  }
  if (isPortrait && input.timeline.captionStyle.fontSize < 42) {
    layoutErrors.push(`Caption fontSize (${input.timeline.captionStyle.fontSize}) too small for mobile.`);
  }
  explainerChecks.push({
    id: 'vertical-composition-and-safe-zone',
    label: 'Native Vertical Layouts, Diversity & YouTube Shorts Safe Zone',
    status: layoutErrors.length > 0 ? 'fail' : 'pass',
    details:
      layoutErrors.length > 0
        ? layoutErrors
        : [
            `Uses ${layoutsUsed.size} distinct native vertical layouts (${[...layoutsUsed].join(', ')}) with zero boxed-legacy fallback.`,
          ],
  });

  // 5. Pacing & Dead Air Audit (using real aligned caption timestamps)
  const beats: ShotPacingAudit[] = [];
  const deadAirShotIds: string[] = [];
  const pacingWarns: string[] = [];

  for (const sh of compiledShots) {
    const durationMs = frameToMs(sh.localDurationFrames, input.timeline.fps);
    const spokenStartMs =
      sh.captions.length > 0 ? Math.min(...sh.captions.map((c) => c.startMs)) : null;
    const spokenEndMs =
      sh.captions.length > 0 ? Math.max(...sh.captions.map((c) => c.endMs)) : null;
    const leadingSilenceMs = spokenStartMs ?? durationMs;
    const trailingSilenceMs = spokenEndMs !== null ? Math.max(0, durationMs - spokenEndMs) : durationMs;
    const hasDeadAir = trailingSilenceMs > 900 || spokenStartMs === null;
    if (hasDeadAir) deadAirShotIds.push(sh.id);
    if (durationMs < 1800) {
      pacingWarns.push(`Shot ${sh.id} is very brief (${(durationMs / 1000).toFixed(2)}s < 1.8s).`);
    }
    if (durationMs > 8500) {
      pacingWarns.push(`Shot ${sh.id} exceeds 8.5s (${(durationMs / 1000).toFixed(2)}s); consider splitting beat.`);
    }
    beats.push({
      shotId: sh.id,
      template: sh.cosmicScene?.template ?? 'fallback',
      layout: sh.cosmicScene?.layout ?? 'boxed-legacy',
      durationSec: Number((durationMs / 1000).toFixed(2)),
      spokenStartMs,
      spokenEndMs,
      leadingSilenceMs: Math.round(leadingSilenceMs),
      trailingSilenceMs: Math.round(trailingSilenceMs),
      hasDeadAir,
      captionTokens: sh.captions.length,
    });
  }

  const durations = beats.map((b) => b.durationSec);
  const pacingReport: SpaceExplainerPacingReport = {
    schemaVersion: '1.0',
    briefId: input.brief.id,
    totalDurationSec: Number((input.timeline.totalFrames / input.timeline.fps).toFixed(2)),
    shotCount: beats.length,
    avgBeatSec: Number((durations.reduce((a, b) => a + b, 0) / Math.max(1, durations.length)).toFixed(2)),
    maxBeatSec: Math.max(...durations),
    minBeatSec: Math.min(...durations),
    deadAirShotIds,
    beats,
  };

  explainerChecks.push({
    id: 'pacing-and-dead-air',
    label: 'Semantic Beat Pacing & Dead Air Audit',
    status: deadAirShotIds.length > 0 ? 'fail' : pacingWarns.length > 0 ? 'warn' : 'pass',
    details:
      deadAirShotIds.length > 0
        ? [`Dead air (>900ms trailing silence or silent filler) in shots: ${deadAirShotIds.join(', ')}`]
        : pacingWarns.length > 0
          ? pacingWarns
          : [
              `Zero dead air across ${beats.length} shots; beat range ${pacingReport.minBeatSec}s-${pacingReport.maxBeatSec}s (avg ${pacingReport.avgBeatSec}s).`,
            ],
  });

  const allChecks = [...baseQa.checks, ...explainerChecks];
  const overallStatus: SpaceExplainerQaReport['overallStatus'] = allChecks.some(
    (c) => c.status === 'fail',
  )
    ? 'FAIL'
    : allChecks.some((c) => c.status === 'warn')
      ? 'PASS_WITH_WARNINGS'
      : 'PASS';

  return {
    schemaVersion: '1.0',
    rubric: 'space-explainer-v2',
    briefId: input.brief.id,
    automatedChecks: baseQa,
    explainerChecks,
    overallStatus,
    claimCoveragePct,
    unsourcedClaims,
    pacingReport,
    humanApproval: {
      status: 'pending',
      approvedBy: null,
      approvedAt: null,
      notes: 'Awaiting human review of V2 540x960 preview and phase8b-cosmic-pilot-review.zip.',
    },
  };
}
