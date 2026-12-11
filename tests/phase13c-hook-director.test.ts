import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { BriefSchema } from '../contracts/brief.schema.ts';
import type { CompiledTimeline } from '../contracts/timeline.schema.ts';
import {
  applyHookPlan, chooseHookCandidate, createDraftHookPlan, evaluateHookPlan, finishDraftHook, hookPreset,
} from '../src/production/hook-director.ts';

const title = 'Trái Đất có vành đai thì sao?';

function fixture() {
  const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(
    new URL('../projects/cosmic-dieu-gi-xay-ra-neu-trai-dat-co-vanh-dai/brief.json', import.meta.url), 'utf8')));
  brief.title = title;
  brief.shots[0].voiceId = 'voice-tomhung';
  const draft = createDraftHookPlan(title, title);
  const plan = finishDraftHook(draft, brief);
  assert.equal(plan.state, 'authored');
  return { plan, brief: applyHookPlan(brief, plan) };
}

test('topic-only Hook Plan matures from a sourced story and reuses approved body shots', () => {
  const { plan, brief } = fixture();
  const result = evaluateHookPlan({ plan, brief });
  assert.equal(result.status, 'PASS', JSON.stringify(result.issues));
  assert.equal(plan.candidates.length, 3);
  assert.equal(result.humanReview, 'HUMAN_REVIEW_PENDING');
  assert.equal(result.retentionMeasurement, 'NOT_RUN');
  assert.equal(brief.shots[0].motionScene?.cameraTrack?.at(-1)?.progress, 1);
  assert.deepEqual(brief, applyHookPlan(brief, plan), 'Authoring must be idempotent on a resumed project');
  const risky = { ...plan.candidates[0], id: 'clickbait', scores: { clarity: 5, curiosity: 5, visual: 5, science: 2, payoff: 5 } };
  assert.notEqual(chooseHookCandidate([risky, ...plan.candidates])?.id, 'clickbait');
});

const negatives: [string, (input: ReturnType<typeof fixture> & { renderedIssues?: string[]; timeline?: CompiledTimeline }) => void][] = [
  ['HOOK_TEXT_TOO_SMALL', ({ brief }) => { brief.shots[0].motionScene!.textCues[1].fontSize = 24; }],
  ['HOOK_TEXT_TOO_LATE', ({ brief }) => { brief.shots[0].motionScene!.textCues[0].startFrame = 40; }],
  ['HOOK_TOPIC_MISMATCH', ({ plan }) => { plan.title = 'Sao Mộc sẽ đi đâu?'; }],
  ['HOOK_RENDERED_VISUAL', (input) => { input.renderedIssues = ['Frame 12: hook-title-1 overlaps ringed-earth.']; }],
  ['HOOK_SOUND_MISSING', ({ brief }) => { brief.shots[0].audioCues!.cinematicSfx = []; }],
  ['HOOK_DEAD_AIR', (input) => {
    const preset = hookPreset(input.plan);
    input.timeline = {
      shots: [{ captions: [{ startMs: 840 }] }],
      sfxCues: [{ shotId: input.brief.shots[0].id, sfxAssetId: preset.sound, localFrame: preset.impactFrame }],
    } as CompiledTimeline;
  }],
  ['HOOK_PAYOFF_MISSING', ({ plan }) => { plan.payoffShotId = 'unrelated-shot'; }],
];

for (const [code, mutate] of negatives) test(`Hook QA rejects ${code}`, () => {
  const input = fixture();
  mutate(input);
  const result = evaluateHookPlan(input);
  assert.equal(result.status, 'FAIL');
  assert.ok(result.issues.some((issue) => issue.code === code), JSON.stringify(result.issues));
});
