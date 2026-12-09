import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { LongformFilmSchema } from '../../contracts/longform.schema.ts';
import {
  BlindAudienceQaSchema,
  EpisodeOutlineSchema,
  StoryCriticReportSchema,
} from '../../contracts/story-engine.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { loadSeriesMemory } from '../../src/story/series-memory.ts';
import { evaluateEpisodeOutline } from '../../src/story/story-critic.ts';
import { auditPacing } from './pacing-audit.ts';

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      project: { type: 'string', default: 'projects/tomhung-ep01-last-guest' },
      memory: { type: 'string', default: 'projects/tomhung-series/series-memory.json' },
      out: { type: 'string' },
    },
  });

  const projectDir = path.resolve(positionals[0] ?? values.project!);
  const memoryPath = path.resolve(values.memory!);

  const [outlineRaw, filmRaw, tlRaw, voRaw] = await Promise.all([
    fs.readFile(path.join(projectDir, 'episode-outline.json'), 'utf8'),
    fs.readFile(path.join(projectDir, 'film.json'), 'utf8'),
    fs.readFile(path.join(projectDir, 'timeline.json'), 'utf8'),
    fs.readFile(path.join(projectDir, 'vo.manifest.json'), 'utf8'),
  ]);

  const outline = EpisodeOutlineSchema.parse(JSON.parse(outlineRaw));
  const film = LongformFilmSchema.parse(JSON.parse(filmRaw));
  const timeline = CompiledTimelineSchema.parse(JSON.parse(tlRaw));
  const voManifest = VoManifestSchema.parse(JSON.parse(voRaw));
  const memory = await loadSeriesMemory(memoryPath);

  const storyReport = evaluateEpisodeOutline(outline, memory);
  const pacingReport = auditPacing({ film, timeline, voManifest });

  const technicalErrors: string[] = [];
  if (timeline.totalDurationMs !== frameToMs(timeline.totalFrames, timeline.fps)) {
    technicalErrors.push(
      `Timebase drift: totalDurationMs (${timeline.totalDurationMs}) !== frameToMs(${timeline.totalFrames}, ${timeline.fps}).`,
    );
  }
  const technicalPass = technicalErrors.length === 0;

  const editingErrors: string[] = [];
  if (pacingReport.summary.unexplainedPostSpeechHoldsOver1_5s > 0) {
    editingErrors.push(
      `${pacingReport.summary.unexplainedPostSpeechHoldsOver1_5s} spoken shots hold >1.5s after speech without intentionalHoldReason.`,
    );
  }
  if (pacingReport.summary.deadAirRatioPct > 8) {
    editingErrors.push(
      `Dead air ratio ${pacingReport.summary.deadAirRatioPct}% exceeds 8% target ceiling.`,
    );
  }
  if (pacingReport.summary.redundantStaticRunCount > 0) {
    editingErrors.push(
      `Detected ${pacingReport.summary.redundantStaticRunCount} runs of 3+ consecutive identical camera+bg+motion shots.`,
    );
  }
  const editingPass = editingErrors.length === 0;

  let blindStatus: 'pass' | 'fail' | 'pending' = 'pending';
  let blindDetails: string[] = [
    'Blind audience QA file (blind-audience-qa.json) not found yet; narrative structural score alone cannot PASS audience gate.',
  ];

  const blindPath = path.join(projectDir, 'blind-audience-qa.json');
  try {
    const blindRaw = await fs.readFile(blindPath, 'utf8');
    const blind = BlindAudienceQaSchema.parse(JSON.parse(blindRaw));
    const accurateCount = blind.questions.filter((q) => q.accurate).length;
    const blindPassNow =
      blind.blindReviewIsolationConfirmed &&
      blind.pass &&
      accurateCount === 8 &&
      blind.confusionsOrGaps.length === 0;
    blindStatus = blindPassNow ? 'pass' : 'fail';
    blindDetails = [
      `Blind isolation=${blind.blindReviewIsolationConfirmed}, accurateAnswers=${accurateCount}/8, gaps=${blind.confusionsOrGaps.length}.`,
      ...blind.confusionsOrGaps,
    ];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
      blindStatus = 'fail';
      blindDetails = [`Invalid blind-audience-qa.json: ${(err as Error).message}`];
    }
  }

  const narrativePass = storyReport.deterministicStatus === 'PASS';
  const overallAutomatedPass =
    technicalPass && narrativePass && editingPass && blindStatus === 'pass';

  const upgraded = StoryCriticReportSchema.parse({
    ...storyReport,
    deterministicStatus: overallAutomatedPass ? 'PASS' : 'FAIL',
    fourAxisQa: {
      technicalQa: {
        status: technicalPass ? 'pass' : 'fail',
        details: technicalPass
          ? [`Schema valid, integer 30fps verified (${timeline.totalFrames} frames = ${timeline.totalDurationMs} ms).`]
          : technicalErrors,
      },
      narrativeQa: {
        status: narrativePass ? 'pass' : 'fail',
        details: [
          `Structural score ${storyReport.overallScore}/10 across 9 criteria (note: structural score never overrides Editing or Audience QA).`,
        ],
      },
      editingQa: {
        status: editingPass ? 'pass' : 'fail',
        details: editingPass
          ? [
              `Dead air ${pacingReport.summary.deadAirSec}s (${pacingReport.summary.deadAirRatioPct}%), max post-speech wait ${pacingReport.summary.maxPostSpeechWaitSec}s, unexplained >1.5s holds = 0.`,
            ]
          : editingErrors,
      },
      audienceQa: {
        status: blindStatus,
        details: blindDetails,
      },
      overallAutomatedPass,
      humanApprovalRequired: true,
    },
    humanApproval: {
      status: 'pending',
      notes: 'Four-axis QA is an automated screen only; final artistic & storytelling approval requires human review.',
    },
  });

  const outPath = path.resolve(values.out ?? path.join(projectDir, 'story-critic-report.json'));
  await fs.writeFile(outPath, JSON.stringify(upgraded, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(upgraded.fourAxisQa, null, 2));

  if (!overallAutomatedPass) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
