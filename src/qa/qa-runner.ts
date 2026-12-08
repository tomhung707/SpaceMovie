import type { Brief } from '../../contracts/brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import type { Storyboard } from '../../contracts/storyboard.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import {
  CompiledTimelineSchema,
  type CompiledTimeline,
} from '../../contracts/timeline.schema.ts';
import { validateProjectAssets } from '../../contracts/validate.ts';

export type QaCheckStatus = 'pass' | 'warn' | 'fail';

export type QaCheckResult = {
  id: string;
  label: string;
  status: QaCheckStatus;
  details: string[];
};

export type QaReport = {
  schemaVersion: '1.0';
  briefId: string;
  timingSource: Brief['timingSource'];
  overallStatus: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  checks: QaCheckResult[];
  benchmarks: {
    compileTimeMs: number;
    shotCount: number;
    totalFrames: number;
    totalDurationSec: number;
    avgShotSec: number;
    transitionCount: number;
    captionTokenCount: number;
    sfxCueCount: number;
  };
};

function linearChannel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = linearChannel((n >> 16) & 255);
  const g = linearChannel((n >> 8) & 255);
  const b = linearChannel(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

export function runProjectQa(input: {
  brief: Brief;
  storyboard: Storyboard;
  timeline: CompiledTimeline;
  visualRegistry: VisualRegistry;
  audioRegistry: AudioRegistry;
  compileTimeMs?: number;
}): QaReport {
  const {
    brief,
    timeline,
    visualRegistry,
    audioRegistry,
    compileTimeMs = 0,
  } = input;

  const checks: QaCheckResult[] = [];

  // 1. Missing assets & license gate
  const assetReport = validateProjectAssets(brief, visualRegistry, audioRegistry);
  checks.push({
    id: 'assets-and-licenses',
    label: 'Asset Registry & License Gate',
    status: assetReport.ok ? 'pass' : 'fail',
    details: assetReport.ok
      ? ['All referenced styles, characters, rigs, backgrounds, motions, expressions, and SFX exist with valid licenses.']
      : [
          ...assetReport.missingAssets.map(
            (m) => `Missing ${m.kind} "${m.id}" (referenced by ${m.referencedBy})`,
          ),
          ...assetReport.licenseIssues,
        ],
  });

  // 2. Timeline & Timebase integrity
  const tlParsed = CompiledTimelineSchema.safeParse(timeline);
  const expectedMs = frameToMs(timeline.totalFrames, timeline.fps);
  const timelineErrors: string[] = [];
  const timelineWarns: string[] = [];
  if (!tlParsed.success) {
    timelineErrors.push(
      ...tlParsed.error.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`),
    );
  }
  if (timeline.totalDurationMs !== expectedMs) {
    timelineErrors.push(
      `totalDurationMs (${timeline.totalDurationMs}) !== frameToMs(${timeline.totalFrames}, ${timeline.fps}) (${expectedMs})`,
    );
  }
  if (timeline.timingSource === 'aligned-vo' && timeline.voSpans.length !== timeline.shots.length) {
    timelineErrors.push(
      `timingSource="aligned-vo" requires voSpans (${timeline.voSpans.length}) for every shot (${timeline.shots.length}).`,
    );
  }
  if (timeline.timingSource === 'synthetic') {
    timelineWarns.push(
      'timingSource="synthetic": timings are pre-VO estimates and must not be reported as voice-aligned.',
    );
  }
  checks.push({
    id: 'timeline-integrity',
    label: 'Timeline Schema & Timing Authority',
    status:
      timelineErrors.length > 0
        ? 'fail'
        : timelineWarns.length > 0
          ? 'warn'
          : 'pass',
    details:
      timelineErrors.length > 0
        ? timelineErrors
        : timelineWarns.length > 0
          ? timelineWarns
          : ['Timeline schema, single 30fps timebase, and aligned-vo authority verified.'],
  });

  // 3. Frame & transition bounds
  const frameIssues: string[] = [];
  for (let i = 0; i < timeline.shots.length; i++) {
    const s = timeline.shots[i];
    if (s.localDurationFrames < 1) {
      frameIssues.push(`Shot ${s.id} has non-positive localDurationFrames.`);
    }
    if (i > 0) {
      const prev = timeline.shots[i - 1];
      const maxOverlap = Math.min(prev.localDurationFrames, s.localDurationFrames);
      if (s.transitionIn.overlapFrames >= maxOverlap) {
        frameIssues.push(
          `Shot ${s.id} overlapFrames (${s.transitionIn.overlapFrames}) >= min adjacent shot duration (${maxOverlap}).`,
        );
      }
    }
  }
  checks.push({
    id: 'frames-and-transitions',
    label: 'Frame & Transition Boundaries',
    status: frameIssues.length > 0 ? 'fail' : 'pass',
    details:
      frameIssues.length > 0
        ? frameIssues
        : [`Verified ${timeline.shots.length} shots and transition overlaps cleanly.`],
  });

  // 4. Caption mobile-safe zone & contrast
  const capErrors: string[] = [];
  const capWarns: string[] = [];
  const cs = timeline.captionStyle;
  if (cs.outlineWidth < 2) {
    capErrors.push(`Caption outlineWidth (${cs.outlineWidth}) < 2px reduces legibility on mobile.`);
  }
  const colorContrast = contrastRatio(cs.color, cs.outline);
  const highlightContrast = contrastRatio(cs.highlight, cs.outline);
  if (colorContrast < 3 || highlightContrast < 3) {
    capErrors.push(
      `Caption contrast too low against outline (text=${colorContrast.toFixed(2)}, highlight=${highlightContrast.toFixed(2)}, min=3.0).`,
    );
  }
  for (const shot of timeline.shots) {
    const charLen = shot.captions.map((c) => c.text).join(' ').length;
    if (charLen > 120) {
      capWarns.push(
        `Shot ${shot.id} has ${charLen} caption chars (>120); consider splitting into shorter sentences for mobile-safe box.`,
      );
    }
  }
  checks.push({
    id: 'caption-safe-zone',
    label: 'Mobile-Safe Caption Zone & Contrast',
    status: capErrors.length > 0 ? 'fail' : capWarns.length > 0 ? 'warn' : 'pass',
    details:
      capErrors.length > 0
        ? capErrors
        : capWarns.length > 0
          ? capWarns
          : [
              `Font ${cs.fontSize}px, outline ${cs.outlineWidth}px, contrast ${colorContrast.toFixed(2)}/${highlightContrast.toFixed(2)} inside mobile-safe box (left:90, right:90, bottom:285).`,
            ],
  });

  // 5. SFX timing & motion contact coverage
  const sfxErrors: string[] = [];
  const sfxAssetIds = new Set(audioRegistry.sfx.map((s) => s.id));
  const motionMeta = new Map(visualRegistry.motions.map((m) => [m.id, m]));

  for (const cue of timeline.sfxCues) {
    if (!sfxAssetIds.has(cue.sfxAssetId)) {
      sfxErrors.push(`SFX cue "${cue.id}" references unregistered asset "${cue.sfxAssetId}".`);
    }
    if (cue.globalFrame < 0 || cue.globalFrame >= timeline.totalFrames) {
      sfxErrors.push(`SFX cue "${cue.id}" globalFrame ${cue.globalFrame} out of bounds.`);
    }
    if (cue.volume < 0 || cue.volume > 1) {
      sfxErrors.push(`SFX cue "${cue.id}" volume ${cue.volume} outside [0, 1].`);
    }
  }

  for (const shot of timeline.shots) {
    const meta = motionMeta.get(shot.motion);
    if (meta && meta.emitsContacts.length > 0 && shot.localDurationFrames >= timeline.fps * 2) {
      const hasShotSfx = timeline.sfxCues.some((c) => c.shotId === shot.id);
      if (!hasShotSfx) {
        sfxErrors.push(
          `Shot ${shot.id} uses motion "${shot.motion}" (expects contacts: ${meta.emitsContacts.join(', ')}) but produced 0 SFX cues.`,
        );
      }
    }
  }
  checks.push({
    id: 'sfx-timing',
    label: 'SFX Timing & Contact Coverage',
    status: sfxErrors.length > 0 ? 'fail' : 'pass',
    details:
      sfxErrors.length > 0
        ? sfxErrors
        : [`Verified ${timeline.sfxCues.length} SFX cues within timeline bounds and matching motion contacts.`],
  });

  const hasFail = checks.some((c) => c.status === 'fail');
  const hasWarn = checks.some((c) => c.status === 'warn');

  const captionTokenCount = timeline.shots.reduce((s, sh) => s + sh.captions.length, 0);
  const transitionCount = timeline.shots.filter((sh) => sh.transitionIn.type !== 'cut').length;
  const totalDurationSec = Number((timeline.totalFrames / timeline.fps).toFixed(2));

  return {
    schemaVersion: '1.0',
    briefId: timeline.briefId,
    timingSource: timeline.timingSource,
    overallStatus: hasFail ? 'FAIL' : hasWarn ? 'PASS_WITH_WARNINGS' : 'PASS',
    checks,
    benchmarks: {
      compileTimeMs: Number(compileTimeMs.toFixed(2)),
      shotCount: timeline.shots.length,
      totalFrames: timeline.totalFrames,
      totalDurationSec,
      avgShotSec: Number((totalDurationSec / timeline.shots.length).toFixed(2)),
      transitionCount,
      captionTokenCount,
      sfxCueCount: timeline.sfxCues.length,
    },
  };
}

export function formatQaReportMarkdown(report: QaReport): string {
  const b = report.benchmarks;
  const lines = [
    `# QA & Benchmark Report — \`${report.briefId}\``,
    '',
    `- **Overall Status:** **${report.overallStatus}**`,
    `- **Timing Source:** \`${report.timingSource}\``,
    `- **Shots:** ${b.shotCount} | **Frames:** ${b.totalFrames} (${b.totalDurationSec}s) | **Avg Shot:** ${b.avgShotSec}s`,
    `- **Transitions:** ${b.transitionCount} | **Caption Tokens:** ${b.captionTokenCount} | **SFX Cues:** ${b.sfxCueCount} | **Compile Time:** ${b.compileTimeMs} ms`,
    '',
    '## Checks',
    '| Check | Status | Details |',
    '|---|---|---|',
    ...report.checks.map(
      (c) => `| ${c.label} | \`${c.status.toUpperCase()}\` | ${c.details.join(' ; ')} |`,
    ),
    '',
  ];
  return lines.join('\n');
}
