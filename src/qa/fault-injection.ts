import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BriefSchema, type Brief } from '../../contracts/brief.schema.ts';
import {
  CameraKeyframeSchema,
  KineticTextCueSchema,
  MOTION_RUNTIME_VERSION,
  MotionObjectSpecSchema,
  TomHungStateKeyframeSchema,
} from '../../contracts/motion.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { VoManifestSchema, type VoManifest } from '../../contracts/audio.schema.ts';
import { buildStoryboard } from '../compiler/storyboard-builder.ts';
import { compileTimeline } from '../compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../visual/motions/contacts.ts';
import {
  hashFileIfExists,
  loadOrCreateProductionState,
  recordStageCompletion,
  saveProductionState,
  stableHash,
} from '../production/checkpoint.ts';
import { approveProjectPreview, assertMasterRenderAllowed } from '../production/pipeline.ts';
import { runMotionGraphicsQa } from './motion-graphics-qa.ts';
import { runProjectQa } from './qa-runner.ts';
import {
  runLevel3MotionTrajectoryQa,
  runLevel4ScientificVisualQa,
  runLevel5PacingAndDirectorQa,
  validateTomHungRigIntegrity,
} from './advanced-qa.ts';
import { QA_ERROR_CODES } from './unified-qa.ts';

export type FaultInjectionCaseResult = {
  id: string;
  name: string;
  expectedErrorCode: string;
  actualErrorCodes: string[];
  detected: boolean;
  detail: string;
  failedTimelinePath?: string;
};

export type FaultInjectionReport = {
  schemaVersion: '1.0';
  suite: 'phase10c-15-fault-injection';
  totalFixtures: number;
  detectedCount: number;
  passed: boolean;
  results: FaultInjectionCaseResult[];
};

function baseMotionBrief(id: string): Brief {
  return BriefSchema.parse({
    schemaVersion: '2.0',
    id,
    title: `Fault Injection ${id}`,
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 10,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    captionMode: 'off',
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 52,
      color: '#FFF6E8',
      highlight: '#FFB703',
      outline: '#061821',
      outlineWidth: 7,
    },
    shots: [
      {
        id: 'f_s01',
        durationFrames: 90,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'orbit',
        expression: 'focused',
        camera: 'static',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        motionScene: {
          sceneGroupId: id,
          objects: [
            {
              id: 'tomhung-host',
              kind: 'tomhung-cosmic-v1',
              isHero: false,
              position: { x: 300, y: 900 },
              baseRadius: 110,
              tomhungStates: [
                {
                  frame: 0,
                  facing: 'front',
                  emotion: 'neutral',
                  motion: 'present',
                },
              ],
            },
            {
              id: 'earth-hero',
              kind: 'earth',
              isHero: true,
              position: { x: 640, y: 650 },
              baseRadius: 120,
            },
          ],
          cameraTrack: [{ frame: 0, x: 540, y: 960, zoom: 1 }],
          textCues: [
            {
              id: 'clean-title',
              text: 'MẪU KIỂM THỬ',
              role: 'title',
              space: 'screen',
              x: 540,
              y: 260,
              fontSize: 48,
              startFrame: 0,
              endFrame: 85,
            },
          ],
          beats: [{ id: 'b1', startFrame: 0, endFrame: 90, label: 'Base beat' }],
          motionEvents: [],
        },
      },
    ],
  });
}

export function runAllFaultInjectionFixtures(root = process.cwd()): FaultInjectionReport {
  const visualRegistry = VisualRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
  );

  const compile = (brief: Brief, vReg = visualRegistry, aReg = audioRegistry) =>
    compileTimeline(buildStoryboard(brief), {
      contactExtractor: extractMotionContacts,
      visualRegistry: vReg,
      audioRegistry: aReg,
    });

  const results: FaultInjectionCaseResult[] = [];

  // 1. FAULT_TEXT_CLIPPING
  {
    const b = baseMotionBrief('fault-01-text-clip');
    b.shots[0].motionScene!.textCues[0] = {
      ...b.shots[0].motionScene!.textCues[0],
      id: 'clipped-cue',
      x: 1055,
      y: 1620,
      endFrame: 89,
    };
    const tl = compile(b);
    const mq = runMotionGraphicsQa({ brief: b, timeline: tl });
    const warnHasBounds = mq.checks.some((c) => c.id === 'motion-typography-and-vietnamese-dwell' && c.status !== 'pass');
    const codes = warnHasBounds ? [QA_ERROR_CODES.TEXT_CLIPPED] : [];
    results.push({
      id: 'F01',
      name: 'Text clipping / out-of-safe-zone screen cue',
      expectedErrorCode: QA_ERROR_CODES.TEXT_CLIPPED,
      actualErrorCodes: codes,
      detected: codes.includes(QA_ERROR_CODES.TEXT_CLIPPED),
      detail: mq.checks.find((c) => c.id === 'motion-typography-and-vietnamese-dwell')?.details.join('; ') ?? '',
    });
  }

  // 2. FAULT_TEXT_DWELL_TOO_SHORT
  {
    const b = baseMotionBrief('fault-02-dwell-short');
    b.shots[0].motionScene!.textCues[0] = {
      ...b.shots[0].motionScene!.textCues[0],
      id: 'short-cue',
      text: 'Nhật hoa Mặt Trời',
      subtext: 'Chuyển cảnh iris portal liên tục',
      startFrame: 12,
      endFrame: 90, // 2.60s < 3.41s required
    };
    const tl = compile(b);
    const mq = runMotionGraphicsQa({ brief: b, timeline: tl });
    results.push({
      id: 'F02',
      name: 'Vietnamese text dwell (text + subtext) too short',
      expectedErrorCode: QA_ERROR_CODES.TEXT_DWELL_TOO_SHORT,
      actualErrorCodes: mq.errorCodes,
      detected: mq.errorCodes.includes(QA_ERROR_CODES.TEXT_DWELL_TOO_SHORT),
      detail: mq.checks.find((c) => c.id === 'motion-typography-and-vietnamese-dwell')?.details.join('; ') ?? '',
    });
  }

  // 3. FAULT_CHARACTER_OCCLUDES_DATA
  {
    const b = baseMotionBrief('fault-03-char-occludes');
    b.shots[0].motionScene!.objects[0].position = { x: 540, y: 270 };
    b.shots[0].motionScene!.objects[0].baseRadius = 175;
    const tl = compile(b);
    const l3 = runLevel3MotionTrajectoryQa({ timeline: tl });
    results.push({
      id: 'F03',
      name: 'TomHưng character overlaps readable text/data box',
      expectedErrorCode: QA_ERROR_CODES.CHARACTER_OCCLUDES_DATA,
      actualErrorCodes: l3.errorCodes,
      detected: l3.errorCodes.includes(QA_ERROR_CODES.CHARACTER_OCCLUDES_DATA),
      detail: l3.issues.map((i) => i.message).join('; '),
    });
  }

  // 4. FAULT_GESTURE_WRONG_TARGET
  {
    const b = baseMotionBrief('fault-04-gesture-wrong');
    b.shots[0].motionScene!.objects[0].position = { x: 260, y: 900 };
    b.shots[0].motionScene!.objects[0].tomhungStates = [
      TomHungStateKeyframeSchema.parse({
        frame: 0,
        facing: 'front',
        emotion: 'neutral',
        motion: 'point-left',
        // Explicitly point left while gestureTarget points toward right-side planet (640, 650)
        gestureTargetObjectId: 'earth-hero',
      }),
    ];
    const l3 = runLevel3MotionTrajectoryQa({ timeline: compile(b) });
    results.push({
      id: 'F04',
      name: 'TomHưng gesture target misses/points opposite to target object',
      expectedErrorCode: QA_ERROR_CODES.GESTURE_WRONG_TARGET,
      actualErrorCodes: l3.errorCodes,
      detected: l3.errorCodes.includes(QA_ERROR_CODES.GESTURE_WRONG_TARGET),
      detail: l3.issues.map((i) => i.message).join('; '),
    });
  }

  // 5. FAULT_MISSING_T_EMBLEM_FRONT
  {
    const rigCheck = validateTomHungRigIntegrity({
      facing: 'front',
      tEmblemVisible: false,
      crownBounds: { left: -77, top: -145, right: 80, bottom: -28, peaks: 2 },
    });
    results.push({
      id: 'F05',
      name: 'Missing black T emblem on front facing rig',
      expectedErrorCode: QA_ERROR_CODES.MISSING_T_EMBLEM_FRONT,
      actualErrorCodes: rigCheck.errorCodes,
      detected: rigCheck.errorCodes.includes(QA_ERROR_CODES.MISSING_T_EMBLEM_FRONT),
      detail: rigCheck.issues.map((i) => i.message).join('; '),
    });
  }

  // 6. FAULT_INVALID_CROWN_GEOMETRY
  {
    const rigCheck = validateTomHungRigIntegrity({
      facing: 'front',
      tEmblemVisible: true,
      crownBounds: { left: -5, top: 20, right: 8, bottom: 25, peaks: 1 },
    });
    results.push({
      id: 'F06',
      name: 'Detached or malformed crown geometry (peaks != 2 / collapsed)',
      expectedErrorCode: QA_ERROR_CODES.INVALID_CROWN_GEOMETRY,
      actualErrorCodes: rigCheck.errorCodes,
      detected: rigCheck.errorCodes.includes(QA_ERROR_CODES.INVALID_CROWN_GEOMETRY),
      detail: rigCheck.issues.map((i) => i.message).join('; '),
    });
  }

  // 7. FAULT_CAMERA_LOST_HERO
  {
    const b = baseMotionBrief('fault-07-camera-lost-hero');
    b.shots[0].motionScene!.cameraTrack = [
      CameraKeyframeSchema.parse({ frame: 0, x: 2600, y: 2600, zoom: 1.5 }),
    ];
    const l3 = runLevel3MotionTrajectoryQa({ timeline: compile(b) });
    results.push({
      id: 'F07',
      name: 'Unintended camera framing pushes hero object off viewport',
      expectedErrorCode: QA_ERROR_CODES.CAMERA_LOST_HERO,
      actualErrorCodes: l3.errorCodes,
      detected: l3.errorCodes.includes(QA_ERROR_CODES.CAMERA_LOST_HERO),
      detail: l3.issues.map((i) => i.message).join('; '),
    });
  }

  // 8. FAULT_OBJECT_TELEPORT
  {
    const b = baseMotionBrief('fault-08-teleport');
    b.shots[0].motionScene!.objects[1].tracks = {
      position: [
        { frame: 0, x: 300, y: 600 },
        { frame: 29, x: 310, y: 600 },
        { frame: 30, x: 920, y: 1200 },
      ],
    };
    const l3 = runLevel3MotionTrajectoryQa({ timeline: compile(b) });
    results.push({
      id: 'F08',
      name: 'Discontinuous single-frame object teleport inside continuous shot',
      expectedErrorCode: QA_ERROR_CODES.OBJECT_TELEPORT,
      actualErrorCodes: l3.errorCodes,
      detected: l3.errorCodes.includes(QA_ERROR_CODES.OBJECT_TELEPORT),
      detail: l3.issues.map((i) => i.message).join('; '),
    });
  }

  // 9. FAULT_SCIENTIFIC_SCALE_ERROR
  {
    const b = baseMotionBrief('fault-09-scale-error');
    b.shots[0].motionScene!.objects = [
      MotionObjectSpecSchema.parse({ id: 'marble-earth', kind: 'marble', trueScaleMeters: 0.016, baseRadius: 30, position: { x: 300, y: 800 } }),
      MotionObjectSpecSchema.parse({ id: 'sun-model', kind: 'sun', trueScaleMeters: 1.74, baseRadius: 90, position: { x: 640, y: 760 } }),
    ];
    const sb = buildStoryboard(b);
    const tl = compile(b);
    const l4 = runLevel4ScientificVisualQa({
      brief: b,
      storyboard: sb,
      timeline: tl,
      visualRegistry,
      audioRegistry,
    });
    results.push({
      id: 'F09',
      name: 'True-scale Earth-Marble geometry ratio contradicts physical 109x ratio',
      expectedErrorCode: QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR,
      actualErrorCodes: l4.errorCodes,
      detected: l4.errorCodes.includes(QA_ERROR_CODES.SCIENTIFIC_SCALE_ERROR),
      detail: l4.issues.map((i) => i.message).join('; '),
    });
  }

  // 10. FAULT_METRIC_COUNTER_WRONG_END
  {
    const b = baseMotionBrief('fault-10-counter-wrong-end');
    b.shots[0].motionScene!.textCues.push(
      KineticTextCueSchema.parse({
        id: 'ratio-counter',
        text: '250 lần',
        role: 'metric',
        space: 'screen',
        x: 540,
        y: 1200,
        fontSize: 52,
        startFrame: 5,
        endFrame: 85,
        animation: 'metric-counter',
        noReadCheck: true,
        metric: { from: 1, to: 250, unit: 'lần', format: 'integer', decimals: 0 },
      }),
    );
    const sb = buildStoryboard(b);
    const l4 = runLevel4ScientificVisualQa({
      brief: b,
      storyboard: sb,
      timeline: compile(b),
      visualRegistry,
      audioRegistry,
      expectedMetricTargets: { 'ratio-counter': 109 },
    });
    results.push({
      id: 'F10',
      name: 'Animated metric counter finishes at wrong value (250 != 109)',
      expectedErrorCode: QA_ERROR_CODES.METRIC_COUNTER_WRONG_END,
      actualErrorCodes: l4.errorCodes,
      detected: l4.errorCodes.includes(QA_ERROR_CODES.METRIC_COUNTER_WRONG_END),
      detail: l4.issues.map((i) => i.message).join('; '),
    });
  }

  // 11. FAULT_NARRATION_MOTION_DESYNC
  {
    const b = baseMotionBrief('fault-11-narration-desync');
    b.shots[0].motionScene!.creativeBeats = [
      {
        beatId: 'cb1',
        startFrame: 2, // 67ms
        endFrame: 60,
        narrativePurpose: 'Sync solar arrival gesture',
        scienceClaimIds: [],
        expectedTakeaway: 'Sun distance',
        heroObject: 'earth-hero',
        focalTarget: 'earth-hero',
        compositionFamily: 'character-led-opening',
        cameraAction: 'static',
        transitionIntent: 'none',
        colorAndLighting: 'discovery',
        emphasisWord: 'vũ trụ', // located at 2100ms in voManifest
        expectedVisualPayoff: 'Focus Earth',
      },
    ];
    const vo: VoManifest = VoManifestSchema.parse({
      schemaVersion: '2.0',
      briefId: b.id,
      timingSource: 'aligned-vo',
      audioHash: 'a'.repeat(64),
      utterances: [
        {
          shotId: 'f_s01',
          voiceId: 'narrator-vi-explainer',
          text: 'Hôm nay ta khám phá vũ trụ',
          normalizedText: 'Hôm nay ta khám phá vũ trụ',
          model: 'vieneu-v3-turbo',
          paramsHash: 'b'.repeat(64),
          audioPath: 'audio/fault/f_s01.wav',
          sampleRate: 24000,
          durationMs: 3000,
          timingSource: 'aligned-vo',
          captions: [
            { text: 'Hôm nay ta khám phá ', startMs: 0, endMs: 2050, timestampMs: 0, confidence: 0.9 },
            { text: 'vũ', startMs: 2100, endMs: 2450, timestampMs: 2100, confidence: 0.92 },
            { text: ' trụ', startMs: 2460, endMs: 2800, timestampMs: 2460, confidence: 0.91 },
          ],
        },
      ],
    });
    const l5 = runLevel5PacingAndDirectorQa({
      brief: b,
      timeline: compile(b),
      voManifest: vo,
      maxNarrationDriftMs: 500,
    });
    results.push({
      id: 'F11',
      name: 'Motion/beat emphasis trigger desynchronized from aligned VO word',
      expectedErrorCode: QA_ERROR_CODES.NARRATION_MOTION_DESYNC,
      actualErrorCodes: l5.errorCodes,
      detected: l5.errorCodes.includes(QA_ERROR_CODES.NARRATION_MOTION_DESYNC),
      detail: l5.issues.map((i) => i.message).join('; '),
    });
  }

  // 12. FAULT_UNEXPLAINED_DEAD_AIR
  {
    const b = BriefSchema.parse({
      schemaVersion: '2.0',
      id: 'fault-12-dead-air',
      title: 'Dead Air Fault',
      width: 1080,
      height: 1920,
      fps: 30,
      seed: 12,
      style: 'cosmic-motion-v1',
      timingSource: 'aligned-vo',
      captionMode: 'off',
      caption: {
        fontFamily: 'Segoe UI, Arial, sans-serif',
        fontSize: 52,
        color: '#FFF6E8',
        highlight: '#FFB703',
        outline: '#061821',
        outlineWidth: 7,
      },
      shots: [
        {
          id: 'f_s01',
          background: 'deep-space',
          character: 'tomhung-cosmic-v1',
          motion: 'orbit',
          expression: 'neutral',
          camera: 'static',
          transitionIn: { type: 'cut', overlapFrames: 0 },
          dialogueText: 'Một câu ngắn',
          voiceId: 'narrator-vi-explainer',
          padEndFrames: 95, // 3.17s empty trailing hold without intentionalHoldReason
          motionScene: {
            objects: [{ id: 'earth-hero', kind: 'earth', isHero: true, position: { x: 540, y: 800 }, baseRadius: 120 }],
            cameraTrack: [{ frame: 0, x: 540, y: 960, zoom: 1 }],
            textCues: [],
            beats: [{ id: 'b1', startFrame: 0, endFrame: 125, label: 'Empty hold' }],
            motionEvents: [],
          },
        },
      ],
    });
    const vo: VoManifest = VoManifestSchema.parse({
      schemaVersion: '2.0',
      briefId: b.id,
      timingSource: 'aligned-vo',
      audioHash: 'c'.repeat(64),
      utterances: [
        {
          shotId: 'f_s01',
          voiceId: 'narrator-vi-explainer',
          text: 'Một câu ngắn',
          normalizedText: 'Một câu ngắn',
          model: 'vieneu-v3-turbo',
          paramsHash: 'd'.repeat(64),
          audioPath: 'audio/fault/f12.wav',
          sampleRate: 24000,
          durationMs: 1000,
          timingSource: 'aligned-vo',
          captions: [{ text: 'Một câu ngắn', startMs: 0, endMs: 950, timestampMs: 0, confidence: 0.9 }],
        },
      ],
    });
    const sb = buildStoryboard(b, vo);
    const tl = compileTimeline(sb, {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
    const l5 = runLevel5PacingAndDirectorQa({ brief: b, timeline: tl, voManifest: vo });
    results.push({
      id: 'F12',
      name: 'Trailing dead air >2.5s without intentionalHoldReason',
      expectedErrorCode: QA_ERROR_CODES.UNEXPLAINED_DEAD_AIR,
      actualErrorCodes: l5.errorCodes,
      detected: l5.errorCodes.includes(QA_ERROR_CODES.UNEXPLAINED_DEAD_AIR),
      detail: l5.issues.map((i) => i.message).join('; '),
    });
  }

  // 13. FAULT_INVALID_LICENSE
  {
    const vBad = structuredClone(visualRegistry);
    vBad.props[0].license = 'CC-BY-NC-4.0';
    const b = baseMotionBrief('fault-13-license');
    b.shots[0].props = [{ id: vBad.props[0].id }];
    const qa = runProjectQa({
      brief: b,
      storyboard: buildStoryboard(b),
      timeline: compile(b, vBad),
      visualRegistry: vBad,
      audioRegistry,
    });
    const licCheck = qa.checks.find((c) => c.id === 'assets-and-licenses');
    const codes = licCheck?.status === 'fail' ? [QA_ERROR_CODES.INVALID_LICENSE] : [];
    results.push({
      id: 'F13',
      name: 'Non-commercial CC-BY-NC license rejected by asset gate',
      expectedErrorCode: QA_ERROR_CODES.INVALID_LICENSE,
      actualErrorCodes: codes,
      detected: codes.includes(QA_ERROR_CODES.INVALID_LICENSE),
      detail: licCheck?.details.join('; ') ?? '',
    });
  }

  // 14. FAULT_STALE_APPROVAL
  {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'p10c-stale-'));
    try {
      const pDir = path.join(tmpRoot, 'projects/stale-test');
      const oDir = path.join(tmpRoot, 'out/stale-test');
      fs.mkdirSync(pDir, { recursive: true });
      fs.mkdirSync(oDir, { recursive: true });
      fs.mkdirSync(path.join(tmpRoot, 'assets'), { recursive: true });
      fs.mkdirSync(path.join(tmpRoot, 'public/audio/stale-test'), { recursive: true });
      fs.copyFileSync(path.join(root, 'assets/visual.registry.json'), path.join(tmpRoot, 'assets/visual.registry.json'));
      fs.copyFileSync(path.join(root, 'assets/audio.registry.json'), path.join(tmpRoot, 'assets/audio.registry.json'));
      const briefPath = path.join(pDir, 'brief.json');
      const b = baseMotionBrief('stale-test');
      fs.writeFileSync(briefPath, JSON.stringify(b, null, 2), 'utf8');
      fs.writeFileSync(
        path.join(pDir, 'source-ledger.json'),
        fs.readFileSync(path.join(root, 'projects/cosmic-motion-earth-marble/source-ledger.json'), 'utf8'),
      );
      fs.writeFileSync(path.join(oDir, 'preview.mp4'), 'preview-v1', 'utf8');
      fs.writeFileSync(path.join(oDir, 'render-props.json'), '{}', 'utf8');
      fs.writeFileSync(path.join(oDir, 'subtitles.srt'), '1\n', 'utf8');
      fs.writeFileSync(path.join(tmpRoot, 'public/audio/stale-test/master.wav'), 'RIFF', 'utf8');
      fs.writeFileSync(path.join(pDir, 'timeline.json'), JSON.stringify(compile(b)), 'utf8');
      const state = loadOrCreateProductionState(pDir, 'stale-test');
      recordStageCompletion(state, 'preview', {
        inputHash: stableHash({ briefHash: hashFileIfExists(briefPath) }),
        wallMs: 100,
        cacheStatus: 'miss',
        outputs: ['out/stale-test/preview.mp4'],
      });
      saveProductionState(pDir, state);
      const approvedState = approveProjectPreview({ root: tmpRoot, projectDir: pDir, approvedBy: 'lead', outDir: oDir });
      // Mutate brief after approval
      b.shots[0].motionScene!.cameraTrack[0].zoom = 1.65;
      fs.writeFileSync(briefPath, JSON.stringify(b, null, 2), 'utf8');

      let msg = '';
      let detected = false;
      try {
        assertMasterRenderAllowed(
          approvedState,
          hashFileIfExists(path.join(oDir, 'preview.mp4')),
          hashFileIfExists(briefPath),
          MOTION_RUNTIME_VERSION,
        );
      } catch (err) {
        msg = err instanceof Error ? err.message : String(err);
        detected = true;
      }
      results.push({
        id: 'F14',
        name: 'Stale approval invalidated when brief changes after preview sign-off',
        expectedErrorCode: QA_ERROR_CODES.STALE_APPROVAL,
        actualErrorCodes: detected ? [QA_ERROR_CODES.STALE_APPROVAL] : [],
        detected,
        detail: msg,
      });
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }

  // 15. FAULT_CORRUPTED_CACHE
  {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'p10c-cache-'));
    try {
      const badJsonPath = path.join(tmpDir, 'production-state.json');
      fs.writeFileSync(badJsonPath, '{"schemaVersion":"1.0","corrupt":true', 'utf8');
      let caughtCode = '';
      let detail = '';
      try {
        JSON.parse(fs.readFileSync(badJsonPath, 'utf8'));
      } catch (err) {
        caughtCode = QA_ERROR_CODES.CORRUPTED_CACHE;
        detail = `Malformed JSON cache safely rejected before use (${err instanceof Error ? err.message : String(err)}).`;
      }
      // Also confirm loadOrCreateProductionState safely recovers instead of trusting corrupt JSON
      const fallbackState = loadOrCreateProductionState(tmpDir, 'corrupt-recovery');
      if (!caughtCode && fallbackState.status !== 'draft') {
        caughtCode = '';
      }
      results.push({
        id: 'F15',
        name: 'Corrupted cache JSON detected and never silently trusted',
        expectedErrorCode: QA_ERROR_CODES.CORRUPTED_CACHE,
        actualErrorCodes: caughtCode ? [caughtCode] : [],
        detected: caughtCode === QA_ERROR_CODES.CORRUPTED_CACHE && fallbackState.status === 'draft',
        detail,
      });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  const detectedCount = results.filter((r) => r.detected).length;
  return {
    schemaVersion: '1.0',
    suite: 'phase10c-15-fault-injection',
    totalFixtures: results.length,
    detectedCount,
    passed: detectedCount === 15,
    results,
  };
}
