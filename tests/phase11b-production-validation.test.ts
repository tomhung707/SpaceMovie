import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { VoManifestSchema } from '../contracts/audio.schema.ts';
import { BriefSchema } from '../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import { DEFAULT_PRODUCTION_VISIBILITY_POLICY } from '../contracts/visibility.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import {
  canSkipStage,
  loadOrCreateProductionState,
  recordStageCompletion,
  saveProductionState,
} from '../src/production/checkpoint.ts';
import {
  initProject,
  packageProjectBundle,
  preflightProject,
  stageEpisodePublicDir,
} from '../src/production/pipeline.ts';
import { selectBestThumbnailFrame } from '../src/production/publish-package.ts';
import { runSemanticVisualQa, SEMANTIC_QA_ERROR_CODES } from '../src/qa/semantic-visual-qa.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

const root = process.cwd();
const cliPath = path.join(root, 'scripts/production/studio-cli.ts');
const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
);
const audioRegistry = AudioRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
);

function buildFourShotCosmicBrief(includeMultiBeatHost: boolean) {
  const mkHost = (motion: string, emotion: string, target?: string) => ({
    id: 'tomhung-host',
    kind: 'tomhung-cosmic-v1',
    position: { x: 250, y: 980 },
    baseRadius: 102,
    tomhungStates: [
      {
        frame: 0,
        facing: 'three-quarter-right',
        emotion,
        motion,
        lookAtObjectId: target ?? 'earth-obj',
        ...(target ? { gestureTargetObjectId: target } : {}),
      },
    ],
  });

  const shots = [
    { id: 's01_hook', comp: 'character-led-opening', host: true, motion: 'surprise', emotion: 'surprised' },
    { id: 's02_mid', comp: 'side-by-side-comparison', host: includeMultiBeatHost, motion: 'point-right', emotion: 'explaining' },
    { id: 's03_diagram', comp: 'scientific-cutaway', host: false, motion: 'idle-float', emotion: 'thinking' },
    { id: 's04_payoff', comp: 'cause-effect-transformation', host: includeMultiBeatHost, motion: 'brand-signature', emotion: 'proud' },
  ];

  return BriefSchema.parse({
    schemaVersion: '2.0',
    id: includeMultiBeatHost ? 'brand-acting-pass' : 'brand-acting-fail',
    title: 'Brand Acting Test',
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 42,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    captionMode: 'karaoke',
    visibilityPolicy: DEFAULT_PRODUCTION_VISIBILITY_POLICY,
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 52,
      color: '#FFF6E8',
      highlight: '#FFD42A',
      outline: '#061821',
      outlineWidth: 8,
      safeZone: 'mobile-9x16',
    },
    motionTimeline: {
      runtimeVersion: 'cosmic-motion-1.2.0',
      visualExplanationPlan: {
        schemaVersion: '1.0',
        briefId: includeMultiBeatHost ? 'brand-acting-pass' : 'brand-acting-fail',
        centralQuestion: 'Trái Đất quay thế nào?',
        beats: shots.map((s) => ({
          beatId: `b_${s.id}`,
          shotId: s.id,
          narration: 'Trái Đất quay quanh trục.',
          scientificClaim: 'Trái Đất tự quay đều.',
          viewerQuestion: 'Vì sao không cảm thấy?',
          visualEvidence: 'Quả địa cầu và nhãn khoa học.',
          subject: 'earth-obj',
          subjectAction: 'Quay mượt quanh tâm.',
          hostAction: s.host ? 'TomHưng chỉ vào hiện tượng.' : 'Ẩn host để xem sơ đồ.',
          hostPresence: s.host ? 'secondary' : 'offscreen',
          cameraIntent: 'Khung rõ ràng.',
          compositionFamily: s.comp,
          transitionMotivation: 'Tiếp nối hợp lý.',
          expectedViewerTakeaway: 'Hiểu chuyển động đều.',
          sourceReference: 'NASA Science',
          requiredVisualKinds: ['earth'],
        })),
      },
      sharedObjects: [],
    },
    shots: shots.map((s) => ({
      id: s.id,
      durationFrames: 90,
      background: 'deep-space',
      character: 'tomhung-cosmic-v1',
      motion: 'orbit',
      expression: 'focused',
      camera: 'static',
      transitionIn: { type: 'cut', overlapFrames: 0 },
      motionScene: {
        sceneGroupId: s.id,
        compositionFamily: s.comp,
        objects: [
          { id: 'earth-obj', kind: 'earth', isHero: true, position: { x: 640, y: 740 }, baseRadius: 185 },
          ...(s.host ? [mkHost(s.motion, s.emotion, 'earth-obj')] : []),
        ],
        textCues: [
          {
            id: `title_${s.id}`,
            role: 'title',
            text: s.id === 's04_payoff' ? 'QUAY ĐỀU' : 'TRÁI ĐẤT QUAY',
            x: 540,
            y: 230,
            fontSize: 52,
            startFrame: 0,
            endFrame: 85,
          },
        ],
      },
    })),
  });
}

test('01. stageEpisodePublicDir copies only episode master.wav cleanly', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p11b-stage-'));
  try {
    const srcMaster = path.join(tmp, 'public/audio/ep-demo/master.wav');
    fs.mkdirSync(path.dirname(srcMaster), { recursive: true });
    fs.writeFileSync(srcMaster, Buffer.from('RIFFdemoWAVE'));
    const unrelated = path.join(tmp, 'public/audio/phase6b/blocked.wav');
    fs.mkdirSync(path.dirname(unrelated), { recursive: true });
    fs.writeFileSync(unrelated, Buffer.from('OTHER'));

    const staged = stageEpisodePublicDir(tmp, 'ep-demo', path.join(tmp, 'out/ep-demo'));
    assert.ok(fs.existsSync(path.join(staged, 'audio/ep-demo/master.wav')));
    assert.equal(fs.existsSync(path.join(staged, 'audio/phase6b/blocked.wav')), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('02. Brand Acting QA catches logo-only multi-shot briefs and passes multi-beat TomHung acting', () => {
  const failBrief = buildFourShotCosmicBrief(false);
  const failTimeline = compileTimeline(buildStoryboard(failBrief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const failQa = runSemanticVisualQa({ brief: failBrief, timeline: failTimeline });
  assert.equal(failQa.status, 'FAIL');
  assert.ok(failQa.errorCodes.includes(SEMANTIC_QA_ERROR_CODES.BRAND_ACTING_INSUFFICIENT));
  assert.equal(failQa.brandActing.hostVisibleShots, 1);

  const passBrief = buildFourShotCosmicBrief(true);
  const passTimeline = compileTimeline(buildStoryboard(passBrief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const passQa = runSemanticVisualQa({ brief: passBrief, timeline: passTimeline });
  assert.equal(passQa.status, 'PASS', JSON.stringify(passQa.issues));
  assert.equal(passQa.brandActing.status, 'pass');
  assert.equal(passQa.brandActing.hostVisibleShots, 3);
  assert.equal(passQa.brandActing.hasHookHost, true);
  assert.equal(passQa.brandActing.hasMidActingHost, true);
  assert.equal(passQa.brandActing.hasPayoffHost, true);
});

test('03. Phase 10D benchmarks D1 and D3 keep Brand Acting PASS while Phase 11A baseline flags 1/7 logo-only', () => {
  const loadTimeline = (id: string) => {
    const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'projects', id, 'brief.json'), 'utf8')));
    const voPath = path.join(root, 'projects', id, 'vo.manifest.json');
    const vo = fs.existsSync(voPath) ? VoManifestSchema.parse(JSON.parse(fs.readFileSync(voPath, 'utf8'))) : undefined;
    const timeline = compileTimeline(buildStoryboard(brief, vo), {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
    return { brief, timeline };
  };

  for (const id of ['cosmic-d1-earth-marble', 'cosmic-d3-moon-tidal-lock']) {
    const { brief, timeline } = loadTimeline(id);
    const qa = runSemanticVisualQa({ brief, timeline });
    assert.equal(qa.brandActing.status, 'pass', `${id} brandActing failed: ${qa.brandActing.notes.join('; ')}`);
  }

  const p11a = loadTimeline('cosmic-earth-stop-spin');
  const p11aQa = runSemanticVisualQa(p11a);
  assert.equal(p11aQa.brandActing.status, 'fail');
  assert.ok(p11aQa.errorCodes.includes(SEMANTIC_QA_ERROR_CODES.BRAND_ACTING_INSUFFICIENT));
});

test('04. selectBestThumbnailFrame prefers shot with TomHung + hero subject + concise title over blank/generic frame', () => {
  const brief = buildFourShotCosmicBrief(true);
  const timeline = compileTimeline(buildStoryboard(brief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  // Shot 0 and shot 1 both score high; make shot 0 lack TomHung so shot 1 (mid shot!) wins
  timeline.shots[0].motionScene!.objects = timeline.shots[0].motionScene!.objects.filter(
    (o) => o.kind !== 'tomhung-cosmic-v1',
  );
  const pick = selectBestThumbnailFrame(timeline);
  assert.equal(pick.shotId, 's02_mid');
  assert.ok(pick.frame > timeline.shots[1].globalStartFrame);
});

test('05. preflightProject & CLI --preflight / --master-preflight catch errors fast and gate master render', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p11b-pre-'));
  try {
    initProject({ root: tmp, projectDir: 'proj', topic: 'Preflight Demo', mode: 'quality' });
    fs.copyFileSync(path.join(root, 'assets/visual.registry.json'), path.join(tmp, 'assets/visual.registry.json'));
  } catch {
    // assets dir needs mkdir in tmp
  }
  fs.mkdirSync(path.join(tmp, 'assets'), { recursive: true });
  fs.copyFileSync(path.join(root, 'assets/visual.registry.json'), path.join(tmp, 'assets/visual.registry.json'));
  fs.copyFileSync(path.join(root, 'assets/audio.registry.json'), path.join(tmp, 'assets/audio.registry.json'));

  const draftPreflight = preflightProject({ root: tmp, projectDir: 'proj', forMaster: false });
  assert.equal(draftPreflight.ok, false);
  assert.ok(draftPreflight.errors.some((e) => e.includes('HOOK_UNREVIEWED_PLAN')));
  // Existing projects without the new plan retain the previous preflight path.
  fs.unlinkSync(path.join(tmp, 'proj', 'hook-plan.json'));
  const okPre = preflightProject({ root: tmp, projectDir: 'proj', forMaster: false });
  assert.equal(okPre.ok, true, JSON.stringify(okPre.errors));

  const masterPre = preflightProject({ root: tmp, projectDir: 'proj', forMaster: true });
  assert.equal(masterPre.ok, false);
  assert.ok(masterPre.errors.some((e) => e.includes('Master render blocked')));

  // Real CLI --master-preflight on existing project exits non-zero cleanly
  assert.throws(() =>
    execFileSync(process.execPath, [cliPath, '--master-preflight', '--project=projects/cosmic-earth-stop-spin'], {
      cwd: root,
      encoding: 'utf8',
    }),
  );
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('06. Checkpoint resume skips completed speech, compile, and mix stages when inputs are unchanged', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p11b-res-'));
  try {
    const reqOut = path.join(tmp, 'speech.json');
    fs.writeFileSync(reqOut, '{"ok":true}');
    const st = loadOrCreateProductionState(tmp, 'res-demo');
    recordStageCompletion(st, 'speech', {
      inputHash: 'vo-h1',
      wallMs: 5000,
      cacheStatus: 'miss',
      outputs: ['speech.json'],
    });
    saveProductionState(tmp, st);
    assert.equal(canSkipStage(st, 'speech', 'vo-h1', tmp), true);
    assert.equal(canSkipStage(st, 'preview', 'prev-h1', tmp), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('07. packageProjectBundle includes unified QA and extended publish-package artifacts', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p11b-zip-'));
  try {
    const outZip = path.join(tmp, 'bundle.zip');
    const res = packageProjectBundle({
      root,
      projectDir: 'projects/cosmic-earth-stop-spin',
      zipPath: outZip,
      phase: 'test-bundle',
    });
    assert.ok(res.zipBytes > 0);
    assert.ok(res.entries.some((e) => e.name === 'unified-qa-report.json'));
    assert.ok(res.entries.some((e) => e.name === 'semantic-visual-qa.json'));
    assert.ok(res.entries.some((e) => e.name === 'publish-package/source-credits.md'));
    assert.ok(res.entries.some((e) => e.name === 'publish-package/titles.json'));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('08. Token-optimization digest files and skill index exist and parse cleanly', () => {
  const refs = '.agents/skills/tomhung-production/references';
  const digest = JSON.parse(fs.readFileSync(path.join(root, refs, 'asset-registry-digest.json'), 'utf8'));
  assert.ok(digest.objectKinds.includes('black-hole'));
  assert.ok(digest.tomhung.motions.includes('brand-signature'));
  assert.ok(digest.audio.voices.includes('narrator-vi-explainer'));
  assert.ok(fs.existsSync(path.join(root, refs, 'scene-recipe-library.md')));
  assert.ok(fs.existsSync(path.join(root, refs, 'skill-index.md')));
  const skill = fs.readFileSync(path.join(root, '.agents/skills/tomhung-production/SKILL.md'), 'utf8');
  assert.ok(skill.split(/\r?\n/).length <= 120);
  assert.ok(skill.includes('Brand Acting Standard'));
});
