import fs from 'node:fs';
import path from 'node:path';
import { BriefSchema, type Brief } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { buildStoryboard } from '../compiler/storyboard-builder.ts';
import { compileTimeline } from '../compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../visual/motions/contacts.ts';
import { auditTimelineMotionQuality, type RenderedMotionQaReport } from './rendered-motion-qa.ts';
import { QA_ERROR_CODES } from './unified-qa.ts';

export type MotionSuiteCaseResult = {
  id: string;
  kind: 'negative' | 'positive';
  description: string;
  expectedErrorCode?: string;
  detectedCodes: string[];
  status: RenderedMotionQaReport['status'];
  passed: boolean;
  details: string[];
};

export type MotionNegativePositiveReport = {
  schemaVersion: '1.0';
  negativeTotal: number;
  negativePassed: number;
  positiveTotal: number;
  positivePassed: number;
  passed: boolean;
  cases: MotionSuiteCaseResult[];
};

function baseMotionBrief(id: string): Brief {
  return BriefSchema.parse({
    schemaVersion: '2.0',
    id,
    title: `Motion QA Suite ${id}`,
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 113,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    captionMode: 'karaoke',
    showTitleBanner: false,
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 48,
      color: '#FFF6E8',
      highlight: '#FFD42A',
      outline: '#061821',
      outlineWidth: 6,
      lineSpacing: 1.2,
      maxLines: 2,
      safeZone: 'mobile-9x16',
    },
    shots: [
      {
        id: 's01_main',
        durationFrames: 120,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'orbit',
        expression: 'neutral',
        camera: 'push',
        dialogueText: 'Khám phá chuyển động kỳ diệu của các thiên thể trong vũ trụ.',
        motionScene: {
          compositionFamily: 'character-led-opening',
          cameraTrack: [
            { frame: 0, x: 540, y: 960, zoom: 1.0, easing: 'ease-in-out' },
            { frame: 119, x: 585, y: 910, zoom: 1.16, easing: 'ease-in-out' },
          ],
          objects: [
            {
              id: 'earth-main',
              kind: 'earth',
              isHero: true,
              position: { x: 600, y: 760 },
              baseRadius: 155,
              metadata: { axialRotationDegPerSec: 18, cloudDriftSpeed: 1.4 },
              motionLayers: [
                { presetId: 'earth-axial-spin', slot: 'primary', loopMode: 'continuous', speed: 1, amplitude: 1 },
              ],
            },
            {
              id: 'tomhung-host',
              kind: 'tomhung-cosmic-v1',
              isHero: true,
              position: { x: 260, y: 1020 },
              baseRadius: 96,
              breathing: { amplitude: 0.04, periodSec: 2.5 },
              tomhungStates: [
                { frame: 0, facing: 'three-quarter-right', emotion: 'curious', motion: 'look-at', lookAtObjectId: 'earth-main' },
                { frame: 45, facing: 'three-quarter-right', emotion: 'excited', motion: 'point-right', gestureTargetObjectId: 'earth-main' },
              ],
            },
          ],
        },
      },
    ],
  });
}

export function runPhase11cMotionQaSuite(root = process.cwd()): MotionNegativePositiveReport {
  const visualRegistry = VisualRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
  );

  const compileAndAudit = (brief: Brief, opts: { allowStaticSubjectFallback?: boolean } = {}) => {
    const sb = buildStoryboard(brief);
    const tl = compileTimeline(sb, {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
    return auditTimelineMotionQuality(tl, {
      requireActiveCamera: true,
      allowStaticSubjectFallback: opts.allowStaticSubjectFallback,
    });
  };

  const negativeCases: Array<{
    id: string;
    description: string;
    expectedCode: string;
    build: () => Brief;
  }> = [
    {
      id: 'N01_static_camera_unmotivated',
      description: 'Predominantly static camera without justification.',
      expectedCode: QA_ERROR_CODES.CAMERA_STATIC_UNMOTIVATED,
      build: () => {
        const b = baseMotionBrief('n01-static-cam');
        b.shots[0].camera = 'static';
        b.shots[0].motionScene!.cameraTrack = [];
        return b;
      },
    },
    {
      id: 'N02_tiny_imperceptible_zoom',
      description: 'Camera zoom < 5% without pan or tracking.',
      expectedCode: QA_ERROR_CODES.CAMERA_IMPERCEPTIBLE_ZOOM,
      build: () => {
        const b = baseMotionBrief('n02-tiny-zoom');
        b.shots[0].motionScene!.cameraTrack = [
          { frame: 0, x: 540, y: 960, zoom: 1.0, zoomSpace: 'log', rotationDeg: 0, easing: 'ease-in-out' },
          { frame: 119, x: 540, y: 960, zoom: 1.025, zoomSpace: 'log', rotationDeg: 0, easing: 'ease-in-out' },
        ];
        return b;
      },
    },
    {
      id: 'N03_early_freeze_after_45f',
      description: 'Camera stops after initial 38 frames and freezes for > 2.5s.',
      expectedCode: QA_ERROR_CODES.CAMERA_EARLY_FREEZE,
      build: () => {
        const b = baseMotionBrief('n03-early-freeze');
        b.shots[0].durationFrames = 150;
        b.shots[0].motionScene!.cameraTrack = [
          { frame: 0, x: 540, y: 960, zoom: 1.0, zoomSpace: 'log', rotationDeg: 0, easing: 'ease-in-out' },
          { frame: 38, x: 585, y: 920, zoom: 1.15, zoomSpace: 'log', rotationDeg: 0, easing: 'ease-in-out' },
        ];
        return b;
      },
    },
    {
      id: 'N04_background_only_motion',
      description: 'Only background stars/particle-field animate while camera & main subject stay frozen.',
      expectedCode: QA_ERROR_CODES.BACKGROUND_ONLY_MOTION,
      build: () => {
        const b = baseMotionBrief('n04-bg-only');
        b.shots[0].dialogueText = 'Vùng không gian lạnh lẽo quanh các hành tinh.';
        b.shots[0].camera = 'static';
        b.shots[0].motionScene!.cameraTrack = [];
        b.shots[0].motionScene!.objects = [
          {
            id: 'bg-stars',
            kind: 'particle-field',
            layerId: 'stars',
            position: { x: 540, y: 960 },
            pivot: { x: 0, y: 0 },
            anchor: { x: 0, y: 0 },
            baseRadius: 500,
            rotationDeg: 0,
            scale: 1,
            opacity: 0.9,
            breathing: { amplitude: 0.05, periodSec: 3 },
          },
          {
            id: 'static-planet',
            kind: 'venus',
            isHero: true,
            layerId: 'world',
            position: { x: 540, y: 780 },
            pivot: { x: 0, y: 0 },
            anchor: { x: 0, y: 0 },
            baseRadius: 160,
            rotationDeg: 0,
            scale: 1,
            opacity: 1,
          },
        ];
        return b;
      },
    },
    {
      id: 'N05_non_rotating_earth',
      description: 'Narration explains Earth rotation while Earth has zero axial spin or cloud drift.',
      expectedCode: QA_ERROR_CODES.STATIC_MAIN_SUBJECT,
      build: () => {
        const b = baseMotionBrief('n05-static-earth');
        b.shots[0].dialogueText = 'Trái Đất tự quay từ tây sang đông với tốc độ cực lớn.';
        b.shots[0].motionScene!.objects[0] = {
          id: 'earth-static',
          kind: 'earth',
          isHero: true,
          layerId: 'world',
          position: { x: 600, y: 760 },
          pivot: { x: 0, y: 0 },
          anchor: { x: 0, y: 0 },
          baseRadius: 160,
          rotationDeg: 0,
          scale: 1,
          opacity: 1,
          motionLayers: [],
        };
        return b;
      },
    },
    {
      id: 'N06_static_black_hole',
      description: 'Black hole lacks accretion disk spin, infall motion, or gravitational dynamics.',
      expectedCode: QA_ERROR_CODES.STATIC_MAIN_SUBJECT,
      build: () => {
        const b = baseMotionBrief('n06-static-bh');
        b.shots[0].motionScene!.objects[0] = {
          id: 'bh-static',
          kind: 'black-hole',
          isHero: true,
          layerId: 'world',
          position: { x: 600, y: 760 },
          pivot: { x: 0, y: 0 },
          anchor: { x: 0, y: 0 },
          baseRadius: 170,
          rotationDeg: 0,
          scale: 1,
          opacity: 1,
          motionLayers: [],
        };
        return b;
      },
    },
    {
      id: 'N07_static_galaxy',
      description: 'Galaxy object has no spiral rotation or layered animation.',
      expectedCode: QA_ERROR_CODES.STATIC_MAIN_SUBJECT,
      build: () => {
        const b = baseMotionBrief('n07-static-galaxy');
        b.shots[0].motionScene!.objects[0] = {
          id: 'galaxy-static',
          kind: 'galaxy',
          isHero: true,
          layerId: 'world',
          position: { x: 540, y: 780 },
          pivot: { x: 0, y: 0 },
          anchor: { x: 0, y: 0 },
          baseRadius: 210,
          rotationDeg: 0,
          scale: 1,
          opacity: 1,
          motionLayers: [],
        };
        return b;
      },
    },
    {
      id: 'N08_static_saturn_rings',
      description: 'Saturn has no ring rotation or particle debris animation.',
      expectedCode: QA_ERROR_CODES.STATIC_MAIN_SUBJECT,
      build: () => {
        const b = baseMotionBrief('n08-static-saturn');
        b.shots[0].motionScene!.objects[0] = {
          id: 'saturn-static',
          kind: 'saturn',
          isHero: true,
          layerId: 'world',
          position: { x: 580, y: 760 },
          pivot: { x: 0, y: 0 },
          anchor: { x: 0, y: 0 },
          baseRadius: 175,
          rotationDeg: 0,
          scale: 1,
          opacity: 1,
          motionLayers: [],
        };
        return b;
      },
    },
    {
      id: 'N09_loop_seam_jump',
      description: 'Continuous motion layer terminates abruptly or jumps phase at loop boundary.',
      expectedCode: QA_ERROR_CODES.LOOP_SEAM_JUMP,
      build: () => {
        const b = baseMotionBrief('n09-loop-seam');
        b.shots[0].motionScene!.objects[0].motionLayers = [
          {
            presetId: 'earth-axial-spin',
            slot: 'primary',
            enabled: true,
            weight: 1,
            speed: 1,
            amplitude: 1,
            phaseOffset: 0,
            loopMode: 'continuous',
            endFrame: 90,
            blendInFrames: 0,
            blendOutFrames: 0,
            params: { loopSeamJumpDeg: 45 },
          },
        ];
        return b;
      },
    },
    {
      id: 'N10_transition_teleport_reset',
      description: 'Persistent object jumps/resets phase across continuous transition.',
      expectedCode: QA_ERROR_CODES.OBJECT_RESET_BOUNDARY,
      build: () => {
        const b = baseMotionBrief('n10-boundary-reset');
        const shot1 = structuredClone(b.shots[0]);
        shot1.id = 's01_a';
        shot1.motionScene!.sceneGroupId = 'g1';
        shot1.motionScene!.objects[0].persistMotionPhase = false;
        const shot2 = structuredClone(b.shots[0]);
        shot2.id = 's02_b';
        shot2.transitionIn = { type: 'camera-zoom', overlapFrames: 12 };
        shot2.motionScene!.sceneGroupId = 'g1';
        shot2.motionScene!.transition = { type: 'camera-zoom', overlapFrames: 12, persistObjectIds: ['earth-main'] };
        shot2.motionScene!.objects[0].position = { x: 260, y: 1200 };
        shot2.motionScene!.objects[0].persistMotionPhase = false;
        b.shots = [shot1, shot2];
        return b;
      },
    },
    {
      id: 'N11_camera_chaos_jitter',
      description: 'Camera oscillates rapidly with high-velocity reversals.',
      expectedCode: QA_ERROR_CODES.CAMERA_CHAOS,
      build: () => {
        const b = baseMotionBrief('n11-cam-chaos');
        b.shots[0].motionScene!.cameraTrack = [
          { frame: 0, x: 400, y: 900, zoom: 1.0, zoomSpace: 'log', rotationDeg: 0, easing: 'linear' },
          { frame: 10, x: 700, y: 1080, zoom: 1.2, zoomSpace: 'log', rotationDeg: 0, easing: 'linear' },
          { frame: 20, x: 380, y: 840, zoom: 0.9, zoomSpace: 'log', rotationDeg: 0, easing: 'linear' },
          { frame: 30, x: 720, y: 1120, zoom: 1.3, zoomSpace: 'log', rotationDeg: 0, easing: 'linear' },
          { frame: 40, x: 360, y: 860, zoom: 0.95, zoomSpace: 'log', rotationDeg: 0, easing: 'linear' },
          { frame: 50, x: 710, y: 1100, zoom: 1.25, zoomSpace: 'log', rotationDeg: 0, easing: 'linear' },
          { frame: 60, x: 420, y: 890, zoom: 1.0, zoomSpace: 'log', rotationDeg: 0, easing: 'linear' },
        ];
        return b;
      },
    },
    {
      id: 'N12_hero_offscreen_camera',
      description: 'Camera moves aggressively causing hero subject to fall off viewport.',
      expectedCode: QA_ERROR_CODES.CAMERA_LOST_HERO,
      build: () => {
        const b = baseMotionBrief('n12-hero-offscreen');
        b.shots[0].motionScene!.cameraTrack = [
          { frame: 0, x: 540, y: 960, zoom: 1.0, zoomSpace: 'log', rotationDeg: 0, easing: 'ease-in-out' },
          { frame: 119, x: 2650, y: 2450, zoom: 1.5, zoomSpace: 'log', rotationDeg: 0, easing: 'ease-in-out' },
        ];
        return b;
      },
    },
    {
      id: 'N13_static_tomhung',
      description: 'TomHưng stays completely rigid across multi-second shot without acting or float.',
      expectedCode: QA_ERROR_CODES.STATIC_TOMHUNG,
      build: () => {
        const b = baseMotionBrief('n13-static-tom');
        b.shots[0].motionScene!.objects[1] = {
          id: 'tomhung-host',
          kind: 'tomhung-cosmic-v1',
          isHero: true,
          layerId: 'world',
          position: { x: 260, y: 1020 },
          pivot: { x: 0, y: 0 },
          anchor: { x: 0, y: 0 },
          baseRadius: 96,
          rotationDeg: 0,
          scale: 1,
          opacity: 1,
          tomhungStates: [
            { frame: 0, facing: 'front', emotion: 'neutral', motion: 'idle-breathe', motionBlendFrames: 8 },
          ],
        };
        return b;
      },
    },
    {
      id: 'N14_text_jitter_unreadable',
      description: 'Text cue misconfigured as world-anchored without anchorObjectId while camera moves.',
      expectedCode: QA_ERROR_CODES.TEXT_CAMERA_JITTER,
      build: () => {
        const b = baseMotionBrief('n14-text-jitter');
        b.shots[0].motionScene!.textCues = [
          {
            id: 'bad-title',
            text: 'Chuyển động kỳ diệu',
            role: 'title',
            startFrame: 0,
            endFrame: 90,
            space: 'world-anchored',
            x: 540,
            y: 260,
            align: 'middle',
            fontSize: 54,
            animation: 'masked-rise',
          },
        ];
        return b;
      },
    },
    {
      id: 'N15_unintended_static_dwell',
      description: 'Scene stalls statically for > 2.5s without intentionalHoldReason.',
      expectedCode: QA_ERROR_CODES.STATIC_DWELL_EXCESS,
      build: () => {
        const b = baseMotionBrief('n15-static-dwell');
        b.shots[0].durationFrames = 120;
        b.shots[0].dialogueText = 'Một khung cảnh tĩnh.';
        b.shots[0].camera = 'static';
        b.shots[0].motionScene!.cameraTrack = [];
        b.shots[0].motionScene!.objects = [
          {
            id: 'icon-static',
            kind: 'science-icon',
            layerId: 'world',
            position: { x: 540, y: 800 },
            pivot: { x: 0, y: 0 },
            anchor: { x: 0, y: 0 },
            baseRadius: 120,
            rotationDeg: 0,
            scale: 1,
            opacity: 1,
          },
        ];
        return b;
      },
    },
  ];

  const positiveCases: Array<{
    id: string;
    description: string;
    build: () => Brief;
  }> = [
    {
      id: 'P01_motivated_camera_and_rotating_earth',
      description: 'Full-shot camera motion + rotating Earth + acting TomHưng.',
      build: () => baseMotionBrief('p01-earth-active'),
    },
    {
      id: 'P02_justified_camera_hold_diagram',
      description: 'Justified camera-hold for schematic ocean-cutaway comprehension.',
      build: () => {
        const b = baseMotionBrief('p02-justified-hold');
        b.shots[0].camera = 'static';
        b.shots[0].dialogueText = 'Tầng nước sâu được giữ ấm nhờ lớp băng phủ bên trên.';
        b.shots[0].motionScene = {
          compositionFamily: 'scientific-cutaway',
          intentionalHoldReason: 'Camera holds steady so viewer inspects layered hydrothermal vent diagram cleanly.',
          cameraDirector: {
            preset: 'camera-hold',
            intent: 'compare',
            amplitude: 1,
            easing: 'linear',
            settleRatio: 0,
            startRatio: 0,
            endRatio: 1,
            justification: 'Camera holds steady so viewer inspects layered hydrothermal vent diagram cleanly.',
          },
          cameraTrack: [],
          objects: [
            {
              id: 'cutaway-main',
              kind: 'ocean-cutaway',
              isHero: true,
              layerId: 'world',
              position: { x: 540, y: 780 },
              pivot: { x: 0, y: 0 },
              anchor: { x: 0, y: 0 },
              baseRadius: 230,
              rotationDeg: 0,
              scale: 1,
              opacity: 1,
              breathing: { amplitude: 0.03, periodSec: 4 },
            },
          ],
          textCues: [],
          beats: [],
          motionEvents: [],
        };
        return b;
      },
    },
    {
      id: 'P03_persistent_cross_shot_orbit',
      description: 'Persistent planet preserves motion phase across camera-zoom transition.',
      build: () => {
        const b = baseMotionBrief('p03-persistent-phase');
        const shot1 = structuredClone(b.shots[0]);
        shot1.id = 's01_a';
        shot1.motionScene!.sceneGroupId = 'grp-a';
        shot1.motionScene!.objects[0].persistMotionPhase = true;
        const shot2 = structuredClone(b.shots[0]);
        shot2.id = 's02_b';
        shot2.transitionIn = { type: 'camera-zoom', overlapFrames: 12 };
        shot2.motionScene!.sceneGroupId = 'grp-a';
        shot2.motionScene!.transition = { type: 'camera-zoom', overlapFrames: 12, persistObjectIds: ['earth-main'] };
        shot2.motionScene!.objects[0].persistMotionPhase = true;
        shot2.motionScene!.cameraTrack = [
          { frame: 0, x: 585, y: 910, zoom: 1.16, zoomSpace: 'log', rotationDeg: 0, easing: 'ease-in-out' },
          { frame: 119, x: 540, y: 840, zoom: 0.94, zoomSpace: 'log', rotationDeg: 0, easing: 'ease-in-out' },
        ];
        b.shots = [shot1, shot2];
        return b;
      },
    },
    {
      id: 'P04_active_black_hole_and_saturn',
      description: 'Black hole accretion spin + Saturn ring rotation both active.',
      build: () => {
        const b = baseMotionBrief('p04-bh-saturn');
        b.shots[0].motionScene!.objects = [
          {
            id: 'bh-active',
            kind: 'black-hole',
            isHero: true,
            layerId: 'world',
            position: { x: 380, y: 740 },
            pivot: { x: 0, y: 0 },
            anchor: { x: 0, y: 0 },
            baseRadius: 150,
            rotationDeg: 0,
            scale: 1,
            opacity: 1,
            metadata: { diskSpinSpeed: 2.4 },
            motionLayers: [
              { presetId: 'accretion-disk-spin', slot: 'primary', enabled: true, weight: 1, speed: 1.4, amplitude: 1, phaseOffset: 0, blendInFrames: 0, blendOutFrames: 0 },
            ],
          },
          {
            id: 'saturn-active',
            kind: 'saturn',
            layerId: 'world',
            position: { x: 760, y: 920 },
            pivot: { x: 0, y: 0 },
            anchor: { x: 0, y: 0 },
            baseRadius: 140,
            rotationDeg: 0,
            scale: 1,
            opacity: 1,
            motionLayers: [
              { presetId: 'saturn-ring-rotation', slot: 'primary', enabled: true, weight: 1, speed: 1, amplitude: 1, phaseOffset: 0, blendInFrames: 0, blendOutFrames: 0 },
            ],
          },
        ];
        return b;
      },
    },
    {
      id: 'P05_earth_stopped_exception',
      description: 'Beat declares expectedRotationRule="non-rotating" — allowed non-rotating Earth.',
      build: () => {
        const b = baseMotionBrief('p05-earth-stop-ok');
        b.shots[0].dialogueText = 'Giả sử Trái Đất đột ngột ngừng quay hoàn toàn.';
        b.shots[0].motionScene!.motionDirectionBeat = {
          shotId: 's01_main',
          primarySubject: 'earth-stopped',
          primaryMotionPreset: 'earth-stop-simulation',
          secondaryMotionPresets: [],
          cameraPreset: 'slow-push-in',
          cameraIntent: 'emphasize',
          transitionType: 'camera-zoom',
          motionEventSfx: [],
          intentionalHoldReason: 'Earth stopped spinning in this hypothetical simulation',
        };
        b.shots[0].motionScene!.objects[0] = {
          id: 'earth-stopped',
          kind: 'earth',
          isHero: true,
          layerId: 'world',
          position: { x: 600, y: 760 },
          pivot: { x: 0, y: 0 },
          anchor: { x: 0, y: 0 },
          baseRadius: 155,
          rotationDeg: 0,
          scale: 1,
          opacity: 1,
          motionLayers: [],
        };
        return b;
      },
    },
  ];

  const cases: MotionSuiteCaseResult[] = [];
  for (const nc of negativeCases) {
    const res = compileAndAudit(nc.build());
    const detected = res.errorCodes.includes(nc.expectedCode);
    cases.push({
      id: nc.id,
      kind: 'negative',
      description: nc.description,
      expectedErrorCode: nc.expectedCode,
      detectedCodes: res.errorCodes,
      status: res.status,
      passed: detected && res.status === 'FAIL',
      details: res.issues.map((i) => `[${i.code}] ${i.message}`),
    });
  }

  for (const pc of positiveCases) {
    const res = compileAndAudit(pc.build());
    cases.push({
      id: pc.id,
      kind: 'positive',
      description: pc.description,
      detectedCodes: res.errorCodes,
      status: res.status,
      passed: res.status === 'PASS',
      details: res.issues.map((i) => `[${i.code}] ${i.message}`),
    });
  }

  const negCases = cases.filter((c) => c.kind === 'negative');
  const posCases = cases.filter((c) => c.kind === 'positive');
  const negPass = negCases.filter((c) => c.passed).length;
  const posPass = posCases.filter((c) => c.passed).length;

  return {
    schemaVersion: '1.0',
    negativeTotal: negCases.length,
    negativePassed: negPass,
    positiveTotal: posCases.length,
    positivePassed: posPass,
    passed: negPass === negCases.length && posPass === posCases.length,
    cases,
  };
}
