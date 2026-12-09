import {
  SeriesMemorySchema,
  type SeriesMemory,
} from '../../contracts/series-memory.schema.ts';
import {
  EpisodeOutlineSchema,
  StoryCriticReportSchema,
  type EpisodeOutline,
  type StoryCriticCriterionSchema,
  type StoryCriticReport,
} from '../../contracts/story-engine.schema.ts';
import type { z } from 'zod';
import { checkCharacterLockCompliance } from './series-memory.ts';

type Criterion = z.infer<typeof StoryCriticCriterionSchema>;

function checkHook(outline: EpisodeOutline): Criterion {
  const errors: string[] = [];
  if (outline.hook.hookWithinSeconds > 15) {
    errors.push(`Hook occurs at ${outline.hook.hookWithinSeconds}s (> 15s limit).`);
  }
  if (outline.hook.openingQuestion.trim().length < 12) {
    errors.push('Opening hook question is too thin or generic.');
  }
  if (outline.hook.firstVisualMystery.trim().length < 12) {
    errors.push('First visual mystery lacks concrete HD-2D imagery.');
  }
  return {
    id: 'hook-strength',
    label: 'Hook có hấp dẫn không? (Visual/Question Hook <= 15s)',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? Math.max(2, 8 - errors.length * 3) : 9,
    details: errors.length
      ? errors
      : [`Opens at ${outline.hook.hookWithinSeconds}s with visual mystery & clear episode promise.`],
  };
}

function checkMotivation(outline: EpisodeOutline): Criterion {
  const errors: string[] = [];
  if (outline.motivation.externalGoal.trim().length < 10) errors.push('External goal is underspecified.');
  if (outline.motivation.internalNeed.trim().length < 10) errors.push('Internal emotional need is underspecified.');
  if (outline.motivation.stakesIfFailed.trim().length < 10) errors.push('Stakes if failed are missing.');
  return {
    id: 'character-motivation',
    label: 'Nhân vật có động cơ rõ ràng không?',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? 3 : 9,
    details: errors.length
      ? errors
      : ['External goal, internal emotional need, and failure stakes are clearly defined.'],
  };
}

function checkEscalation(outline: EpisodeOutline): Criterion {
  const act1Tensions = outline.beats.filter((b) => b.act === 1).map((b) => b.conflictTension);
  const act2Tensions = outline.beats.filter((b) => b.act === 2).map((b) => b.conflictTension);
  const climaxTension = Math.max(...outline.beats.slice(0, -1).map((b) => b.conflictTension));
  const avgAct1 = act1Tensions.reduce((a, b) => a + b, 0) / Math.max(1, act1Tensions.length);
  const avgAct2 = act2Tensions.reduce((a, b) => a + b, 0) / Math.max(1, act2Tensions.length);
  const errors: string[] = [];

  if (act1Tensions.length === 0 || act2Tensions.length === 0) {
    errors.push('Outline must span Act 1, Act 2, and Act 3 beats.');
  }
  if (avgAct2 <= avgAct1) {
    errors.push(`Act 2 average tension (${avgAct2.toFixed(1)}) does not escalate above Act 1 (${avgAct1.toFixed(1)}).`);
  }
  if (climaxTension < 7) {
    errors.push(`Peak conflict tension (${climaxTension}) is below dramatic threshold (7).`);
  }
  return {
    id: 'escalating-conflict',
    label: 'Mâu thuẫn có tăng dần không?',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? 3 : 9,
    details: errors.length
      ? errors
      : [`Tension climbs from Act 1 avg ${avgAct1.toFixed(1)} to Act 2 avg ${avgAct2.toFixed(1)} (peak ${climaxTension}).`],
  };
}

function checkClueLogic(outline: EpisodeOutline, beatIndex: Map<string, number>): Criterion {
  const clueBeats = outline.beats.filter((b) => b.revealsClue);
  const errors: string[] = [];
  if (clueBeats.length === 0) {
    errors.push('No clue reveals exist in mystery outline.');
  }
  const finalBeatIdx = outline.beats.length - 1;
  for (const b of clueBeats) {
    if (b.propsUsed.length === 0 || b.visualAction.trim().length < 10) {
      errors.push(`Clue at beat "${b.id}" is not grounded in a physical prop or visual check.`);
    }
    if ((beatIndex.get(b.id) ?? 0) === finalBeatIdx) {
      errors.push(`Clue at beat "${b.id}" arrives only at final resolution beat (too late).`);
    }
  }
  return {
    id: 'clue-logic',
    label: 'Manh mối có hợp lý không?',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? 4 : 9,
    details: errors.length
      ? errors
      : [`Verified ${clueBeats.length} prop-grounded clues placed before resolution.`],
  };
}

function checkTwistForeshadowing(outline: EpisodeOutline, beatIndex: Map<string, number>): Criterion {
  const twists = outline.beats.filter((b) => b.isTwist);
  const errors: string[] = [];
  if (twists.length === 0) {
    return {
      id: 'twist-foreshadowing',
      label: 'Plot twist có được chuẩn bị trước không?',
      status: 'warn',
      score: 7,
      details: ['No explicit beat flagged isTwist; verify surprise beat intentionally omitted or add flag.'],
    };
  }
  for (const twist of twists) {
    const twistIdx = beatIndex.get(twist.id) ?? -1;
    const validSetup = outline.setupPayoffs.some((sp) => {
      const sIdx = beatIndex.get(sp.setupBeatId) ?? 9999;
      const pIdx = beatIndex.get(sp.payoffBeatId) ?? -1;
      return sp.foreshadowed && sIdx < twistIdx && pIdx >= twistIdx;
    });
    if (!validSetup) {
      errors.push(`Twist beat "${twist.id}" lacks an earlier foreshadowed setupPayoff item.`);
    }
  }
  return {
    id: 'twist-foreshadowing',
    label: 'Plot twist có được chuẩn bị trước không?',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? 2 : 9,
    details: errors.length
      ? errors
      : [`Verified ${twists.length} twist(s) backed by earlier setup/payoff beats.`],
  };
}

function checkRedundancy(outline: EpisodeOutline): Criterion {
  const errors: string[] = [];
  for (const b of outline.beats) {
    if (b.isRedundantWithBeatId) {
      errors.push(`Beat "${b.id}" is flagged redundant with "${b.isRedundantWithBeatId}".`);
    }
  }
  for (let i = 1; i < outline.beats.length; i++) {
    const prev = outline.beats[i - 1];
    const curr = outline.beats[i];
    if (
      prev.locationId === curr.locationId &&
      prev.summary.trim().toLowerCase() === curr.summary.trim().toLowerCase()
    ) {
      errors.push(`Adjacent beats "${prev.id}" and "${curr.id}" repeat identical summary & location.`);
    }
  }
  return {
    id: 'no-redundancy',
    label: 'Có tình tiết thừa hoặc lặp lại không?',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? 3 : 9,
    details: errors.length ? errors : [`Checked ${outline.beats.length} beats with zero duplicates.`],
  };
}

function checkPromiseAndPayoff(
  outline: EpisodeOutline,
  beatIndex: Map<string, number>,
  memory: SeriesMemory,
): Criterion {
  const errors: string[] = [];
  if (!outline.resolution.answersInitialPromise) {
    errors.push('Resolution does not answer the opening episode promise.');
  }
  if (outline.emotionalArc.startEmotion.toLowerCase() === outline.emotionalArc.endEmotion.toLowerCase()) {
    errors.push('Emotional arc ends identically to startEmotion without change.');
  }
  for (const sp of outline.setupPayoffs) {
    const sIdx = beatIndex.get(sp.setupBeatId);
    const pIdx = beatIndex.get(sp.payoffBeatId);
    if (sIdx === undefined || pIdx === undefined || sIdx >= pIdx) {
      errors.push(`Setup/payoff "${sp.id}" has invalid beat ordering (${sp.setupBeatId} -> ${sp.payoffBeatId}).`);
    }
  }
  const canonMysteries = new Set(
    memory.unresolvedMysteries.filter((m) => m.canonStatus === 'approved-canon').map((m) => m.id),
  );
  for (const loop of outline.openLoops) {
    if (loop.resolvedInEpisode) {
      const oIdx = beatIndex.get(loop.openedAtBeatId);
      const rIdx = loop.resolvedAtBeatId ? beatIndex.get(loop.resolvedAtBeatId) : undefined;
      if (oIdx === undefined || rIdx === undefined || rIdx <= oIdx) {
        errors.push(`Open loop "${loop.id}" marked resolved but lacks valid later resolvedAtBeatId.`);
      }
    } else if (!loop.carriedToSeriesMysteryId || !canonMysteries.has(loop.carriedToSeriesMysteryId)) {
      errors.push(`Unresolved loop "${loop.id}" neither resolves in-episode nor links to an approved Series Mystery ID.`);
    }
  }
  return {
    id: 'promise-payoff',
    label: 'Kết thúc có giải quyết lời hứa ban đầu không?',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? 3 : 9,
    details: errors.length
      ? errors
      : [`Verified initial promise payoff, ${outline.setupPayoffs.length} setup/payoffs, and ${outline.openLoops.length} open loops.`],
  };
}

function checkShowDontTell(outline: EpisodeOutline): Criterion {
  const errors: string[] = [];
  const visualBeats = outline.beats.filter((b) => b.propsUsed.length > 0 && b.visualAction.trim().length >= 12);
  const heavyTalkBeats = outline.beats.filter((b) => b.spokenOrVoiceCount >= 3 && b.propsUsed.length === 0);

  if (visualBeats.length < Math.ceil(outline.beats.length * 0.65)) {
    errors.push(`Only ${visualBeats.length}/${outline.beats.length} beats show prop-grounded visual action (target >= 65%).`);
  }
  if (heavyTalkBeats.length > 0) {
    errors.push(
      `Beats with heavy dialogue & zero visual props: ${heavyTalkBeats.map((b) => b.id).join(', ')}.`,
    );
  }
  return {
    id: 'show-dont-tell',
    label: 'Hình ảnh có thực sự kể chuyện không? (Show, Don\'t Tell)',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? 4 : 9,
    details: errors.length
      ? errors
      : [`${visualBeats.length}/${outline.beats.length} beats drive narrative via visual props and concrete action.`],
  };
}

function checkCharacterLockAndCanon(outline: EpisodeOutline, memory: SeriesMemory): Criterion {
  const lockCheck = checkCharacterLockCompliance(memory, {
    characterId: outline.protagonistId,
    voiceId: outline.protagonistVoiceId,
    narratorVoiceId: outline.narratorVoiceId,
  });
  const errors = [...lockCheck.errors];
  const approvedLocs = new Set(
    memory.locations.filter((l) => l.status === 'approved-canon').map((l) => l.id),
  );
  for (const beat of outline.beats) {
    if (!approvedLocs.has(beat.locationId)) {
      errors.push(`Beat "${beat.id}" references location "${beat.locationId}" missing from approved canon.`);
    }
  }
  return {
    id: 'character-lock-canon',
    label: 'Khóa nhân vật TomHưng & Series Canon Compliance',
    status: errors.length ? 'fail' : 'pass',
    score: errors.length ? 1 : 10,
    details: errors.length
      ? errors
      : [`Locked protagonist "${memory.protagonist.characterId}" + voice "${memory.protagonist.voiceId}" verified against canon.`],
  };
}

/** Deterministic 9-criterion Story Critic evaluation without consuming any model tokens. */
export function evaluateEpisodeOutline(
  rawOutline: EpisodeOutline,
  rawMemory: SeriesMemory,
): StoryCriticReport {
  const outline = EpisodeOutlineSchema.parse(rawOutline);
  const memory = SeriesMemorySchema.parse(rawMemory);
  const beatIndex = new Map(outline.beats.map((b, i) => [b.id, i]));

  const criteria: Criterion[] = [
    checkHook(outline),
    checkMotivation(outline),
    checkEscalation(outline),
    checkClueLogic(outline, beatIndex),
    checkTwistForeshadowing(outline, beatIndex),
    checkRedundancy(outline),
    checkPromiseAndPayoff(outline, beatIndex, memory),
    checkShowDontTell(outline),
    checkCharacterLockAndCanon(outline, memory),
  ];

  const hasFail = criteria.some((c) => c.status === 'fail');
  const overallScore = Number(
    (criteria.reduce((sum, c) => sum + c.score, 0) / criteria.length).toFixed(2),
  );

  return StoryCriticReportSchema.parse({
    schemaVersion: '1.0',
    episodeId: outline.episodeId,
    deterministicStatus: hasFail ? 'FAIL' : 'PASS',
    overallScore,
    criteria,
    humanApproval: {
      status: 'pending',
      notes: 'Deterministic Story Critic verified structural rules; editorial/emotional approval remains human-gated.',
    },
  });
}
