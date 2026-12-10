import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BriefSchema } from '../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { runLevel3MotionTrajectoryQa, runLevel4ScientificVisualQa, runLevel5PacingAndDirectorQa, runLevel7CreativeQaRubric } from '../src/qa/advanced-qa.ts';
import { runPhase11cMotionQaSuite } from '../src/qa/motion-negative-suite.ts';
import { auditTimelineMotionQuality } from '../src/qa/rendered-motion-qa.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

const root = process.cwd();

test('Phase 11C 15-negative and 5-positive motion QA suite detects every failure mode without false positives', () => {
  const report = runPhase11cMotionQaSuite(root);
  for (const c of report.cases) {
    assert.ok(
      c.passed,
      `${c.id} (${c.kind}) expected ${c.expectedErrorCode ?? 'PASS'} but got status=${c.status} codes=[${c.detectedCodes.join(', ')}]: ${c.details.join('; ')}`,
    );
  }
  assert.equal(report.negativePassed, 15);
  assert.equal(report.positivePassed, 5);
  assert.equal(report.passed, true);
});

test('Phase 11C Creative QA refuses 9/10 camera score on E1 100%-static-camera brief', () => {
  const e1Dir = path.join(root, 'projects/cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den');
  const briefRaw = JSON.parse(fs.readFileSync(path.join(e1Dir, 'brief.json'), 'utf8'));
  const voPath = path.join(e1Dir, 'vo.manifest.json');
  const vo = fs.existsSync(voPath) ? JSON.parse(fs.readFileSync(voPath, 'utf8')) : undefined;
  const brief = BriefSchema.parse(vo ? briefRaw : { ...briefRaw, timingSource: 'synthetic' });
  const visualRegistry = VisualRegistrySchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')));
  const audioRegistry = AudioRegistrySchema.parse(JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')));
  const sb = buildStoryboard(brief, vo);
  const tl = compileTimeline(sb, { contactExtractor: extractMotionContacts, visualRegistry, audioRegistry });

  const l3 = runLevel3MotionTrajectoryQa({ timeline: tl });
  const l4 = runLevel4ScientificVisualQa({ brief, storyboard: sb, timeline: tl, visualRegistry, audioRegistry });
  const l5 = runLevel5PacingAndDirectorQa({ brief, timeline: tl });
  const l7 = runLevel7CreativeQaRubric({ timeline: tl, level3: l3, level4: l4, level5: l5 });

  const camItem = l7.items.find((i) => i.id === 'camera-transitions');
  assert.ok(camItem, 'camera-transitions rubric item missing');
  assert.equal(l3.metrics.movingCameraShots, 0);
  assert.ok(camItem.score <= 3, `Expected static E1 camera score <= 3/10, got ${camItem.score}/10`);
  assert.equal(camItem.severity, 'P1');

  const motionAudit = auditTimelineMotionQuality(tl, { requireActiveCamera: true });
  assert.equal(motionAudit.status, 'FAIL');
});
