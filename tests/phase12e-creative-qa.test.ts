import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BriefSchema } from '../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { runCreativeQa } from '../src/qa/creative-qa.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(process.cwd(), 'assets/visual.registry.json'), 'utf8')),
);
const audioRegistry = AudioRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(process.cwd(), 'assets/audio.registry.json'), 'utf8')),
);

const CAPTION = {
  fontFamily: 'Segoe UI, Arial, sans-serif',
  fontSize: 54,
  color: '#FFF6E8',
  highlight: '#FFD42A',
  outline: '#061821',
  outlineWidth: 8,
};

test('runCreativeQa detects chart mismatch, optical-inset z-order, viewport clip, and infographic regression', () => {
  const brief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'test-creative-qa-defects',
    title: 'Test defects',
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 11,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    caption: CAPTION,
    shots: [
      {
        id: 's01',
        durationFrames: 90,
        narrativePurpose: 'Hook',
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'focused',
        camera: 'push',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        dialogueText: 'Sao Thổ nhẹ hơn nước',
        motionScene: {
          compositionFamily: 'fullscreen-science-viz',
          objects: [
            { id: 'clock-edge', kind: 'clock-dial', position: { x: 1010, y: 600 }, baseRadius: 110, isHero: true },
            { id: 'moon-a', kind: 'moon', position: { x: 540, y: 860 }, baseRadius: 150 },
            { id: 'inset-a', kind: 'optical-inset', position: { x: 540, y: 860 }, baseRadius: 210 },
            {
              id: 'bad-bars',
              kind: 'diagram-graph',
              position: { x: 540, y: 900 },
              baseRadius: 240,
              metadata: {
                diagramKind: 'line-graph',
                bars: [{ label: 'Sao Thổ', value: 0.687 }],
              },
            },
          ],
          textCues: [
            {
              id: 'fake-density',
              text: '0,687',
              eyebrow: 'MẬT ĐỘ SAO THỔ',
              unitText: 'g/cm³',
              layoutPreset: 'rolling-counter',
              x: 110,
              y: 280,
              startFrame: 0,
              endFrame: 90,
              metric: { from: 5.51, to: 0.687, decimals: 3 },
            },
          ],
        },
      },
    ],
  });

  const sb = buildStoryboard(brief);
  const timeline = compileTimeline(sb, { visualRegistry, audioRegistry, contactExtractor: extractMotionContacts });
  const report = runCreativeQa({
    brief,
    timeline,
    comprehensionQuestions: [
      { id: 'q1', question: 'Mật độ Sao Thổ?', expectedAnswer: '0,687', evidenceShotId: 's01' },
    ],
  });

  assert.equal(report.status, 'FAIL');
  assert.ok(report.issues.some((i) => i.id.startsWith('sem-chart-mismatch')));
  assert.ok(report.issues.some((i) => i.id.startsWith('sem-inset-zorder')));
  assert.ok(report.issues.some((i) => i.id.startsWith('comp-clip')));
  assert.equal(report.semanticVisual.constantCounterWarnings, 1);
  assert.equal(report.comprehension.method, 'simulated-non-human');
  assert.equal(report.comprehension.humanTested, false);
});

test('runCreativeQa passes cleanly on cinematic dark-space scene with bar-chart and horizon-sphere', () => {
  const brief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'test-creative-qa-clean',
    title: 'Clean scene',
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 12,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    caption: CAPTION,
    shots: [
      {
        id: 's01',
        durationFrames: 90,
        narrativePurpose: 'Hook',
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'focused',
        camera: 'push',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        dialogueText: 'Vũ trụ quan sát được 93 tỷ năm ánh sáng',
        motionScene: {
          compositionFamily: 'character-led-opening',
          theme: { edgeShadeOpacity: 0.85, nebulaOpacity: 0.25 },
          objects: [
            { id: 'earth-big', kind: 'earth', position: { x: 760, y: 1200 }, baseRadius: 380, isHero: true },
            {
              id: 'tomhung',
              kind: 'tomhung-cosmic-v1',
              position: { x: 260, y: 1080 },
              baseRadius: 120,
              tomhungStates: [{ frame: 0, facing: 'three-quarter-right', emotion: 'curious', motion: 'point-right', gestureTargetObjectId: 'earth-big' }],
            },
          ],
          textCues: [{ id: 't1', text: '93', unitText: 'TỶ NĂM ÁNH SÁNG', layoutPreset: 'editorial-metric', x: 110, y: 260, startFrame: 0, endFrame: 90 }],
        },
      },
      {
        id: 's02',
        durationFrames: 90,
        narrativePurpose: 'Payoff',
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'pulse-callout',
        expression: 'focused',
        camera: 'pull',
        transitionIn: { type: 'camera-zoom', overlapFrames: 8 },
        dialogueText: 'Chân trời vũ trụ và mật độ',
        motionScene: {
          compositionFamily: 'fullscreen-science-viz',
          theme: { edgeShadeOpacity: 0.85, nebulaOpacity: 0.25 },
          objects: [
            { id: 'horizon', kind: 'orbit-ring', variant: 'horizon-sphere', position: { x: 540, y: 920 }, baseRadius: 340, isHero: true },
            {
              id: 'bars-ok',
              kind: 'diagram-graph',
              position: { x: 540, y: 920 },
              baseRadius: 240,
              metadata: {
                diagramKind: 'bar-chart',
                chartUnit: 'g/cm³',
                bars: [{ label: 'Sao Thổ', value: 0.687, display: '0,687' }],
              },
            },
          ],
        },
      },
    ],
  });

  const sb = buildStoryboard(brief);
  const timeline = compileTimeline(sb, { visualRegistry, audioRegistry, contactExtractor: extractMotionContacts });
  const report = runCreativeQa({ brief, timeline });
  assert.equal(report.status, 'PASS');
  assert.equal(report.creativeRegressionDetected, false);
  assert.equal(report.composition.darkSpaceContrastReady, true);
  assert.equal(report.composition.viewportClipRisks.length, 0);
});
