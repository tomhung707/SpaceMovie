import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { BriefSchema } from '../contracts/brief.schema.ts';
import { CompiledTimelineSchema } from '../contracts/timeline.schema.ts';
import { loadStudioMemory } from '../src/memory/studio-memory.ts';
import { processBatchQueue, enqueueProject } from '../src/production/batch-queue.ts';
import { compileAndMixProject, initProject } from '../src/production/pipeline.ts';
import { auditTimelineMotionQuality, runRenderedMotionQa } from '../src/qa/rendered-motion-qa.ts';

const root = process.cwd();

test('01. Production Lock, brand voice, SKILL.md and Quick Start use v1.1', () => {
  const memory = loadStudioMemory(root);
  assert.equal(memory.brand.hostCharacter.id, 'tomhung-cosmic-v1');
  assert.equal(memory.brand.hostCharacter.status, 'candidate');
  assert.equal(memory.brand.voiceLock.narratorVoiceId, 'voice-tomhung');
  assert.equal(memory.brand.voiceLock.hostVoiceId, 'voice-tomhung');
  assert.equal(memory.brand.voiceLock.status, 'locked');

  const rawDefaults = JSON.parse(fs.readFileSync(path.join(root, 'memory/production-defaults.json'), 'utf8'));
  assert.equal(rawDefaults.productionLockTag, 'tomhung-production-v1.1');
  assert.equal(rawDefaults.releaseLock.defaultBgmAssetId, 'tomhung-nebula-reverie');
  assert.equal(rawDefaults.narratorVoiceId, 'voice-tomhung');
  assert.equal(rawDefaults.hostVoiceId, 'voice-tomhung');
  assert.equal(rawDefaults.voicePresetLocked, 'Xuân Vĩnh');
  assert.equal(rawDefaults.audioMixPresetDefault, 'cinematic-balanced');
  assert.equal(rawDefaults.audioPresetLockStatus, 'locked');
  assert.equal(rawDefaults.autoSoundDirectionDefault, true);
  assert.equal(rawDefaults.audioQaV2Default, true);
  assert.equal(rawDefaults.autoPublishDefaultAllowed, false);
  assert.equal(rawDefaults.masterRenderRequiresApproval, true);
  assert.deepEqual(rawDefaults.audioMixPresetsAllowed, ['cinematic-balanced', 'cinematic-energetic', 'original-soft']);

  assert.ok(memory.preferences.productionLessons.some((l) => l.id === 'L39'));
  assert.ok(memory.preferences.productionLessons.some((l) => l.id === 'L40'));

  const skill = fs.readFileSync(path.join(root, '.agents/skills/tomhung-production/SKILL.md'), 'utf8');
  assert.ok(skill.split(/\r?\n/).length <= 120, 'SKILL.md must stay <= 120 lines');
  assert.ok(skill.includes('Brand Acting Standard'));
  assert.ok(skill.includes('voice-tomhung'));
  assert.ok(skill.includes('cinematic-balanced'));
  assert.ok(skill.includes('cinematic-energetic'));
  assert.ok(skill.includes('original-soft'));
  assert.ok(skill.includes('AUDIO_QA_INCOMPLETE'));
  assert.ok(skill.includes('tomhung-production-v1.1'));

  const quickStart = fs.readFileSync(path.join(root, 'docs/TOMHUNG_QUICK_START.md'), 'utf8');
  assert.ok(quickStart.includes('Xuân Vĩnh'));
  assert.ok(quickStart.includes('cinematic-balanced'));
  assert.ok(quickStart.includes('AUDIO_QA_INCOMPLETE'));
  assert.ok(quickStart.includes('queue resume'));
  assert.ok(quickStart.includes('tomhung-production-v1.1'));
});

test('02. initProject applies locked voice-tomhung and cinematic-balanced default with Energetic/Soft overrides', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p13b-init-lock-'));
  try {
    initProject({
      root: tmp,
      projectDir: 'projects/cosmic-default-check',
      topic: 'Tại sao bầu trời ban đêm lại tối?',
    });
    const defBrief = BriefSchema.parse(
      JSON.parse(fs.readFileSync(path.join(tmp, 'projects/cosmic-default-check/brief.json'), 'utf8')),
    );
    assert.ok(defBrief.shots.every((s) => s.voiceId === 'voice-tomhung'));
    assert.equal(defBrief.rhythmicAudio?.audioMixPreset, 'cinematic-balanced');
    assert.equal(defBrief.rhythmicAudio?.autoSoundDirection, true);
    assert.ok(defBrief.shots.every((shot) => shot.audioCues?.scoreMood === 'tomhung-nebula-reverie'));
    assert.equal(defBrief.shots[0].dialogueText, 'Tại sao bầu trời ban đêm lại tối?');
    assert.ok(fs.existsSync(path.join(tmp, 'projects/cosmic-default-check/hook-plan.json')));

    initProject({
      root: tmp,
      projectDir: 'projects/cosmic-energetic-check',
      topic: 'Nếu Mặt Trời phát nổ thì sao?',
      audioPreset: 'cinematic-energetic',
    });
    const enBrief = BriefSchema.parse(
      JSON.parse(fs.readFileSync(path.join(tmp, 'projects/cosmic-energetic-check/brief.json'), 'utf8')),
    );
    assert.equal(enBrief.rhythmicAudio?.audioMixPreset, 'cinematic-energetic');
    assert.equal(enBrief.rhythmicAudio?.autoSoundDirection, true);

    initProject({
      root: tmp,
      projectDir: 'projects/cosmic-soft-check',
      topic: 'Ánh trăng dịu nhẹ vì sao?',
      audioPreset: 'original-soft',
    });
    const softBrief = BriefSchema.parse(
      JSON.parse(fs.readFileSync(path.join(tmp, 'projects/cosmic-soft-check/brief.json'), 'utf8')),
    );
    assert.equal(softBrief.rhythmicAudio?.audioMixPreset, 'original-soft');
    assert.equal(softBrief.rhythmicAudio?.autoSoundDirection, false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('03. compileAndMixProject enforces cinematic-balanced + Sound Director + Audio QA 2.0 by default and honors Energetic/Soft overrides', () => {
  const venusDir = path.join(root, 'projects/cosmic-tai-sao-tren-sao-kim-mot-vong-tu-quay-la');
  const tmpProjRel = '.cache/test-p13b-lock-smoke';
  const tmpProjAbs = path.join(root, tmpProjRel);
  const tmpBriefId = 'cosmic-p13b-lock-smoke';
  const tmpOutAbs = path.join(root, 'out', tmpBriefId);
  const tmpPublicAudioAbs = path.join(root, 'public/audio', tmpBriefId);

  fs.rmSync(tmpProjAbs, { recursive: true, force: true });
  fs.rmSync(tmpOutAbs, { recursive: true, force: true });
  fs.rmSync(tmpPublicAudioAbs, { recursive: true, force: true });
  fs.mkdirSync(tmpProjAbs, { recursive: true });

  try {
    const brief = JSON.parse(fs.readFileSync(path.join(venusDir, 'brief.json'), 'utf8'));
    brief.id = tmpBriefId;
    delete brief.rhythmicAudio;
    const voManifest = JSON.parse(fs.readFileSync(path.join(venusDir, 'vo.manifest.json'), 'utf8'));
    voManifest.briefId = tmpBriefId;

    fs.writeFileSync(path.join(tmpProjAbs, 'brief.json'), `${JSON.stringify(brief, null, 2)}\n`, 'utf8');
    fs.writeFileSync(path.join(tmpProjAbs, 'vo.manifest.json'), `${JSON.stringify(voManifest, null, 2)}\n`, 'utf8');
    fs.copyFileSync(path.join(venusDir, 'source-ledger.json'), path.join(tmpProjAbs, 'source-ledger.json'));
    fs.copyFileSync(path.join(venusDir, 'claim-ledger.json'), path.join(tmpProjAbs, 'claim-ledger.json'));

    // Default (no audioPreset passed): must activate cinematic-balanced + Sound Director + Audio QA 2.0
    const resDefault = compileAndMixProject({ root, projectDir: tmpProjRel, force: true });
    const tlDefault = CompiledTimelineSchema.parse(resDefault.timeline);
    assert.equal(tlDefault.rhythmicAudio?.audioMixPreset, 'cinematic-balanced');
    assert.equal(tlDefault.rhythmicAudio?.autoSoundDirection, true);
    assert.ok((tlDefault.scoreSpans?.length ?? 0) >= tlDefault.shots.length);
    assert.ok(tlDefault.sfxCues.length >= 8, `Expected directed SFX cues >= 8, got ${tlDefault.sfxCues.length}`);
    assert.ok(fs.existsSync(path.join(tmpOutAbs, 'sfx-event-timeline.json')));
    assert.ok(fs.existsSync(path.join(tmpOutAbs, 'audio-qa-v2-report.json')));

    const qaDefault = JSON.parse(fs.readFileSync(path.join(tmpOutAbs, 'audio-qa-v2-report.json'), 'utf8'));
    assert.equal(qaDefault.preset, 'cinematic-balanced');
    assert.equal(qaDefault.mixQualityStatus, 'PASS');
    assert.equal(qaDefault.alignmentConfidenceStatus, 'AUDIO_QA_INCOMPLETE');
    assert.equal(qaDefault.humanListeningTest.executed, false);

    // Override: cinematic-energetic
    compileAndMixProject({ root, projectDir: tmpProjRel, force: true, audioPreset: 'cinematic-energetic' });
    const qaEnergetic = JSON.parse(fs.readFileSync(path.join(tmpOutAbs, 'audio-qa-v2-report.json'), 'utf8'));
    assert.equal(qaEnergetic.preset, 'cinematic-energetic');
    assert.equal(qaEnergetic.mixQualityStatus, 'PASS');

    // Override: original-soft
    compileAndMixProject({ root, projectDir: tmpProjRel, force: true, audioPreset: 'original-soft',
      preferredBgmAssetId: 'tomhung-nebula-reverie' });
    const qaSoft = JSON.parse(fs.readFileSync(path.join(tmpOutAbs, 'audio-qa-v2-report.json'), 'utf8'));
    assert.equal(qaSoft.preset, 'original-soft');
    const resumed = compileAndMixProject({ root, projectDir: tmpProjRel, audioPreset: 'original-soft' });
    assert.equal(resumed.cacheStatus, 'hit');
    assert.ok(CompiledTimelineSchema.parse(resumed.timeline).scoreSpans?.every(({ assetId }) => assetId === 'tomhung-nebula-reverie'));
  } finally {
    fs.rmSync(tmpProjAbs, { recursive: true, force: true });
    fs.rmSync(tmpOutAbs, { recursive: true, force: true });
    fs.rmSync(tmpPublicAudioAbs, { recursive: true, force: true });
  }
});

test('04. Motion QA safely handles empty background ROI mask and passes on Pilot 02 preview MP4', () => {
  const py = fs.existsSync('.venv-audio/Scripts/python.exe') ? '.venv-audio/Scripts/python.exe' : 'python';
  const pilot02Video = 'out/review/phase13a-02-earth-rings-preview.mp4';
  if (!fs.existsSync(pilot02Video)) return;

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p13b-empty-bg-roi-'));
  try {
    // 1) Synthetic full-frame subject ROI forcing empty background mask (~(m_subj) == all False)
    const manifestPath = path.join(tmp, 'manifest.json');
    const flowPath = path.join(tmp, 'flow.json');
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        schemaVersion: '1.0',
        briefId: 'empty-bg-roi-test',
        width: 540,
        height: 960,
        fps: 30,
        sampleFps: 2,
        shots: [{ shotId: 's01', startFrame: 0, endFrame: 90, justifiedHold: false }],
        loopChecks: [],
        frames: [
          {
            globalFrame: 15,
            shotId: 's01',
            localFrame: 15,
            camera: { x: 0, y: 0, zoom: 1, rotationDeg: 0 },
            mainSubjectBoxes: [{ x0: 0, y0: 0, x1: 1, y1: 1 }],
            tomHungBoxes: [],
            textBoxes: [],
          },
          {
            globalFrame: 30,
            shotId: 's01',
            localFrame: 30,
            camera: { x: 0, y: 0, zoom: 1, rotationDeg: 0 },
            mainSubjectBoxes: [{ x0: 0, y0: 0, x1: 1, y1: 1 }],
            tomHungBoxes: [],
            textBoxes: [],
          },
        ],
      }),
    );
    execFileSync(py, ['scripts/qa/analyze_rendered_motion.py', manifestPath, pilot02Video, 'ffmpeg', flowPath], {
      encoding: 'utf8',
      windowsHide: true,
    });
    const parsed = JSON.parse(fs.readFileSync(flowPath, 'utf8'));
    assert.equal(parsed.framePairs[0].background.roiStatus, 'empty-mask');
    assert.equal(parsed.shots[0].backgroundMeanDiff, null);
    assert.equal(parsed.shots[0].backgroundMeanFlowPx, null);

    // 2) Full Pilot 02 timeline runRenderedMotionQa regression check (previously threw TypeError in s03_equator)
    const pilot02Tl = CompiledTimelineSchema.parse(
      JSON.parse(fs.readFileSync(path.join(root, 'projects/cosmic-dieu-gi-xay-ra-neu-trai-dat-co-vanh-dai/timeline.json'), 'utf8')),
    );
    const outQaDir = path.join(tmp, 'pilot02-qa');
    const qaRes = runRenderedMotionQa({
      timeline: pilot02Tl,
      videoPath: pilot02Video,
      outDir: outQaDir,
      rootDir: root,
      sampleFps: 4,
    });
    assert.equal(qaRes.report.metrics.pixelAnalysisExecuted, true);
    const tlReport = auditTimelineMotionQuality(pilot02Tl, { requireActiveCamera: true, pixelReport: qaRes.report.pixelAnalysis });
    assert.equal(tlReport.metrics.pixelAnalysisExecuted, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('05. Multi-topic batch queue resumes interrupted runs without redoing completed videos', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'p13b-batch-resume-'));
  try {
    const qPath = path.join(tmp, 'batch-queue.json');
    enqueueProject({ root: tmp, queuePath: qPath, projectDir: 'projects/topic-one-done', status: 'awaiting-approval' });
    enqueueProject({ root: tmp, queuePath: qPath, projectDir: 'projects/topic-two-interrupted', status: 'failed' });

    const ran: string[] = [];
    const resumed = await processBatchQueue({
      root: tmp,
      queuePath: qPath,
      resume: true,
      executor: async (item) => {
        ran.push(item.projectId);
        return { status: 'awaiting-approval' };
      },
    });
    assert.deepEqual(ran, ['topic-two-interrupted']);
    assert.equal(resumed.autoUpload, false);
    assert.equal(resumed.maxGpuConcurrency, 1);
    assert.equal(resumed.items[0].status, 'awaiting-approval');
    assert.equal(resumed.items[1].status, 'awaiting-approval');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
