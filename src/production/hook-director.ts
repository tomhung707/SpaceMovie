import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { BriefSchema, type Brief } from '../../contracts/brief.schema.ts';
import { CameraKeyframeSchema, KineticTextCueSchema, type CameraKeyframe, type KineticTextCue } from '../../contracts/motion.schema.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { writeFileAtomic } from './checkpoint.ts';

export const hookPlanFile = 'hook-plan.json';
export const hookCandidateTypes = ['what-if', 'scientific-mystery', 'unexpected-consequence',
  'scale-comparison', 'counterintuitive-fact', 'visual-contradiction', 'direct-question', 'myth-vs-reality'] as const;
const presetIds = ['cosmic-impact', 'planet-reveal', 'gravity-shock', 'scale-shock', 'sudden-vanish',
  'scientific-mystery', 'catastrophe', 'time-distortion'] as const;
const line = z.string().trim().min(1).max(220);
const criteria = z.number().int().min(0).max(5);
export const HookPlanSchema = z.object({
  schemaVersion: z.literal('1.0'),
  state: z.enum(['draft', 'authored']),
  topic: line,
  centralQuestion: line,
  curiosityGap: line,
  spokenText: z.string().trim().min(1),
  displayLines: z.array(line).min(2).max(3),
  accentLine: z.number().int().min(0).max(2),
  title: line,
  alternateTitles: z.tuple([line, line]),
  thumbnailHeadline: line,
  subjectTerms: z.array(line).min(1).max(4),
  heroObjectId: line,
  visualTransformation: line,
  textMotion: line,
  cameraMovement: line,
  soundImpact: line,
  transition: line,
  expectedPayoff: line,
  payoffShotId: line,
  payoffClaimId: line.optional(),
  preset: z.enum(presetIds),
  endFrame: z.number().int().min(45).max(112).default(88),
  candidates: z.array(z.object({
    id: line, type: z.enum(hookCandidateTypes), displayLines: z.array(line).min(2).max(3),
    scores: z.object({ clarity: criteria, curiosity: criteria, science: criteria, visual: criteria, payoff: criteria }),
  })).min(3).max(5),
  selectedCandidateId: line,
});
export type HookPlan = z.infer<typeof HookPlanSchema>;
type Preset = { camera: 'punch' | 'dolly-out' | 'reveal' | 'parallax'; type: KineticTextCue['animation'];
  sound: string; impactFrame: number };
const presets = JSON.parse(fs.readFileSync(new URL('../../assets/hook-presets.json', import.meta.url), 'utf8')) as
  Record<HookPlan['preset'], Preset>;
export const HOOK_CUE_PREFIX = 'hook-title-';
export const normalizeHook = (s: string) => s.toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replaceAll('đ', 'd').replace(/[^a-z\d]+/g, ' ').replace(/\b2\b/g, 'hai').trim();
const matches = (s: string, term: string) => (' ' + normalizeHook(s) + ' ').includes(' ' + normalizeHook(term) + ' ');
export const hookPlanHash = (plan: HookPlan) => createHash('sha256').update(JSON.stringify(plan)).digest('hex');
export const hookPreset = (plan: Pick<HookPlan, 'preset'>) => presets[plan.preset];

export function chooseHookCandidate(candidates: HookPlan['candidates']) {
  const score = (c: HookPlan['candidates'][number]) => c.scores.clarity * 2 + c.scores.curiosity +
    c.scores.science * 2 + c.scores.visual + c.scores.payoff * 2;
  return candidates.filter(({ scores }) => scores.science >= 4 && scores.payoff >= 4)
    .sort((a, b) => score(b) - score(a))[0];
}

export function createDraftHookPlan(topic: string, title = topic): HookPlan {
  const cut = topic.trim().replace(/[.!?]+$/u, '');
  const terms = cut.split(/\s+/);
  const divider = Math.max(1, Math.ceil(terms.length / 2));
  const rows = [terms.slice(0, divider).join(' '), terms.slice(divider).join(' ') || 'VÌ SAO?'];
  const make = (id: string, type: HookPlan['candidates'][number]['type'], displayLines: string[], clarity: number) =>
    ({ id, type, displayLines, scores: { clarity, curiosity: 3, science: 5, visual: 3, payoff: 4 } });
  const candidates = [
    make('question', 'direct-question', rows, 5),
    make('mystery', 'scientific-mystery', [rows[0], rows[1], 'ĐIỀU GÌ GIẢI THÍCH?'], 4),
    make('consequence', 'unexpected-consequence', [rows[0], rows[1], 'ĐIỀU GÌ THAY ĐỔI?'], 3),
  ];
  return HookPlanSchema.parse({
    schemaVersion: '1.0', state: 'draft', topic, centralQuestion: title, curiosityGap: title, spokenText: title,
    displayLines: rows, accentLine: 0, title, alternateTitles: [`${cut} | TomHưng`, `Giải mã ${cut}`],
    thumbnailHeadline: rows[0], subjectTerms: [rows[0]], heroObjectId: 'primary-body',
    visualTransformation: 'Reveal a verified subject at the opening.',
    textMotion: 'Brand-gold impact emphasis; fit within the vertical safe area.',
    cameraMovement: 'Reveal the subject with restrained parallax.',
    soundImpact: 'Original TomHưng signature, synchronized with the title impact.',
    transition: 'Cut on the subject into the explanation.', expectedPayoff: 'Verify the answer against the claim ledger.',
    payoffShotId: 's03_payoff', preset: 'scientific-mystery', candidates, selectedCandidateId: 'question',
  });
}

export function readHookPlan(projectDir: string): HookPlan | undefined {
  const file = path.join(projectDir, hookPlanFile);
  if (!fs.existsSync(file)) return undefined;
  return HookPlanSchema.parse(JSON.parse(fs.readFileSync(file, 'utf8')));
}

export function finishDraftHook(plan: HookPlan, brief: Brief): HookPlan {
  if (plan.state === 'authored') return plan;
  const opening = brief.shots[0];
  const beats = brief.motionTimeline?.visualExplanationPlan?.beats ?? [];
  const payoff = beats.find(({ shotId }) => shotId === brief.shots.at(-1)?.id);
  const hero = opening.motionScene?.objects.find((o) => o.isHero && o.kind !== 'tomhung-cosmic-v1');
  if (!payoff || !hero || !opening.dialogueText) return plan;
  const title = brief.title;
  const spoken = opening.dialogueText;
  const words = title.replace(/[.!?]+$/u, '').split(/\s+/);
  const common = words.flatMap((_, i) => [3, 2, 1].map((count) => words.slice(i, i + count).join(' ')))
    .filter((term) => term.length >= 3 && term.length <= 16 && matches(spoken, term))
    .sort((a, b) => b.length - a.length);
  const heroLabel = opening.cosmicScene?.bodies?.find(({ id }) => id === hero.id)?.label;
  const anchor = [heroLabel, ...plan.subjectTerms, ...common].find((term) => term && term.length <= 16 &&
    !/^(tai sao|vi sao|neu|dieu gi|xay ra|khi nao|the nao|chuyen gi|thi sao)( |$)/.test(normalizeHook(term)) &&
    matches(title, term) && matches(spoken, term));
  if (!anchor) return plan;
  const remaining = title.replace(new RegExp(anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu'), '')
    .replace(/\s+/g, ' ').trim();
  const remainderWords = remaining.split(' ');
  const middle = Math.ceil(remainderWords.length / 2);
  const displayLines = remaining.length > 24 && remainderWords.length > 1
    ? [remainderWords.slice(0, middle).join(' '), anchor, remainderWords.slice(middle).join(' ')]
    : [remaining || 'VÌ SAO?', anchor];
  const candidates = plan.candidates.map((candidate, index) => ({
    ...candidate,
    displayLines: index === 0 ? displayLines : [anchor, index === 1 ? 'VÌ SAO?' : 'ĐIỀU GÌ THAY ĐỔI?'],
  }));
  const selected = chooseHookCandidate(candidates)!;
  return { ...plan, state: 'authored', title, centralQuestion: title, curiosityGap: title, spokenText: spoken,
    displayLines: selected.displayLines, accentLine: 1, candidates, selectedCandidateId: selected.id,
    alternateTitles: [`Giải thích: ${title}`, `${title} | TomHưng`], thumbnailHeadline: anchor,
    heroObjectId: hero.id, subjectTerms: [anchor], expectedPayoff: payoff.expectedViewerTakeaway,
    payoffShotId: payoff.shotId, payoffClaimId: brief.shots.at(-1)?.cosmicScene?.claimIds?.[0] };
}

export function hookCues(plan: HookPlan): KineticTextCue[] {
  const preset = hookPreset(plan);
  return plan.displayLines.map((text, index) => KineticTextCueSchema.parse({
    id: HOOK_CUE_PREFIX + index, text: text.toLocaleUpperCase('vi').normalize('NFC'),
    role: 'title', layer: 'title', hierarchyLevel: 1, space: 'screen', x: 510,
    y: plan.displayLines.length === 3 ? [264, 395, 492][index] : [280, 422][index],
    align: 'middle', fontSize: index === plan.accentLine ? (text.length >= 14 ? 100 : 114) : 60,
    color: index === plan.accentLine ? '#FFD42A' : '#FFF6E8',
    startFrame: index === 0 ? 0 : index === plan.accentLine ? preset.impactFrame : preset.impactFrame + 5,
    endFrame: plan.endFrame, animation: index === plan.accentLine ? preset.type : 'masked-rise',
    layoutPreset: 'hero-question', exitAnimation: 'fade-out',
  }));
}

function cameraForHook(preset: Preset): CameraKeyframe[] {
  const points = {
    punch: [[0, 540, 960, .96], [.04, 540, 960, 1.02], [1, 563, 938, 1.08]],
    'dolly-out': [[0, 545, 963, 1.035], [.04, 540, 960, .99], [1, 515, 938, .94]],
    reveal: [[0, 548, 960, 1.02], [.06, 540, 960, .99], [1, 570, 986, .95]],
    parallax: [[0, 548, 957, 1], [.045, 540, 960, 1.02], [1, 525, 1000, 1.025]],
  }[preset.camera];
  return points.map(([progress, x, y, zoom], index) => CameraKeyframeSchema.parse({
    frame: [0, preset.impactFrame + 2, 135][index], progress, x, y, zoom, rotationDeg: 0, easing: 'smoothstep',
  }));
}

export function applyHookPlan(brief: Brief, plan: HookPlan): Brief {
  if (plan.state !== 'authored') return brief;
  const result = structuredClone(brief);
  const opening = result.shots[0];
  if (!opening?.motionScene) throw new Error('Hook Plan requires a visual opening scene.');
  const scene = opening.motionScene;
  const preset = hookPreset(plan);
  const remainingCues = scene.textCues.filter((c) => !c.id.startsWith(HOOK_CUE_PREFIX));
  scene.textCues = [...hookCues(plan), ...remainingCues];
  scene.cameraTrack = cameraForHook(preset);
  delete scene.cameraDirector;
  result.title = plan.title;
  opening.audioCues = {
    ...opening.audioCues,
    cinematicSfx: [
      ...(opening.audioCues?.cinematicSfx ?? []).filter(({ id, frame }) => !id.startsWith('tomhung-hook-') && frame > 24),
      { id: preset.sound, frame: preset.impactFrame, volume: .26 },
    ],
  };
  return BriefSchema.parse(result);
}

export function prepareProjectHook(projectDir: string): HookPlan | undefined {
  const plan = readHookPlan(projectDir);
  if (!plan) return undefined;
  const briefPath = path.join(projectDir, 'brief.json');
  const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(briefPath, 'utf8')));
  const finalized = finishDraftHook(plan, brief);
  if (finalized.state !== 'authored') return finalized;
  const next = applyHookPlan(brief, finalized);
  if (JSON.stringify(next) !== JSON.stringify(brief)) writeFileAtomic(briefPath, JSON.stringify(next, null, 2) + '\n');
  if (finalized !== plan) writeFileAtomic(path.join(projectDir, hookPlanFile), JSON.stringify(finalized, null, 2) + '\n');
  return finalized;
}

export function evaluateHookPlan(input: {
  plan: HookPlan; brief: Brief; timeline?: CompiledTimeline;
  payoffClaimIds?: string[]; renderedIssues?: string[];
}) {
  const { plan, brief, timeline } = input;
  const issues: { code: string; detail: string }[] = [];
  const check = (valid: unknown, code: string, detail: string) => { if (!valid) issues.push({ code, detail }); };
  const first = brief.shots[0];
  const scene = first?.motionScene;
  const actualCues = scene?.textCues.filter(({ id }) => id.startsWith(HOOK_CUE_PREFIX)) ?? [];
  const preset = hookPreset(plan);
  const selected = chooseHookCandidate(plan.candidates);
  check(plan.state === 'authored' && selected?.id === plan.selectedCandidateId &&
    JSON.stringify(selected?.displayLines) === JSON.stringify(plan.displayLines),
    'HOOK_UNREVIEWED_PLAN', 'Select the strongest credible candidate and materialize its text.');
  check(plan.subjectTerms.every((term) => [plan.title, brief.title, plan.centralQuestion, plan.curiosityGap, plan.spokenText,
    first?.dialogueText ?? '', plan.displayLines.join(' '), ...plan.alternateTitles].every((text) => matches(text, term))),
    'HOOK_TOPIC_MISMATCH', 'Subject anchors must appear in the voice line, title variants and visible copy.');
  check(first?.dialogueText === plan.spokenText && first?.voiceId === 'voice-tomhung',
    'HOOK_VOICE_MISMATCH', 'Keep voice-tomhung and record the exact spoken line.');
  const hero = scene?.objects.find(({ id }) => id === plan.heroObjectId);
  check(hero && (hero.tracks?.opacity?.[0]?.value ?? hero.opacity ?? 1) >= .15,
    'HOOK_HERO_MISSING', 'Show the focal object on frame zero.');
  check(actualCues.length === plan.displayLines.length && actualCues.every((c) => c.fontSize >= 56) &&
    (actualCues[plan.accentLine]?.fontSize ?? 0) >= 96, 'HOOK_TEXT_TOO_SMALL', 'Emphasis needs at least 48 pixels at 540×960.');
  check(actualCues[0]?.startFrame === 0 && (actualCues[plan.accentLine]?.startFrame ?? 99) <= 12 &&
    actualCues.every((c) => c.endFrame - c.startFrame >= 42), 'HOOK_TEXT_TOO_LATE', 'Keep the first line visible and the key line readable.');
  check(actualCues.every((cue, index) => normalizeHook(cue.text) === normalizeHook(plan.displayLines[index] ?? '')),
    'HOOK_TEXT_MISMATCH', 'Displayed lines must match the selected copy.');
  check(actualCues[plan.accentLine]?.startFrame === preset.impactFrame &&
    first?.audioCues?.cinematicSfx?.some((s) => s.id === preset.sound && s.frame === preset.impactFrame),
    'HOOK_SOUND_MISSING', 'Place the signature impact at the keyword reveal.');
  check(scene?.cameraTrack?.length && scene.cameraTrack.at(-1)?.progress === 1 &&
    scene.cameraTrack.some(({ zoom }, i, keys) => i && Math.abs(zoom - keys[0].zoom) >= .02),
    'HOOK_CAMERA_UNDIRECTED', 'Use a restrained camera move through the whole beat.');
  const takeaway = brief.motionTimeline?.visualExplanationPlan?.beats.find(({ shotId }) => shotId === plan.payoffShotId);
  check(brief.shots.slice(1).some(({ id }) => id === plan.payoffShotId) && takeaway &&
    normalizeHook(takeaway.expectedViewerTakeaway) === normalizeHook(plan.expectedPayoff) &&
    (!input.payoffClaimIds || Boolean(plan.payoffClaimId && input.payoffClaimIds.includes(plan.payoffClaimId))),
    'HOOK_PAYOFF_MISSING', 'Bind the promised answer to a later shot and a sourced claim.');
  if (timeline) {
    const vo = timeline.shots[0]?.captions[0];
    check(vo && vo.startMs <= 550, 'HOOK_DEAD_AIR', 'The aligned voice must start in the first 550 ms.');
    check(timeline.sfxCues.some((s) => s.shotId === first.id && s.sfxAssetId === preset.sound &&
      Math.abs(s.localFrame - preset.impactFrame) <= 1), 'HOOK_SOUND_DESYNC', 'Verify the signature in the mixed timeline.');
  }
  for (const issue of input.renderedIssues ?? []) issues.push({ code: 'HOOK_RENDERED_VISUAL', detail: issue });
  return { status: issues.length ? 'FAIL' as const : 'PASS' as const, hookPlanSha256: hookPlanHash(plan), issues,
    humanReview: 'HUMAN_REVIEW_PENDING' as const, retentionMeasurement: 'NOT_RUN' as const };
}
