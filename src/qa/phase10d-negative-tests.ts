import fs from 'node:fs';
import path from 'node:path';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { buildStoryboard } from '../compiler/storyboard-builder.ts';
import { compileTimeline } from '../compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../visual/motions/contacts.ts';
import { runSemanticVisualQa, SEMANTIC_QA_ERROR_CODES } from './semantic-visual-qa.ts';

export type NegativeTestResult = {
  id: string;
  description: string;
  expectedErrorCode: string;
  detectedCodes: string[];
  passed: boolean;
  details: string[];
};

export type Phase10dNegativeSuiteReport = {
  schemaVersion: '1.0';
  totalFixtures: number;
  detectedCount: number;
  passed: boolean;
  cases: NegativeTestResult[];
};

function baseBrief(id: string) {
  return {
    schemaVersion: '2.0',
    id,
    title: `Negative Test ${id}`,
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 91,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    captionMode: 'off',
    caption: {
      fontFamily: 'Segoe UI, Arial, sans-serif',
      fontSize: 50,
      color: '#FFF6E8',
      highlight: '#FFD42A',
      outline: '#061821',
      outlineWidth: 7,
      lineSpacing: 1.2,
      maxLines: 2,
      safeZone: 'mobile-9x16',
    },
  } as const;
}

export function runPhase10dNegativeTestSuite(root = process.cwd()): Phase10dNegativeSuiteReport {
  const visualRegistry = VisualRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
  );

  const fixtures: Array<{
    id: string;
    description: string;
    expectedCode: string;
    brief: Record<string, unknown>;
    forceVoEndOffsetFrames?: number;
  }> = [
    {
      id: 'N01_missing_ocean_evidence',
      description: 'Lời thoại giải thích đại dương đóng băng nhưng thiếu ocean-cutaway trong cảnh.',
      expectedCode: SEMANTIC_QA_ERROR_CODES.MISSING_VISUAL_EVIDENCE,
      brief: {
        ...baseBrief('neg-n01-ocean'),
        shots: [
          {
            id: 's01_ocean',
            durationFrames: 120,
            background: 'deep-space',
            character: 'tomhung-cosmic-v1',
            motion: 'orbit',
            expression: 'neutral',
            camera: 'wide',
            dialogueText: 'Khi mặt đại dương đóng băng, lớp băng giữ nhiệt cho tầng nước sâu.',
            motionScene: {
              compositionFamily: 'scientific-cutaway',
              objects: [
                { id: 'earth-only', kind: 'earth', isHero: true, position: { x: 540, y: 800 }, baseRadius: 180 },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'N02_object_invisible_in_frame',
      description: 'Object ocean-cutaway tồn tại trong scene graph nhưng bị ẩn opacity=0 trong frame render.',
      expectedCode: SEMANTIC_QA_ERROR_CODES.OBJECT_INVISIBLE_IN_FRAME,
      brief: {
        ...baseBrief('neg-n02-invisible'),
        shots: [
          {
            id: 's01_hidden',
            durationFrames: 120,
            background: 'deep-space',
            character: 'tomhung-cosmic-v1',
            motion: 'orbit',
            expression: 'neutral',
            camera: 'wide',
            dialogueText: 'Khi mặt đại dương đóng băng, lớp băng che phủ tầng nước sâu.',
            motionScene: {
              compositionFamily: 'scientific-cutaway',
              objects: [
                { id: 'cutaway-hidden', kind: 'ocean-cutaway', isHero: true, position: { x: 540, y: 800 }, baseRadius: 200, opacity: 0 },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'N03_distance_ruler_missing',
      description: 'Cảnh giải thích thước khoảng cách ~188 m nhưng distance-track bị đặt ngoài khung hình.',
      expectedCode: SEMANTIC_QA_ERROR_CODES.DISTANCE_RULER_MISSING,
      brief: {
        ...baseBrief('neg-n03-ruler'),
        shots: [
          {
            id: 's01_distance',
            durationFrames: 120,
            background: 'deep-space',
            character: 'tomhung-cosmic-v1',
            motion: 'scale-reveal',
            expression: 'focused',
            camera: 'pull',
            dialogueText: 'Khoảng cách tương ứng dài gần một trăm tám mươi tám mét theo thước đo.',
            motionScene: {
              compositionFamily: 'journey-follow-path',
              objects: [
                { id: 'ruler-offscreen', kind: 'distance-track', position: { x: 2600, y: 900 }, baseRadius: 150 },
                { id: 'sun-small', kind: 'sun', isHero: true, position: { x: 540, y: 800 }, baseRadius: 120 },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'N04_moon_rotation_wrong',
      description: 'Quay đồng bộ quanh Trái Đất nhưng Mặt Trăng giữ rotationDeg=0 không tự quay.',
      expectedCode: SEMANTIC_QA_ERROR_CODES.MOON_ROTATION_WRONG,
      brief: {
        ...baseBrief('neg-n04-moon-rot'),
        motionTimeline: {
          visualExplanationPlan: {
            briefId: 'neg-n04-moon-rot',
            centralQuestion: 'Tại sao Mặt Trăng luôn hướng một mặt?',
            beats: [
              {
                beatId: 'b1_sync',
                shotId: 's01_sync',
                narration: 'Mặt Trăng quay đồng bộ quanh Trái Đất.',
                scientificClaim: 'Tự quay đồng bộ khớp chu kỳ quỹ đạo 27,32 ngày.',
                viewerQuestion: 'Vì sao cùng một mặt luôn hướng vào Trái Đất?',
                visualEvidence: 'Dấu mốc bề mặt quay theo góc quỹ đạo.',
                subject: 'moon-sync',
                subjectAction: 'Quay đồng bộ 180 độ theo quỹ đạo',
                hostAction: 'Thu nhỏ quan sát',
                hostPresence: 'offscreen',
                cameraIntent: 'Top-down orbital overview',
                compositionFamily: 'top-down-diagram',
                transitionMotivation: 'Cut trực diện',
                expectedViewerTakeaway: 'Mặt Trăng có tự quay',
                sourceReference: 'NASA Science',
                requiredVisualKinds: ['moon'],
                expectedRotationRule: 'synchronous',
              },
            ],
          },
        },
        shots: [
          {
            id: 's01_sync',
            durationFrames: 120,
            background: 'solar-orbit',
            character: 'tomhung-cosmic-v1',
            motion: 'orbit',
            expression: 'neutral',
            camera: 'wide',
            motionScene: {
              compositionFamily: 'top-down-diagram',
              objects: [
                {
                  id: 'moon-sync',
                  kind: 'moon',
                  isHero: true,
                  position: { x: 540, y: 540 },
                  baseRadius: 90,
                  tracks: {
                    position: [
                      { frame: 0, x: 540, y: 540 },
                      { frame: 60, x: 780, y: 780 },
                      { frame: 119, x: 540, y: 1020 },
                    ],
                    rotationDeg: [
                      { frame: 0, value: 0 },
                      { frame: 119, value: 0 },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'N05_host_occludes_primary_data',
      description: 'TomHưng đứng đè trực tiếp lên vật thể bằng chứng chính hydrothermal-vent.',
      expectedCode: SEMANTIC_QA_ERROR_CODES.CHARACTER_OCCLUDES_DATA,
      brief: {
        ...baseBrief('neg-n05-occlude'),
        motionTimeline: {
          visualExplanationPlan: {
            briefId: 'neg-n05-occlude',
            centralQuestion: 'Sinh vật đáy biển sống bằng gì?',
            beats: [
              {
                beatId: 'b1_vent',
                shotId: 's01_vent',
                narration: 'Miệng phun thủy nhiệt nuôi sống sinh vật bằng hóa tổng hợp.',
                scientificClaim: 'Hóa tổng hợp không cần ánh nắng.',
                viewerQuestion: 'Thấy gì ở đáy biển?',
                visualEvidence: 'hydrothermal-vent rõ nét.',
                subject: 'vent-hero',
                subjectAction: 'Phun khoáng chất và vi khuẩn phát sáng',
                hostAction: 'Đứng cạnh quan sát không che',
                hostPresence: 'secondary',
                cameraIntent: 'Macro insert',
                compositionFamily: 'macro-insert',
                transitionMotivation: 'Zoom xuống đáy biển',
                expectedViewerTakeaway: 'Sinh vật quanh miệng phun',
                sourceReference: 'NOAA',
                requiredVisualKinds: ['hydrothermal-vent'],
              },
            ],
          },
        },
        shots: [
          {
            id: 's01_vent',
            durationFrames: 120,
            background: 'deep-space',
            character: 'tomhung-cosmic-v1',
            motion: 'pulse-callout',
            expression: 'neutral',
            camera: 'wide',
            motionScene: {
              compositionFamily: 'macro-insert',
              objects: [
                { id: 'vent-hero', kind: 'hydrothermal-vent', isHero: true, position: { x: 540, y: 860 }, baseRadius: 150 },
                { id: 'tomhung-host', kind: 'tomhung-cosmic-v1', position: { x: 540, y: 860 }, baseRadius: 150 },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'N06_decorative_unrelated_motion',
      description: 'Beat yêu cầu giữ tĩnh để quan sát nhưng đối tượng chính tự xoay trang trí 180 độ.',
      expectedCode: SEMANTIC_QA_ERROR_CODES.DECORATIVE_UNRELATED_MOTION,
      brief: {
        ...baseBrief('neg-n06-deco-motion'),
        motionTimeline: {
          visualExplanationPlan: {
            briefId: 'neg-n06-deco-motion',
            centralQuestion: 'Kiểm tra chuyển động phù hợp ngữ nghĩa',
            beats: [
              {
                beatId: 'b1_hold',
                shotId: 's01_hold',
                narration: 'Quan sát cấu trúc tĩnh của lớp băng.',
                scientificClaim: 'Lớp băng mặt biển nằm phía trên tầng nước lỏng.',
                viewerQuestion: 'Băng nằm ở đâu?',
                visualEvidence: 'Mặt cắt đại dương đứng yên để đọc nhãn.',
                subject: 'ocean-1',
                subjectAction: 'Giữ tĩnh vật thể để quan sát mặt cắt',
                hostAction: 'Đứng yên quan sát',
                hostPresence: 'secondary',
                cameraIntent: 'Static hold inspection',
                compositionFamily: 'scientific-cutaway',
                transitionMotivation: 'Cut rõ',
                expectedViewerTakeaway: 'Băng nằm trên nước lỏng',
                sourceReference: 'NSIDC',
                requiredVisualKinds: ['ocean-cutaway'],
              },
            ],
          },
        },
        shots: [
          {
            id: 's01_hold',
            durationFrames: 120,
            background: 'deep-space',
            character: 'tomhung-cosmic-v1',
            motion: 'orbit',
            expression: 'neutral',
            camera: 'static',
            motionScene: {
              compositionFamily: 'scientific-cutaway',
              objects: [
                {
                  id: 'ocean-1',
                  kind: 'ocean-cutaway',
                  isHero: true,
                  position: { x: 540, y: 860 },
                  baseRadius: 180,
                  tracks: {
                    rotationDeg: [
                      { frame: 0, value: 0 },
                      { frame: 119, value: 180 },
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'N07_small_or_overlapping_labels',
      description: 'Nhãn khoa học fontSize=18px (<24px) và hai nhãn đè chéo lên nhau.',
      expectedCode: SEMANTIC_QA_ERROR_CODES.LABEL_TOO_SMALL_OR_OVERLAP,
      brief: {
        ...baseBrief('neg-n07-labels'),
        shots: [
          {
            id: 's01_labels',
            durationFrames: 150,
            background: 'deep-space',
            character: 'tomhung-cosmic-v1',
            motion: 'pulse-callout',
            expression: 'neutral',
            camera: 'wide',
            motionScene: {
              compositionFamily: 'fullscreen-science-viz',
              objects: [
                { id: 'sun-1', kind: 'sun', isHero: true, position: { x: 540, y: 900 }, baseRadius: 160 },
              ],
              textCues: [
                { id: 'tiny-cue', text: 'Nhãn quá nhỏ', role: 'callout', space: 'screen', x: 540, y: 260, fontSize: 18, startFrame: 0, endFrame: 140 },
                { id: 'overlap-cue', text: 'Nhãn chồng chéo', role: 'title', space: 'screen', x: 540, y: 265, fontSize: 40, startFrame: 0, endFrame: 140 },
              ],
            },
          },
        ],
      },
    },
    {
      id: 'N08_unexplained_dead_air',
      description: 'Lời thoại kết thúc trước khi kết cảnh > 1.5s mà không có intentionalHoldReason.',
      expectedCode: SEMANTIC_QA_ERROR_CODES.UNEXPLAINED_DEAD_AIR,
      forceVoEndOffsetFrames: 60,
      brief: {
        ...baseBrief('neg-n08-dead-air'),
        shots: [
          {
            id: 's01_tail',
            durationFrames: 150,
            background: 'deep-space',
            character: 'tomhung-cosmic-v1',
            motion: 'orbit',
            expression: 'neutral',
            camera: 'wide',
            motionScene: {
              compositionFamily: 'character-led-opening',
              objects: [
                { id: 'earth-tail', kind: 'earth', isHero: true, position: { x: 540, y: 800 }, baseRadius: 160 },
              ],
            },
          },
        ],
      },
    },
  ];

  const cases: NegativeTestResult[] = [];
  for (const fx of fixtures) {
    const brief = BriefSchema.parse(fx.brief);
    const storyboard = buildStoryboard(brief);
    const timeline = compileTimeline(storyboard, {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
    if (fx.forceVoEndOffsetFrames) {
      const sh = timeline.shots[0];
      const dur = Math.max(1, sh.globalEndFrame - fx.forceVoEndOffsetFrames);
      timeline.voSpans.push({
        shotId: sh.id,
        speakerId: 'narrator-vi-explainer',
        audioPath: 'audio/vo/test.wav',
        globalStartFrame: 0,
        globalEndFrame: dur,
        durationFrames: dur,
      });
    }
    const qa = runSemanticVisualQa({ brief, timeline });
    const detectedCodes = [...new Set(qa.errorCodes)];
    cases.push({
      id: fx.id,
      description: fx.description,
      expectedErrorCode: fx.expectedCode,
      detectedCodes,
      passed: detectedCodes.includes(fx.expectedCode),
      details: qa.issues.map((i) => `[${i.code}] ${i.message}`),
    });
  }

  const detectedCount = cases.filter((c) => c.passed).length;
  return {
    schemaVersion: '1.0',
    totalFixtures: fixtures.length,
    detectedCount,
    passed: detectedCount === fixtures.length,
    cases,
  };
}
