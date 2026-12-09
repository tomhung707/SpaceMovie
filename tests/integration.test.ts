import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AudioRegistrySchema,
  BriefSchema,
  CompiledTimelineSchema,
  VisualRegistrySchema,
  VoManifestSchema,
} from '../contracts/index.ts';
import { generateProductionBrief } from '../src/brief/brief-generator.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { runProjectQa } from '../src/qa/qa-runner.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';
import { getStylePack, listStylePacks } from '../src/visual/styles/index.ts';

function readJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

const visualRegistry = VisualRegistrySchema.parse(readJson('assets/visual.registry.json'));
const audioRegistry = AudioRegistrySchema.parse(readJson('assets/audio.registry.json'));

test('Gate 3: two unrelated 60s shorts in same integrated style compile and pass QA without runtime edits', () => {
  assert.equal(listStylePacks().length, 4);
  assert.equal(getStylePack('paper-cutout-v1').dimension, '2.5d');
  assert.equal(getStylePack('cosmic-explainer-v1').renderer, 'svg-cosmic');

  const shortAInput = {
    schemaVersion: '1.0',
    id: 'short-a-garden-walk',
    title: 'ĐI BỘ MỖI SÁNG',
    targetDurationSec: 60,
    style: 'paper-cutout-v1',
    seed: 11,
    speakingRateWps: 2.5,
    scenes: [
      {
        id: 's01',
        narration: 'Buổi sáng ngoài vườn luôn mang lại cảm giác rất bình yên và tỉnh táo cho cả ngày mới.',
        background: 'garden',
        character: 'lan',
        motion: 'talk',
        expression: 'happy',
        camera: 'push',
        transitionIn: { type: 'cut', overlapFrames: 0 },
      },
      {
        id: 's02',
        narration: 'Chỉ cần mười phút bước đều quanh lối nhỏ trước khi vào bàn làm việc bận rộn.',
        background: 'street',
        character: 'lan',
        motion: 'walk',
        expression: 'focused',
        camera: 'static',
        transitionIn: { type: 'fade', overlapFrames: 12 },
      },
      {
        id: 's03',
        narration: 'Nhịp thở ổn định giúp bạn tập trung hơn hẳn khi quay lại với công việc quan trọng.',
        background: 'desk',
        character: 'lan',
        motion: 'celebrate',
        expression: 'happy',
        camera: 'pull',
        transitionIn: { type: 'slide', overlapFrames: 12 },
      },
    ],
  };

  const shortBInput = {
    schemaVersion: '1.0',
    id: 'short-b-focus-sprint',
    title: 'HAI MƯƠI LĂM PHÚT TẬP TRUNG',
    targetDurationSec: 60,
    style: 'paper-cutout-v1',
    seed: 29,
    speakingRateWps: 2.5,
    scenes: [
      {
        id: 's01',
        narration: 'Điện thoại rung liên tục khiến bạn mất nửa giờ chỉ để quay lại dòng suy nghĩ cũ.',
        background: 'room',
        character: 'bao',
        motion: 'think',
        expression: 'worried',
        camera: 'static',
        transitionIn: { type: 'cut', overlapFrames: 0 },
      },
      {
        id: 's02',
        narration: 'Thử úp màn hình xuống bàn và đặt đồng hồ đúng hai mươi lăm phút không ngắt quãng.',
        background: 'desk',
        character: 'bao',
        motion: 'talk',
        expression: 'focused',
        camera: 'push',
        transitionIn: { type: 'fade', overlapFrames: 10 },
      },
      {
        id: 's03',
        narration: 'Khi chuông reo lên, bạn sẽ bất ngờ với phần việc mình vừa hoàn thành gọn gàng.',
        background: 'garden',
        character: 'bao',
        motion: 'celebrate',
        expression: 'surprised',
        camera: 'static',
        transitionIn: { type: 'wipe', overlapFrames: 10 },
      },
    ],
  };

  for (const rawInput of [shortAInput, shortBInput]) {
    const gen = generateProductionBrief(rawInput, { visualRegistry, audioRegistry });
    assert.equal(gen.assetReport.ok, true);
    assert.ok(gen.estimatedDurationSec >= 58 && gen.estimatedDurationSec <= 62);

    const tl = compileTimeline(gen.storyboard, {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    });
    assert.equal(CompiledTimelineSchema.safeParse(tl).success, true);

    const qa = runProjectQa({
      brief: gen.brief,
      storyboard: gen.storyboard,
      timeline: tl,
      visualRegistry,
      audioRegistry,
    });
    assert.equal(qa.overallStatus, 'PASS_WITH_WARNINGS');
    assert.equal(qa.checks.some((c) => c.status === 'fail'), false);
  }
});

test('Phase 2: aligned-vo VoManifest + integrated visual motions pass QA with PASS (zero warnings)', () => {
  const demoBrief = BriefSchema.parse(readJson('projects/demo/brief.json'));
  const voManifest = VoManifestSchema.parse(
    readJson('fixtures/audio/demo-vo-manifest.fixture.json'),
  );
  const voBrief = structuredClone(demoBrief);
  voBrief.timingSource = 'aligned-vo';
  for (const shot of voBrief.shots) {
    shot.caption = [];
    shot.events = [];
  }

  const storyboard = buildStoryboard(voBrief, voManifest);
  const timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const qa = runProjectQa({
    brief: voBrief,
    storyboard,
    timeline,
    visualRegistry,
    audioRegistry,
  });

  assert.equal(qa.overallStatus, 'PASS');
  assert.equal(qa.timingSource, 'aligned-vo');
  assert.equal(timeline.voSpans.length, 3);
  assert.ok(timeline.sfxCues.length >= 2);
});
