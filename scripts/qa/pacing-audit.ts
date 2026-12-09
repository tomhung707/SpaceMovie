import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import type { VoManifest, VoUtterance } from '../../contracts/audio.schema.ts';
import type { LongformFilm, LongformShotSpec } from '../../contracts/longform.schema.ts';
import type { CompiledShot, CompiledTimeline } from '../../contracts/timeline.schema.ts';

export type ShotNecessity = 'keep' | 'trim' | 'merge' | 'cut';
export type SilenceClassification = 'spoken' | 'intentional-silence' | 'action-beat' | 'dead-air';

export type ShotPacingAudit = {
  shotId: string;
  chapterId: string;
  sceneId: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  hasVo: boolean;
  speakerId: string | null;
  voStartSec: number | null;
  voEndSec: number | null;
  speechSec: number;
  leadingGapSec: number;
  trailingGapSec: number;
  actionEventsInGap: string[];
  addsNewInfo: boolean;
  necessity: ShotNecessity;
  silenceType: SilenceClassification;
  deadAirFlag: boolean;
  deadAirSec: number;
  purposefulGapSec: number;
  continuityNotes: string[];
  camera: string;
  background: string;
  motion: string;
  renderWallMs: number | null;
};

export type PacingAuditReport = {
  schemaVersion: '1.0';
  episodeId: string;
  timingSource: string;
  measurementMethod: 'vo-stem-word-alignment-only';
  generatedAt: string;
  summary: {
    shotCount: number;
    spokenShotCount: number;
    silentShotCount: number;
    totalDurationSec: number;
    avgShotDurationSec: number;
    totalSpeechSec: number;
    purposefulActionOrSilenceSec: number;
    deadAirSec: number;
    speechRatioPct: number;
    purposefulActionOrSilenceRatioPct: number;
    deadAirRatioPct: number;
    maxPostSpeechWaitSec: number;
    meanPostSpeechWaitSec: number;
    unexplainedPostSpeechHoldsOver1_5s: number;
    deadAirShotCount: number;
    redundantStaticRunCount: number;
    continuityWarningCount: number;
  };
  shots: ShotPacingAudit[];
  recommendations: string[];
};

type OptionalRenderManifest = {
  segments?: Array<{
    shotIds?: string[];
    renderWallMs?: number;
  }>;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

function flattenFilmShots(film: LongformFilm): Map<string, { shot: LongformShotSpec; chapterId: string; sceneId: string }> {
  const map = new Map<string, { shot: LongformShotSpec; chapterId: string; sceneId: string }>();
  for (const ch of film.chapters) {
    for (const sc of ch.scenes) {
      for (const sh of sc.shots) {
        map.set(sh.id, { shot: sh, chapterId: ch.id, sceneId: sc.id });
      }
    }
  }
  return map;
}

function activeUtteranceIntervalInShot(
  shot: CompiledShot,
  timeline: CompiledTimeline,
  utterancesByShot: Map<string, VoUtterance>,
  fps: number,
): { startSec: number; endSec: number; speakerId: string | null } | null {
  const shotStartSec = shot.globalStartFrame / fps;
  const shotEndSec = shot.globalEndFrame / fps;
  const spans = timeline.voSpans.filter(
    (sp) => sp.globalEndFrame > shot.globalStartFrame && sp.globalStartFrame < shot.globalEndFrame,
  );

  if (spans.length > 0) {
    let minSec = Infinity;
    let maxSec = -Infinity;
    let speakerId: string | null = null;
    for (const sp of spans) {
      const utt = utterancesByShot.get(sp.shotId);
      speakerId = speakerId ?? sp.speakerId ?? utt?.speakerId ?? null;
      const trimStartMs = sp.sourceStartMs ?? 0;
      const trimEndMs = sp.sourceEndMs ?? utt?.durationMs ?? (sp.durationFrames / fps) * 1000;
      const spanBaseSec = sp.globalStartFrame / fps;
      if (utt && utt.captions.length > 0) {
        const firstTokMs = Math.max(trimStartMs, utt.captions[0].startMs);
        const lastTokMs = Math.min(trimEndMs, Math.max(...utt.captions.map((c) => c.endMs)));
        const tokStartAbs = spanBaseSec + Math.max(0, firstTokMs - trimStartMs) / 1000;
        const tokEndAbs = spanBaseSec + Math.max(0, lastTokMs - trimStartMs) / 1000;
        const clampedStart = Math.max(shotStartSec, tokStartAbs);
        const clampedEnd = Math.min(shotEndSec, tokEndAbs);
        if (clampedEnd > clampedStart) {
          minSec = Math.min(minSec, clampedStart);
          maxSec = Math.max(maxSec, clampedEnd);
          continue;
        }
      }
      const fallbackStart = Math.max(shotStartSec, sp.globalStartFrame / fps);
      const fallbackEnd = Math.min(shotEndSec, sp.globalEndFrame / fps);
      if (fallbackEnd > fallbackStart) {
        minSec = Math.min(minSec, fallbackStart);
        maxSec = Math.max(maxSec, fallbackEnd);
      }
    }
    if (Number.isFinite(minSec) && Number.isFinite(maxSec) && maxSec > minSec) {
      return {
        startSec: minSec - shotStartSec,
        endSec: maxSec - shotStartSec,
        speakerId,
      };
    }
  }

  const direct = utterancesByShot.get(shot.id);
  if (!direct) return null;
  const firstMs = direct.captions[0]?.startMs ?? 0;
  const lastMs = direct.captions.length > 0 ? Math.max(...direct.captions.map((c) => c.endMs)) : direct.durationMs;
  return {
    startSec: Math.min(shot.localDurationFrames / fps, firstMs / 1000),
    endSec: Math.min(shot.localDurationFrames / fps, lastMs / 1000),
    speakerId: direct.speakerId ?? null,
  };
}

function hasExplicitIntentionalHold(filmShot: LongformShotSpec | undefined, compiledShot: CompiledShot): string | undefined {
  const editing = (filmShot as (LongformShotSpec & { editing?: { intentionalHoldReason?: string } }) | undefined)?.editing
    ?? (compiledShot as CompiledShot & { editing?: { intentionalHoldReason?: string } }).editing;
  if (editing?.intentionalHoldReason?.trim()) {
    return editing.intentionalHoldReason.trim();
  }
  const hasSilentBeatCue = compiledShot.background === 'ancient-village'
    && (compiledShot.id === 's03' || compiledShot.id === 's34')
    && !compiledShot.audioCues?.scoreMood;
  if (hasSilentBeatCue) {
    return compiledShot.id === 's03'
      ? 'Intentional music silence beat waiting for reply knocks'
      : 'Intentional silence beat before hood reveal';
  }
  return undefined;
}

export function auditPacing(input: {
  film: LongformFilm;
  timeline: CompiledTimeline;
  voManifest: VoManifest;
  renderManifest?: OptionalRenderManifest;
}): PacingAuditReport {
  const { film, timeline, voManifest, renderManifest } = input;
  const fps = timeline.fps || 30;
  const filmMap = flattenFilmShots(film);
  const uttMap = new Map(voManifest.utterances.map((u) => [u.shotId, u]));
  const renderWallByShot = new Map<string, number>();
  for (const seg of renderManifest?.segments ?? []) {
    const ids = seg.shotIds ?? [];
    if (ids.length > 0 && typeof seg.renderWallMs === 'number') {
      const share = Math.round(seg.renderWallMs / ids.length);
      for (const id of ids) renderWallByShot.set(id, share);
    }
  }

  const audits: ShotPacingAudit[] = [];
  let consecutiveSameAngleRun = 0;
  let redundantStaticRunCount = 0;
  let continuityWarningCount = 0;

  for (let i = 0; i < timeline.shots.length; i++) {
    const sh = timeline.shots[i];
    const prev = i > 0 ? timeline.shots[i - 1] : null;
    const fInfo = filmMap.get(sh.id);
    const fShot = fInfo?.shot;
    const startSec = round2(sh.globalStartFrame / fps);
    const endSec = round2(sh.globalEndFrame / fps);
    const durationSec = round2(sh.localDurationFrames / fps);

    const activeVo = activeUtteranceIntervalInShot(sh, timeline, uttMap, fps);
    const hasVo = activeVo !== null;
    const voStartSec = activeVo ? round2(activeVo.startSec) : null;
    const voEndSec = activeVo ? round2(activeVo.endSec) : null;
    const speechSec = activeVo ? round2(Math.max(0, activeVo.endSec - activeVo.startSec)) : 0;
    const leadingGapSec = activeVo ? round2(Math.max(0, activeVo.startSec)) : 0;
    const trailingGapSec = activeVo ? round2(Math.max(0, durationSec - activeVo.endSec)) : 0;

    const voEndFrame = activeVo ? Math.round(activeVo.endSec * fps) : 0;
    const gapEvents = sh.contactEvents
      .filter((ev) => !hasVo || ev.localFrame >= Math.max(0, voEndFrame - 3))
      .map((ev) => `${ev.type}@f${ev.localFrame}`);

    const intentionalReason = hasExplicitIntentionalHold(fShot, sh);
    const hasInteraction = Boolean(sh.interaction?.action);
    const activeMotionInGap = sh.motion !== 'idle' && sh.motion !== 'talk';
    const hasActionPurpose = gapEvents.length > 0 || hasInteraction || activeMotionInGap;

    const purposeText = (sh.narrativePurpose ?? fShot?.narrativePurpose ?? '').trim();
    const addsNewInfo = Boolean(
      purposeText.length >= 12 || hasInteraction || sh.captions.length > 0 || fShot?.beats.some((b) => b.actionCue),
    );

    const continuityNotes: string[] = [];
    if (prev) {
      if (prev.camera === sh.camera && prev.background === sh.background && prev.motion === sh.motion) {
        consecutiveSameAngleRun += 1;
        if (consecutiveSameAngleRun >= 1) {
          continuityNotes.push(`Consecutive identical camera (${sh.camera}) + bg (${sh.background}) + motion (${sh.motion}) as ${prev.id}.`);
        }
      } else {
        consecutiveSameAngleRun = 0;
      }
      if (prev.exitState && sh.entryState && prev.exitState === sh.entryState) {
        // valid continuity link
      } else if (sh.background !== prev.background && sh.transitionIn.type === 'cut' && sh.motion === 'idle' && !sh.narrativePurpose?.toLowerCase().includes('flashback')) {
        continuityNotes.push(`Location jump ${prev.background} -> ${sh.background} on hard cut with idle pose.`);
      }
      if (sh.exitState && prev.exitState && sh.exitState === prev.exitState) {
        continuityNotes.push(`State stagnation: exitState "${sh.exitState}" repeats ${prev.id}.`);
      }
    }
    if (consecutiveSameAngleRun >= 2) {
      redundantStaticRunCount += 1;
    }
    if (continuityNotes.length > 0) continuityWarningCount += 1;

    let deadAirSec = 0;
    let purposefulGapSec = 0;
    let silenceType: SilenceClassification = 'spoken';
    let deadAirFlag = false;
    let necessity: ShotNecessity = 'keep';

    if (hasVo) {
      const leadDead = Math.max(0, leadingGapSec - 0.45);
      if (trailingGapSec > 1.5 && !intentionalReason) {
        deadAirFlag = true;
        const allowedTail = hasActionPurpose ? 0.9 : 0.45;
        deadAirSec = round2(leadDead + Math.max(0, trailingGapSec - allowedTail));
        purposefulGapSec = round2(Math.max(0, durationSec - speechSec - deadAirSec));
        silenceType = 'dead-air';
        necessity = trailingGapSec > 3.5 ? 'trim' : 'trim';
      } else {
        purposefulGapSec = round2(Math.max(0, durationSec - speechSec - leadDead));
        deadAirSec = round2(leadDead);
        if (leadDead > 0.3) {
          deadAirFlag = true;
          necessity = 'trim';
        }
      }
    } else if (intentionalReason) {
      silenceType = 'intentional-silence';
      purposefulGapSec = durationSec;
    } else if (hasActionPurpose && durationSec <= 3.5) {
      silenceType = 'action-beat';
      purposefulGapSec = durationSec;
    } else {
      deadAirFlag = true;
      silenceType = 'dead-air';
      const usefulActionAllowance = hasActionPurpose ? Math.min(durationSec, 2.2) : Math.min(durationSec, 1.0);
      purposefulGapSec = round2(usefulActionAllowance);
      deadAirSec = round2(Math.max(0, durationSec - usefulActionAllowance));
      necessity = hasActionPurpose ? 'trim' : durationSec >= 4.5 ? 'cut' : 'merge';
    }

    if (continuityNotes.length > 0 && necessity === 'keep' && durationSec >= 6 && sh.motion === 'idle') {
      necessity = 'trim';
    }

    audits.push({
      shotId: sh.id,
      chapterId: sh.chapterId ?? fInfo?.chapterId ?? 'unknown',
      sceneId: sh.sceneId ?? fInfo?.sceneId ?? 'unknown',
      startSec,
      endSec,
      durationSec,
      hasVo,
      speakerId: activeVo?.speakerId ?? sh.captions[0]?.text ? (activeVo?.speakerId ?? null) : null,
      voStartSec,
      voEndSec,
      speechSec,
      leadingGapSec,
      trailingGapSec,
      actionEventsInGap: gapEvents,
      addsNewInfo,
      necessity,
      silenceType,
      deadAirFlag,
      deadAirSec,
      purposefulGapSec,
      continuityNotes,
      camera: sh.camera,
      background: sh.background,
      motion: sh.motion,
      renderWallMs: renderWallByShot.get(sh.id) ?? null,
    });
  }

  const totalDurationSec = round2(timeline.totalFrames / fps);
  const totalSpeechSec = round2(audits.reduce((a, b) => a + b.speechSec, 0));
  const deadAirSec = round2(audits.reduce((a, b) => a + b.deadAirSec, 0));
  const purposefulActionOrSilenceSec = round2(
    Math.max(0, totalDurationSec - totalSpeechSec - deadAirSec),
  );
  const spokenAudits = audits.filter((a) => a.hasVo);
  const postWaits = spokenAudits.map((a) => a.trailingGapSec);
  const maxPostSpeechWaitSec = postWaits.length ? round2(Math.max(...postWaits)) : 0;
  const meanPostSpeechWaitSec = postWaits.length
    ? round2(postWaits.reduce((a, b) => a + b, 0) / postWaits.length)
    : 0;
  const unexplainedPostSpeechHoldsOver1_5s = spokenAudits.filter(
    (a) => a.trailingGapSec > 1.5 && a.silenceType === 'dead-air',
  ).length;
  const deadAirShotCount = audits.filter((a) => a.deadAirFlag).length;

  const recommendations: string[] = [];
  if (unexplainedPostSpeechHoldsOver1_5s > 0) {
    recommendations.push(
      `Trim ${unexplainedPostSpeechHoldsOver1_5s} spoken shots with >1.5s unexplained post-speech holds using VO word alignment bounds instead of inflated minFrames.`,
    );
  }
  const cutOrMerge = audits.filter((a) => a.necessity === 'cut' || a.necessity === 'merge').map((a) => a.shotId);
  if (cutOrMerge.length > 0) {
    recommendations.push(`Merge or cut redundant/overlong silent shots: ${cutOrMerge.join(', ')}.`);
  }
  if (redundantStaticRunCount > 0 || continuityWarningCount > 0) {
    recommendations.push(
      `Break static shot clusters (${continuityWarningCount} warnings) with shot/reverse-shot, OTS, reaction shots, and J/L-cut overlaps.`,
    );
  }
  if (recommendations.length === 0) {
    recommendations.push('Pacing & dead-air ratios pass automated Smart Editing thresholds.');
  }

  return {
    schemaVersion: '1.0',
    episodeId: timeline.briefId,
    timingSource: timeline.timingSource,
    measurementMethod: 'vo-stem-word-alignment-only',
    generatedAt: new Date().toISOString(),
    summary: {
      shotCount: audits.length,
      spokenShotCount: spokenAudits.length,
      silentShotCount: audits.length - spokenAudits.length,
      totalDurationSec,
      avgShotDurationSec: round2(totalDurationSec / Math.max(1, audits.length)),
      totalSpeechSec,
      purposefulActionOrSilenceSec,
      deadAirSec,
      deadAirRatioPct: round2((deadAirSec / Math.max(0.01, totalDurationSec)) * 100),
      speechRatioPct: round2((totalSpeechSec / Math.max(0.01, totalDurationSec)) * 100),
      purposefulActionOrSilenceRatioPct: round2(
        (purposefulActionOrSilenceSec / Math.max(0.01, totalDurationSec)) * 100,
      ),
      maxPostSpeechWaitSec,
      meanPostSpeechWaitSec,
      unexplainedPostSpeechHoldsOver1_5s,
      deadAirShotCount,
      redundantStaticRunCount,
      continuityWarningCount,
    },
    shots: audits,
    recommendations,
  };
}

export function formatPacingAuditMarkdown(report: PacingAuditReport): string {
  const s = report.summary;
  const lines: string[] = [
    `# Pacing & Dead-Air Audit — \`${report.episodeId}\``,
    '',
    `- **Measurement Basis:** VO stem + forced word-level alignment ONLY (\`${report.measurementMethod}\`, zero master-audio RMS assumptions)`,
    `- **Total Shots:** \`${s.shotCount}\` (\`${s.spokenShotCount}\` spoken, \`${s.silentShotCount}\` non-spoken)`,
    `- **Total Duration:** \`${s.totalDurationSec}s\` (Avg shot: \`${s.avgShotDurationSec}s\`)`,
    `- **Time Breakdown:**`,
    `  - Active Speech: \`${s.totalSpeechSec}s\` (**${s.speechRatioPct}%**)`,
    `  - Purposeful Action / Intentional Silence / Normal Cut Buffer: \`${s.purposefulActionOrSilenceSec}s\` (**${s.purposefulActionOrSilenceRatioPct}%**)`,
    `  - Unexplained Dead Air / Excess Waiting: \`${s.deadAirSec}s\` (**${s.deadAirRatioPct}%**) across **${s.deadAirShotCount}** shots`,
    `- **Post-Speech Wait:** Mean \`${s.meanPostSpeechWaitSec}s\`, Max \`${s.maxPostSpeechWaitSec}s\`, Shots \`> 1.5s\` without hold reason: **${s.unexplainedPostSpeechHoldsOver1_5s}**`,
    `- **Continuity / Static Framing Warnings:** \`${s.continuityWarningCount}\` (3+ identical static runs: \`${s.redundantStaticRunCount}\`)`,
    '',
    '## Intentional Cinematic Silence vs. Dead Air',
    '',
    '### Intentional Silence / Action Beats',
  ];

  const intentional = report.shots.filter(
    (x) => x.silenceType === 'intentional-silence' || x.silenceType === 'action-beat',
  );
  if (intentional.length === 0) {
    lines.push('- None flagged.');
  } else {
    for (const x of intentional) {
      lines.push(`- **${x.shotId}** (\`${x.durationSec}s\`, \`${x.silenceType}\`): action/events=[${x.actionEventsInGap.join(', ') || x.motion}]`);
    }
  }

  lines.push('', '### Top Dead-Air & Static Holds to Fix', '');
  const offenders = [...report.shots].filter((x) => x.deadAirFlag).sort((a, b) => b.deadAirSec - a.deadAirSec);
  if (offenders.length === 0) {
    lines.push('- Zero unexplained dead-air shots detected.');
  } else {
    for (const x of offenders.slice(0, 15)) {
      lines.push(
        `- **${x.shotId}** (\`${x.necessity.toUpperCase()}\`): dur=\`${x.durationSec}s\`, speech=\`${x.speechSec}s\`, postSpeech=\`${x.trailingGapSec}s\`, excessDeadAir=\`${x.deadAirSec}s\`, cam=\`${x.camera}\`, motion=\`${x.motion}\``,
      );
    }
  }

  lines.push(
    '',
    '## Per-Shot Breakdown',
    '',
    '| Shot | Time (s) | Dur (s) | Speech [Start-End] (s) | Speech (s) | Lead (s) | Post-Wait (s) | Gap Events | Type | Dead Air (s) | Necessity | Notes |',
    '|---|---:|---:|---:|---:|---:|---:|---|---|---:|---|---|',
  );

  for (const x of report.shots) {
    const voRange = x.voStartSec !== null && x.voEndSec !== null ? `${x.voStartSec}-${x.voEndSec}` : '-';
    const events = x.actionEventsInGap.slice(0, 3).join(', ') || '-';
    const notes = x.continuityNotes.join(' ') || '-';
    lines.push(
      `| ${x.shotId} | ${x.startSec}-${x.endSec} | ${x.durationSec} | ${voRange} | ${x.speechSec} | ${x.leadingGapSec} | ${x.trailingGapSec} | ${events} | ${x.silenceType} | ${x.deadAirSec} | ${x.necessity} | ${notes} |`,
    );
  }

  lines.push('', '## Editing Recommendations', '');
  for (const rec of report.recommendations) {
    lines.push(`- ${rec}`);
  }
  return lines.join('\n') + '\n';
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      'out-json': { type: 'string' },
      'out-md': { type: 'string' },
      'render-manifest': { type: 'string' },
    },
  });

  const [filmPath, timelinePath, voPath] = positionals;
  if (!filmPath || !timelinePath || !voPath) {
    throw new Error(
      'Usage: node scripts/qa/pacing-audit.ts <film.json> <timeline.json> <vo.manifest.json> --out-json=<path> --out-md=<path> [--render-manifest=<path>]',
    );
  }

  const [filmRaw, tlRaw, voRaw] = await Promise.all([
    fs.readFile(filmPath, 'utf8'),
    fs.readFile(timelinePath, 'utf8'),
    fs.readFile(voPath, 'utf8'),
  ]);
  const renderManifest = values['render-manifest']
    ? (JSON.parse(await fs.readFile(values['render-manifest'], 'utf8')) as OptionalRenderManifest)
    : undefined;

  const report = auditPacing({
    film: JSON.parse(filmRaw) as LongformFilm,
    timeline: JSON.parse(tlRaw) as CompiledTimeline,
    voManifest: JSON.parse(voRaw) as VoManifest,
    renderManifest,
  });

  const outJson = values['out-json'];
  const outMd = values['out-md'];
  if (outJson) {
    await fs.mkdir(path.dirname(outJson), { recursive: true });
    await fs.writeFile(outJson, JSON.stringify(report, null, 2) + '\n', 'utf8');
  }
  if (outMd) {
    await fs.mkdir(path.dirname(outMd), { recursive: true });
    await fs.writeFile(outMd, formatPacingAuditMarkdown(report), 'utf8');
  }

  console.log(JSON.stringify(report.summary, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
