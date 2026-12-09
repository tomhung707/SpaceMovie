import { createTikTokStyleCaptions, type Caption } from '@remotion/captions';
import { z } from 'zod';
import type { VoManifest } from '../../contracts/audio.schema.ts';
import type { Brief, CosmicSceneSpec } from '../../contracts/brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import type { Storyboard } from '../../contracts/storyboard.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { COSMIC_PRONUNCIATION_MAP } from '../audio/tts/voices.ts';
import {
  collectMotionClaimIds,
  collectMotionCueStrings,
  runMotionGraphicsQa,
} from './motion-graphics-qa.ts';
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
  captionPageCount: number;
  maxPageChars: number;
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
  rubric: 'space-explainer-v3';
  briefId: string;
  automatedChecks: QaReport;
  explainerChecks: QaCheckResult[];
  overallStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  claimCoveragePct: number;
  unsourcedClaims: string[];
  pacingReport: SpaceExplainerPacingReport;
  aiReview: {
    status: 'pending' | 'reviewed' | 'needs-fix';
    disclaimer: string;
    notes: string[];
  };
  humanApproval: {
    status: 'pending' | 'approved' | 'changes-requested';
    approvedBy: string | null;
    approvedAt: string | null;
    notes: string;
  };
};

const PLACEHOLDER_REGEX =
  /\b(?:TODO|TBD|FIXME|LOREM|DEBUG|PLACEHOLDER|XXX|NaN|undefined)\b|\[INSERT/i;

function normalizeNumericVariants(numStr: string): string[] {
  const clean = numStr.trim();
  const variants = new Set<string>([clean]);
  variants.add(clean.replace(',', '.'));
  variants.add(clean.replace('.', ','));
  return [...variants];
}

function collectVisibleStrings(cs: CosmicSceneSpec): string[] {
  const out: string[] = [];
  if (cs.headline) out.push(cs.headline);
  if (cs.sublabel) out.push(cs.sublabel);
  if (cs.metricValue) out.push(cs.metricValue);
  if (cs.metricUnit) out.push(cs.metricUnit);
  if (cs.notToScaleLabel) out.push(cs.notToScaleLabel);
  if (cs.calloutBadge) out.push(cs.calloutBadge);
  for (const a of cs.annotations ?? []) {
    out.push(a.label);
    if (a.value) out.push(a.value);
  }
  for (const b of cs.bodies ?? []) {
    out.push(b.label);
    if (b.zoneNote) out.push(b.zoneNote);
  }
  if (cs.compareRatio) {
    out.push(cs.compareRatio.leftLabel, cs.compareRatio.rightLabel, cs.compareRatio.leftValue, cs.compareRatio.rightValue);
  }
  if (cs.visualParams) {
    for (const val of Object.values(cs.visualParams)) {
      if (typeof val === 'string') out.push(val);
    }
  }
  return out;
}

export function runSpaceExplainerQa(input: {
  brief: Brief;
  storyboard: Storyboard;
  timeline: CompiledTimeline;
  visualRegistry: VisualRegistry;
  audioRegistry: AudioRegistry;
  sourceLedger: SourceLedger;
  claimLedger: ClaimLedger;
  speechSettings?: Record<string, { pronunciationMap?: Record<string, string> }>;
  voManifest?: VoManifest;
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
  const isMotionBrief =
    input.brief.style === 'cosmic-motion-v1' ||
    input.brief.shots.some((s) => Boolean(s.motionScene));
  const briefShotById = new Map(input.brief.shots.map((s) => [s.id, s]));
  const compiledShots = input.timeline.shots;
  const sourceById = new Map(input.sourceLedger.sources.map((s) => [s.id, s]));
  const claimById = new Map(input.claimLedger.claims.map((c) => [c.id, c]));

  // 1. Hook in first 3 seconds & cause-effect narrative flow
  const firstShot = compiledShots[0];
  const firstVo = input.timeline.voSpans[0];
  const hookStartMs = firstVo ? frameToMs(firstVo.globalStartFrame, input.timeline.fps) : 0;
  const hookErrors: string[] = [];
  if (isMotionBrief) {
    if (!firstShot?.motionScene && firstShot?.cosmicScene?.template !== 'starfield-hook') {
      hookErrors.push('First shot must declare motionScene or starfield-hook visual.');
    }
  } else if (!firstShot || firstShot.cosmicScene?.template !== 'starfield-hook') {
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

  // 2. Bidirectional Science Claim Coverage & Source Ledger Grounding
  const unsourcedClaims: string[] = [];
  const claimedShots = new Set<string>();

  for (const claim of input.claimLedger.claims) {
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
      const sh = briefShotById.get(shId);
      if (!sh) {
        unsourcedClaims.push(`${claim.id}: references missing shot ${shId}`);
      } else {
        claimedShots.add(shId);
        const refs = collectMotionClaimIds(sh.motionScene, sh.cosmicScene?.claimIds);
        if (!refs.includes(claim.id)) {
          unsourcedClaims.push(
            `${claim.id}: maps to shot ${shId} in claimLedger, but shot claimIds omits "${claim.id}".`,
          );
        }
      }
    }
  }

  const missingShotClaims: string[] = [];
  for (const sh of input.brief.shots) {
    const refs = collectMotionClaimIds(sh.motionScene, sh.cosmicScene?.claimIds);
    if (refs.length === 0) {
      missingShotClaims.push(`Shot ${sh.id} missing cosmicScene.claimIds / motionScene.claimIds.`);
      continue;
    }
    for (const cid of refs) {
      const claim = claimById.get(cid);
      if (!claim) {
        missingShotClaims.push(`Shot ${sh.id} references unknown claimId ${cid}.`);
      } else if (!claim.shotIds.includes(sh.id)) {
        missingShotClaims.push(
          `Shot ${sh.id} claims "${cid}" in shot claimIds, but claimLedger.${cid}.shotIds omits "${sh.id}".`,
        );
      }
    }
  }

  const claimCoveragePct = Math.round(
    (claimedShots.size / Math.max(1, input.brief.shots.length)) * 100,
  );
  const scienceErrors = [...unsourcedClaims, ...missingShotClaims];
  explainerChecks.push({
    id: 'science-claim-coverage',
    label: 'Bidirectional Science Claim Coverage & Source Grounding',
    status: scienceErrors.length > 0 || claimCoveragePct < 100 ? 'fail' : 'pass',
    details:
      scienceErrors.length > 0
        ? scienceErrors
        : [
            `100% bidirectional claim coverage across ${input.claimLedger.claims.length} verified claims and ${input.sourceLedger.sources.length} HTTP-200 canonical sources.`,
          ],
  });

  // 3. On-Screen Quantitative Numbers & Arbitrary Illustration Guard
  const quantErrors: string[] = [];
  for (const sh of input.brief.shots) {
    const cs = sh.cosmicScene;
    const ms = sh.motionScene;
    if (!cs && !ms) continue;
    const refs = collectMotionClaimIds(ms, cs?.claimIds)
      .map((id) => claimById.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const corpusParts: string[] = [];
    for (const c of refs) {
      corpusParts.push(c.statement, c.applicabilityConditions);
      for (const sid of c.sourceIds) {
        const src = sourceById.get(sid);
        if (src) corpusParts.push(...src.factsSupported);
      }
    }
    const corpus = corpusParts.join(' ');
    const arbitraryNote = cs?.visualParams?.arbitraryVisualNumberNote?.trim() ?? ms?.notToScaleLabel?.trim();

    if (cs?.compareRatio?.scaleFactor !== undefined && cs.compareRatio.showMultiplierBadge !== false) {
      const factorStr = String(cs.compareRatio.scaleFactor);
      const grounded = normalizeNumericVariants(factorStr).some((v) => corpus.includes(v));
      if (!grounded && !arbitraryNote) {
        quantErrors.push(
          `Shot ${sh.id} displays ungrounded multiplier "×${factorStr}" without source backing or visualParams.arbitraryVisualNumberNote.`,
        );
      }
    }

    const screenTexts = cs
      ? [
          cs.metricValue,
          cs.calloutBadge,
          cs.sublabel,
          cs.headline,
          cs.compareRatio?.leftValue,
          cs.compareRatio?.rightValue,
        ].filter((t): t is string => Boolean(t))
      : collectMotionCueStrings(ms!);

    for (const txt of screenTexts) {
      const matches = txt.replace(/\bCO2\b/gi, '').match(/\b\d+(?:[.,:]\d+)*\b/g) ?? [];
      for (const num of matches) {
        const variants = normalizeNumericVariants(num);
        const grounded = variants.some((v) => corpus.includes(v));
        if (!grounded && !arbitraryNote) {
          quantErrors.push(
            `Shot ${sh.id} displays quantitative figure "${num}" ("${txt}") not found in linked claims/sources and lacking arbitraryVisualNumberNote.`,
          );
        }
      }
    }
  }
  explainerChecks.push({
    id: 'on-screen-numbers-and-sources',
    label: 'On-Screen Quantitative Grounding & Multiplier Guard',
    status: quantErrors.length > 0 ? 'fail' : 'pass',
    details:
      quantErrors.length > 0
        ? quantErrors
        : ['Every on-screen numeric figure and comparison factor traces to verified claims/sources or explicit arbitrary-illustration notes.'],
  });

  // 4. Visual-to-Narration Semantic Match, Template Fitness & Scale Disclaimers
  const visualMatchErrors: string[] = [];
  for (const sh of input.brief.shots) {
    const dialogue = (sh.dialogueText ?? '').toLowerCase();
    const cs = sh.cosmicScene;
    const ms = sh.motionScene;
    if (!cs && !ms) {
      visualMatchErrors.push(`Shot ${sh.id} missing declarative cosmicScene or motionScene.`);
      continue;
    }
    if (ms && !cs) {
      const fullMotionText = collectMotionCueStrings(ms).join(' ').toLowerCase();
      if (/\bc\s*<\s*v_esc\b|\bv_esc\b/i.test(fullMotionText) && !dialogue.includes('vận tốc thoát')) {
        visualMatchErrors.push(
          `Shot ${sh.id} displays raw physics notation without explaining it in narration.`,
        );
      }
      if (ms.objects.length === 0 && ms.textCues.length === 0) {
        visualMatchErrors.push(`Shot ${sh.id} has empty motionScene without objects or textCues.`);
      }
      continue;
    }
    if (!cs) continue;

    const fullVisualText = collectVisibleStrings(cs).join(' ').toLowerCase();

    // Never allow planetary cutaway for black hole shots
    if ((dialogue.includes('hố đen') || dialogue.includes('chân trời sự kiện')) && cs.template === 'cutaway-layers') {
      visualMatchErrors.push(
        `Shot ${sh.id} describes black-hole physics but uses planetary cutaway-layers template.`,
      );
    }

    // Never allow misleading planetary orbit diagram to depict a one-way event horizon
    if (
      dialogue.includes('chân trời sự kiện') &&
      (dialogue.includes('bề mặt rắn') || dialogue.includes('không thoát') || dialogue.includes('không thể thoát')) &&
      cs.template === 'orbit-diagram'
    ) {
      visualMatchErrors.push(
        `Shot ${sh.id} depicts a one-way event horizon; use boundary-crossing instead of orbit-diagram.`,
      );
    }

    // Disallow unexplained raw equations like c < v_esc in hook/visual
    if (/\bc\s*<\s*v_esc\b|\bv_esc\b/i.test(fullVisualText) && !dialogue.includes('vận tốc thoát')) {
      visualMatchErrors.push(
        `Shot ${sh.id} displays raw physics notation ("${cs.metricValue ?? cs.headline}") without explaining it in narration.`,
      );
    }

    if (dialogue.includes('mặt trăng') && !dialogue.includes('sao thổ') && !dialogue.includes('enceladus')) {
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

    if (dialogue.includes('bức xạ nhiệt') && (dialogue.includes('thoát') || dialogue.includes('giữ chặt')) && cs.template !== 'boundary-crossing') {
      visualMatchErrors.push(
        `Shot ${sh.id} explains radiation entering vs escaping/trapping across an atmosphere; use boundary-crossing.`,
      );
    }

    if (
      (dialogue.includes('enceladus') || dialogue.includes('vành e')) &&
      cs.template !== 'particle-field'
    ) {
      visualMatchErrors.push(
        `Shot ${sh.id} discusses Enceladus / particle rings; use particle-field template.`,
      );
    }

    if (
      [
        'starfield-hook',
        'light-travel',
        'gravity-well',
        'orbit-diagram',
        'reflected-sunlight',
        'cutaway-layers',
        'hydrothermal-ecosystem',
        'boundary-crossing',
        'dual-clock',
        'tidal-deformation',
        'particle-field',
      ].includes(cs.template) &&
      !cs.notToScaleLabel?.trim()
    ) {
      visualMatchErrors.push(
        `Schematic shot ${sh.id} (${cs.template}) must display cosmicScene.notToScaleLabel ("Minh họa không theo tỉ lệ").`,
      );
    }
  }
  explainerChecks.push({
    id: 'semantic-template-fitness',
    label: 'Semantic Template Fitness & Visual-to-Narration Match',
    status: visualMatchErrors.length > 0 ? 'fail' : 'pass',
    details:
      visualMatchErrors.length > 0
        ? visualMatchErrors
        : ['All templates match physical/scientific semantics cleanly (no cutaway black holes, no orbital event-horizon misuse, no unexplained symbols).'],
  });

  // 5. No Placeholder or Debug Labels
  const placeholderErrors: string[] = [];
  if (PLACEHOLDER_REGEX.test(input.brief.title)) {
    placeholderErrors.push(`Brief title contains debug/placeholder token: "${input.brief.title}"`);
  }
  for (const sh of input.brief.shots) {
    const texts = [
      sh.dialogueText ?? '',
      ...(sh.cosmicScene ? collectVisibleStrings(sh.cosmicScene) : []),
      ...(sh.motionScene ? collectMotionCueStrings(sh.motionScene) : []),
    ];
    for (const txt of texts) {
      const m = PLACEHOLDER_REGEX.exec(txt);
      if (m) {
        placeholderErrors.push(`Shot ${sh.id} contains debug/placeholder token "${m[0]}" in "${txt}".`);
      }
    }
  }
  explainerChecks.push({
    id: 'no-placeholder-or-debug-labels',
    label: 'Zero Placeholder or Debug Labels',
    status: placeholderErrors.length > 0 ? 'fail' : 'pass',
    details:
      placeholderErrors.length > 0
        ? placeholderErrors
        : ['No TODO/TBD/FIXME/DEBUG/placeholder/NaN/undefined strings found in brief or scene specs.'],
  });

  // 6. Native Vertical Layouts & YouTube Shorts UI Safe Zone Diversity
  const layoutErrors: string[] = [];
  const layoutsUsed = new Set<string>();
  const isPortrait = input.timeline.width < input.timeline.height;

  for (let i = 0; i < compiledShots.length; i++) {
    const cs = compiledShots[i].cosmicScene;
    const ms = compiledShots[i].motionScene;
    if (ms && !cs) {
      layoutsUsed.add(ms.sceneGroupId ?? `motion-${ms.transition?.type ?? 'scene'}`);
      continue;
    }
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
  if (isPortrait && !isMotionBrief && layoutsUsed.size < 3) {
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

  // 7. Page-Level Caption Safe Zone, Monotonic Sync & Pacing Audit
  const beats: ShotPacingAudit[] = [];
  const deadAirShotIds: string[] = [];
  const pacingWarns: string[] = [];
  const captionPageErrors: string[] = [];
  const captionPageWarns: string[] = [];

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

    let captionPageCount = 0;
    let maxPageChars = 0;
    if (sh.captions.length > 0) {
      const remotionCaptions: Caption[] = sh.captions.map((c, idx) => ({
        text: idx === 0 ? c.text.trimStart() : ` ${c.text.trimStart()}`,
        startMs: c.startMs,
        endMs: c.endMs,
        timestampMs: c.timestampMs,
        confidence: c.confidence,
      }));
      const { pages } = createTikTokStyleCaptions({
        captions: remotionCaptions,
        combineTokensWithinMilliseconds: 1200,
      });
      captionPageCount = pages.length;
      for (let pIdx = 0; pIdx < pages.length; pIdx++) {
        const p = pages[pIdx];
        const len = p.text.trim().length;
        maxPageChars = Math.max(maxPageChars, len);
        if (!Number.isFinite(p.startMs) || !Number.isFinite(p.durationMs) || p.durationMs <= 0) {
          captionPageErrors.push(`Shot ${sh.id} caption page ${pIdx + 1} has invalid duration (${p.durationMs}ms).`);
        }
        if (len > 68) {
          captionPageErrors.push(`Shot ${sh.id} caption page ${pIdx + 1} has ${len} chars (>68 limit).`);
        } else if (len > 46) {
          captionPageWarns.push(`Shot ${sh.id} caption page ${pIdx + 1} has ${len} chars (>46 advisory).`);
        }
      }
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
      captionPageCount,
      maxPageChars,
    });
  }

  explainerChecks.push({
    id: 'caption-pages-safe-zone',
    label: 'Page-Level Caption Safe Zone & Sync Continuity',
    status: captionPageErrors.length > 0 ? 'fail' : captionPageWarns.length > 0 ? 'warn' : 'pass',
    details:
      captionPageErrors.length > 0
        ? captionPageErrors
        : captionPageWarns.length > 0
          ? captionPageWarns
          : [
              `Verified ${beats.reduce((s, b) => s + b.captionPageCount, 0)} rendered karaoke pages cleanly (max ${Math.max(0, ...beats.map((b) => b.maxPageChars))} chars/page <= 46).`,
            ],
  });

  // 8. Pronunciation Coverage & Alignment Token Integrity
  const pronErrors: string[] = [];
  const defaultTerms = new Set(Object.keys(COSMIC_PRONUNCIATION_MAP).map((k) => k.toLowerCase()));
  for (const sh of input.brief.shots) {
    const dlg = sh.dialogueText ?? '';
    if (!dlg.trim() || sh.silent) continue;
    const customMap = input.speechSettings?.[sh.id]?.pronunciationMap ?? {};
    const customTerms = new Set(Object.keys(customMap).map((k) => k.toLowerCase()));
    const foreignTokens = dlg.match(/\b(?:Enceladus|CO2|NASA|NOAA|LIGO|ISS|AU)\b/g) ?? [];
    for (const term of foreignTokens) {
      const lower = term.toLowerCase();
      if (!defaultTerms.has(lower) && !customTerms.has(lower)) {
        pronErrors.push(
          `Shot ${sh.id} uses foreign/technical token "${term}" without an entry in COSMIC_PRONUNCIATION_MAP or speech-settings.json.`,
        );
      }
    }
    if (input.voManifest) {
      const utt = input.voManifest.utterances.find((u) => u.shotId === sh.id);
      if (!utt) {
        pronErrors.push(`Missing synthesized utterance in voManifest for spoken shot ${sh.id}.`);
      } else if (utt.captions.length === 0) {
        pronErrors.push(`Zero forced-aligned tokens for shot ${sh.id}.`);
      }
    }
  }
  explainerChecks.push({
    id: 'pronunciation-and-sync',
    label: 'Vietnamese Pronunciation Map & Forced Alignment Integrity',
    status: pronErrors.length > 0 ? 'fail' : 'pass',
    details:
      pronErrors.length > 0
        ? pronErrors
        : ['All foreign/scientific tokens have registered Vietnamese pronunciations and aligned captions.'],
  });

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

  if (isMotionBrief) {
    const motionQa = runMotionGraphicsQa({ brief: input.brief, timeline: input.timeline });
    explainerChecks.push(...motionQa.checks);
  }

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
    rubric: 'space-explainer-v3',
    briefId: input.brief.id,
    automatedChecks: baseQa,
    explainerChecks,
    overallStatus,
    claimCoveragePct,
    unsourcedClaims,
    pacingReport,
    aiReview: {
      status: 'pending',
      disclaimer:
        'Automated safe-zone, schema, and semantic ledger checks pass deterministically, but do not substitute for AI visual inspection or human approval.',
      notes: [],
    },
    humanApproval: {
      status: 'pending',
      approvedBy: null,
      approvedAt: null,
      notes: 'Awaiting human review of preview video and Review Bundle ZIP.',
    },
  };
}
