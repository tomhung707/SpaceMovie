import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { HookPlanSchema, chooseHookCandidate, evaluateHookPlan, hookPlanFile, prepareProjectHook, type HookPlan } from '../../src/production/hook-director.ts';
import { compileAndMixProject, preflightProject, stageEpisodePublicDir } from '../../src/production/pipeline.ts';
import { runLevel3MotionTrajectoryQa } from '../../src/qa/advanced-qa.ts';

const root = process.cwd();
const output = path.join(root, 'out', 'phase13c');
const baselineRoot = path.join(root, 'out', 'tomhung-final-batch-review-2026-12-11');
const cases = [
  {
    id: 'cosmic-dieu-gi-xay-ra-neu-trai-dat-co-hai-mat-t', label: 'Hai Mặt Trăng', asset: '01-hai-mat-trang-preview.mp4',
    subject: 'hai mặt trăng', hero: 'earth', preset: 'planet-reveal', type: 'what-if',
    locked: ['NẾU TRÁI ĐẤT CÓ', '2 MẶT TRĂNG', 'THÌ SAO?'],
    other: [['HAI MẶT TRĂNG', 'BIỂN ĐỔI NHỊP?'], ['MỘT BẦU TRỜI', 'HAI MẶT TRĂNG', 'BIỂN SẼ RA SAO?']],
    titles: ['Nếu Trái Đất có hai Mặt Trăng thì sao?', 'Hai Mặt Trăng sẽ làm thủy triều thay đổi ra sao?', 'Nếu bầu trời có hai Mặt Trăng, biển đổi nhịp thế nào?'],
    hook: 'Vệ tinh thứ hai hiện dần bên ngoài địa cầu; nhịp triều mới nối sang phần giải thích.',
    placement: { 'earth': [550, 1030, 304], 'moon-a': [322, 710, 104], 'moon-b': [748, 676, 67], 'tomhung-host': [219, 1055, 101] },
  },
  {
    id: 'cosmic-dieu-gi-xay-ra-neu-sao-moc-bien-mat', label: 'Sao Mộc', asset: '02-sao-moc-preview.mp4',
    subject: 'sao mộc', hero: 'jupiter', preset: 'sudden-vanish', type: 'unexpected-consequence',
    locked: ['CHUYỆN GÌ NẾU', 'SAO MỘC', 'BIẾN MẤT?'],
    other: [['SAO MỘC BIẾN MẤT', 'TRÁI ĐẤT CÒN QUỸ ĐẠO?'], ['THIẾU SAO MỘC', 'ĐIỀU GÌ ĐỔI TRƯỚC?']],
    titles: ['Điều gì xảy ra nếu Sao Mộc biến mất?', 'Trái Đất sẽ ra sao nếu Sao Mộc biến mất?', 'Sao Mộc biến mất sẽ làm hệ Mặt Trời thay đổi thế nào?'],
    hook: 'Nhận diện Sao Mộc qua vân và đốm đỏ; hình hành tinh biến mất, để Trái Đất còn trong khung.',
    placement: { 'jupiter-orbit': [546, 866, 315], 'jupiter': [560, 890, 278], 'red-spot': [653, 965, 59],
      'sun': [200, 705, 58], 'earth': [783, 1165, 88], 'tomhung-host': [221, 1124, 105] },
  },
  {
    id: 'cosmic-tai-sao-thoi-gian-troi-cham-khi-den-gan', label: 'Hố đen', asset: '03-ho-den-preview.mp4',
    subject: 'hố đen', hero: 'black-hole', preset: 'time-distortion', type: 'scientific-mystery',
    locked: ['VÌ SAO GẦN', 'HỐ ĐEN', 'THỜI GIAN CHẬM?'],
    other: [['HAI ĐỒNG HỒ', 'CẠNH HỐ ĐEN', 'VÌ SAO KHÁC NHỊP?'], ['GẦN HỐ ĐEN', 'NHỊP ĐỒNG HỒ ĐỔI?']],
    titles: ['Tại sao thời gian trôi chậm khi đến gần hố đen?', 'Vì sao đồng hồ gần hố đen chạy khác đồng hồ ở xa?', 'Gần hố đen, thời gian thay đổi thế nào khi so với ở xa?'],
    hook: 'Vành sáng bẻ cong bao quanh hố đen, hai đồng hồ gần và xa bắt đầu tách nhịp.',
    placement: { 'black-hole': [543, 930, 225], 'near-clock': [309, 1175, 105],
      'far-clock': [770, 1175, 105], 'tomhung-host': [533, 1370, 92] },
  },
] as const;
const read = <T = any>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const write = (file: string, value: unknown) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');

function prepare() {
  for (const entry of cases) {
    const dir = path.join(root, 'projects', entry.id);
    const archive = path.join(output, 'baseline', entry.id);
    fs.mkdirSync(archive, { recursive: true });
    for (const name of ['brief.json', 'timeline.json', 'vo.manifest.json', 'production-state.json', 'script.md']) {
      if (!fs.existsSync(path.join(archive, name))) fs.copyFileSync(path.join(dir, name), path.join(archive, name));
    }
    const original = BriefSchema.parse(read(path.join(archive, 'brief.json')));
    const brief = structuredClone(original);
    const first = brief.shots[0];
    const last = brief.shots.at(-1)!;
    const payoff = brief.motionTimeline!.visualExplanationPlan!.beats.find(({ shotId }) => shotId === last.id)!;
    const candidates: HookPlan['candidates'] = [entry.locked, ...entry.other].map((displayLines, i) => ({
      id: ['featured', 'contrast', 'question'][i], type: i === 0 ? entry.type : i === 1 ? 'visual-contradiction' : 'direct-question',
      displayLines: [...displayLines], scores: { clarity: i === 0 ? 5 : 4, curiosity: i < 2 ? 5 : 4,
        science: 5, visual: i === 0 ? 5 : 4, payoff: i === 0 ? 5 : 4 },
    }));
    const selection = chooseHookCandidate(candidates)!;
    const plan = HookPlanSchema.parse({
      schemaVersion: '1.0', state: 'authored', topic: original.title, centralQuestion: entry.titles[0],
      curiosityGap: entry.titles[1], spokenText: first.dialogueText, displayLines: selection.displayLines, accentLine: 1,
      title: entry.titles[0], alternateTitles: entry.titles.slice(1), thumbnailHeadline: entry.locked[1],
      subjectTerms: [entry.subject], heroObjectId: entry.hero, visualTransformation: entry.hook,
      textMotion: 'Thấy dòng dẫn ngay, nhấn dòng vàng và mở dòng hỏi.',
      cameraMovement: 'Sử dụng chuyển động của preset có điểm đến trong cùng khung.',
      soundImpact: 'Signature Sound chạm lúc từ khóa xuất hiện.',
      transition: 'Cut vào cảnh giải thích hiện hành sau khi câu dẫn kết thúc.',
      expectedPayoff: payoff.expectedViewerTakeaway, payoffShotId: last.id,
      payoffClaimId: last.cosmicScene?.claimIds?.[0], preset: entry.preset,
      candidates, selectedCandidateId: selection.id,
    });
    const scene = first.motionScene!;
    for (const object of scene.objects) {
      const placement = entry.placement[object.id as keyof typeof entry.placement] as [number, number, number] | undefined;
      if (placement) {
        object.position = { x: placement[0], y: placement[1] };
        object.baseRadius = placement[2];
      }
      if (object.id === 'moon-b') object.tracks!.opacity = [{ frame: 0, value: .4, easing: 'linear' },
        { frame: 4, value: .4, easing: 'linear' }, { frame: 19, value: 1, easing: 'smoothstep' }];
      if (entry.preset === 'sudden-vanish' && ['jupiter', 'red-spot', 'jupiter-orbit'].includes(object.id)) {
        object.tracks!.opacity = [{ frame: 0, value: object.id === 'jupiter-orbit' ? .59 : .96, easing: 'linear' },
          { frame: 26, value: object.id === 'jupiter-orbit' ? .59 : .96, easing: 'linear' },
          { frame: 62, value: .02, easing: 'smoothstep' }];
      }
    }
    if (entry.preset === 'planet-reveal') scene.textCues = scene.textCues.filter(({ id }) => id !== 'tide-hook');
    if (entry.preset === 'time-distortion') {
      for (const cue of scene.textCues) {
        cue.x = cue.id === 'near-label' ? 309 : 770;
        cue.y = 1310;
      }
    }
    write(path.join(dir, 'brief.json'), brief);
    write(path.join(dir, hookPlanFile), plan);
    prepareProjectHook(dir);
    const result = preflightProject({ projectDir: dir });
    assert.ok(result.ok, result.errors.join('\n'));
  }
}

function canary(id: string) {
  const entry = cases.find((item) => item.id === id);
  assert.ok(entry, 'Use one of the three approved baseline IDs.');
  const dir = path.join(root, 'projects', id);
  const compiled = compileAndMixProject({ projectDir: dir });
  const plan = prepareProjectHook(dir)!;
  const brief = BriefSchema.parse(read(path.join(dir, 'brief.json')));
  const baseline = read(path.join(output, 'baseline', id, 'timeline.json'));
  const timeline = read(path.join(dir, 'timeline.json'));
  assert.deepEqual(timeline.shots.slice(1), baseline.shots.slice(1), 'Body shots changed');
  assert.deepEqual(timeline.voSpans, baseline.voSpans, 'Voice spans changed');
  const trajectory = runLevel3MotionTrajectoryQa({ timeline, requireActiveCamera: true });
  const openingProblems = trajectory.issues.filter(({ shotId }) => shotId === timeline.shots[0].id);
  assert.equal(openingProblems.length, 0, JSON.stringify(openingProblems.slice(0, 5)));
  const project = path.join(output, 'canary', id);
  fs.mkdirSync(project, { recursive: true });
  const clipFrames = 135;
  const mini = { ...timeline, totalFrames: clipFrames,
    shots: timeline.shots.filter(({ globalStartFrame }: { globalStartFrame: number }) => globalStartFrame < clipFrames) };
  const miniPath = path.join(project, 'hook-timeline.json');
  write(miniPath, mini);
  const chromeQa = path.join(project, 'chrome-hook-qa.json');
  const at = performance.now();
  execFileSync(process.execPath, ['scripts/qa/run-advanced-visual-qa.mjs', miniPath, chromeQa,
    '--step-frames=1', '--no-fail-exit'], { stdio: 'inherit' });
  const chrome = read(chromeQa);
  const hookQa = evaluateHookPlan({ plan, brief, timeline,
    renderedIssues: ['preview540', 'preview720'].flatMap((vp) => chrome.viewports[vp].hookEvidence?.issues ?? ['Missing hook evidence']),
  });
  write(path.join(project, 'hook-qa-report.json'), { ...hookQa, wholeVisualStatus: chrome.status });
  assert.equal(chrome.status, 'PASS', JSON.stringify({ errors: chrome.errorCodes, evidence: chrome.viewports.preview540 }));
  assert.equal(hookQa.status, 'PASS', JSON.stringify(hookQa.issues.slice(0, 5)));
  const props = path.join(compiled.outDir, 'render-props.json');
  const publicDir = stageEpisodePublicDir(root, id, compiled.outDir);
  const renderAt = performance.now();
  execFileSync(process.execPath, ['scripts/production/render-compact-log.mjs', path.join(project, 'render.log'),
    'node_modules/@remotion/cli/remotion-cli.js', 'render', 'src/index.ts', 'Demo', path.join(project, 'hook-b.mp4'),
    '--props', props, '--public-dir', publicDir, '--scale=0.5', '--concurrency=4', '--frames=0-134',
    '--browser-executable', 'C:/Program Files/Google/Chrome/Application/chrome.exe'], { stdio: 'inherit' });
  execFileSync('ffmpeg.exe', ['-v', 'error', '-nostdin', '-y', '-i', path.join(baselineRoot, entry.asset),
    '-t', '4.5', '-map', '0:v', '-map', '0:a', '-c:v', 'libx264', '-c:a', 'aac',
    path.join(project, 'hook-a.mp4')]);
  write(path.join(project, 'metrics.json'), {
    id, frames: clipFrames, renderMs: Math.round(performance.now() - renderAt),
    browserAndRenderMs: Math.round(performance.now() - at), compileMs: compiled.compileTimeMs,
    mixMs: compiled.mixWallMs, reusedSourceAudio: true, unchangedBodyShots: timeline.shots.length - 1,
    planHash: hookQa.hookPlanSha256,
    readableFrame540: chrome.viewports.preview540.hookEvidence.firstFullTitleFrame,
    readableFrame720: chrome.viewports.preview720.hookEvidence.firstFullTitleFrame,
  });
}

if (process.argv[2] === 'prepare') prepare();
else if (process.argv[2] === 'canary') canary(process.argv[3]);
else throw new Error('Usage: node scripts/qa/phase13c-hook-canary.ts prepare | canary <project-id>');
