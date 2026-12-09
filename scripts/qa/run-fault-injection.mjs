import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { runAllFaultInjectionFixtures } from '../../src/qa/fault-injection.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';

const root = process.cwd();
const outDir = path.join(root, 'out/phase10c-qa');
const shotDir = path.join(outDir, 'fault-screenshots');
fs.mkdirSync(shotDir, { recursive: true });

const report = runAllFaultInjectionFixtures(root);
fs.writeFileSync(path.join(outDir, 'fault-injection-report.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

// Also compile & run Chrome screenshot capture for key visual faults (F01, F02, F03, F07)
const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
);
const audioRegistry = AudioRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
);

function makeVisualFaultTimeline(id, mutate) {
  const brief = BriefSchema.parse({
    schemaVersion: '2.0',
    id,
    title: `Visual Fault ${id}`,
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
        durationFrames: 60,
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
              tomhungStates: [{ frame: 0, facing: 'front', emotion: 'neutral', motion: 'present' }],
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
              id: 'fault-cue',
              text: 'MẪU LỖI KIỂM THỬ',
              role: 'title',
              space: 'screen',
              x: 540,
              y: 260,
              fontSize: 48,
              startFrame: 0,
              endFrame: 55,
            },
          ],
          beats: [{ id: 'b1', startFrame: 0, endFrame: 60, label: 'Fault beat' }],
          motionEvents: [],
        },
      },
    ],
  });
  mutate(brief);
  return compileTimeline(buildStoryboard(brief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
}

const visualFaultSpecs = [
  {
    id: 'F01_text_clipping',
    tl: makeVisualFaultTimeline('f01-clip', (b) => {
      b.shots[0].motionScene.textCues[0].x = 1040;
      b.shots[0].motionScene.textCues[0].y = 1600;
    }),
  },
  {
    id: 'F03_char_occludes_data',
    tl: makeVisualFaultTimeline('f03-occlude', (b) => {
      b.shots[0].motionScene.objects[0].position = { x: 540, y: 270 };
      b.shots[0].motionScene.objects[0].baseRadius = 175;
    }),
  },
  {
    id: 'F07_camera_lost_hero',
    tl: makeVisualFaultTimeline('f07-lost-hero', (b) => {
      b.shots[0].motionScene.cameraTrack[0].x = 2600;
      b.shots[0].motionScene.cameraTrack[0].y = 2600;
    }),
  },
];

const screenshotsSummary = [];
for (const spec of visualFaultSpecs) {
  const tlPath = path.join(shotDir, `${spec.id}.timeline.json`);
  const repPath = path.join(shotDir, `${spec.id}.qa.json`);
  const capDir = path.join(shotDir, spec.id);
  fs.writeFileSync(tlPath, `${JSON.stringify(spec.tl, null, 2)}\n`, 'utf8');
  execFileSync(
    'node',
    ['scripts/qa/run-advanced-visual-qa.mjs', tlPath, repPath, '--step-frames=10', `--capture-dir=${capDir}`, '--no-fail-exit'],
    { stdio: 'pipe', encoding: 'utf8' },
  );
  const qa = JSON.parse(fs.readFileSync(repPath, 'utf8'));
  const pngs = fs.readdirSync(capDir).filter((f) => f.endsWith('.png'));
  screenshotsSummary.push({
    faultId: spec.id,
    chromeStatus: qa.status,
    chromeErrorCodes: qa.errorCodes,
    screenshots: pngs.map((f) => path.relative(root, path.join(capDir, f)).replace(/\\/g, '/')),
  });
}

// Run F02 check directly on Phase 10B Canary timeline (contradiction proof!)
const canaryTlPath = path.join(root, 'projects/cosmic-motion-canary/timeline.json');
if (fs.existsSync(canaryTlPath)) {
  const f02Cap = path.join(shotDir, 'F02_canary_short_dwell');
  const f02Rep = path.join(shotDir, 'F02_canary_short_dwell.qa.json');
  execFileSync(
    'node',
    ['scripts/qa/run-advanced-visual-qa.mjs', canaryTlPath, f02Rep, '--step-frames=6', `--capture-dir=${f02Cap}`, '--no-fail-exit'],
    { stdio: 'pipe', encoding: 'utf8' },
  );
  const qa = JSON.parse(fs.readFileSync(f02Rep, 'utf8'));
  const pngs = fs.readdirSync(f02Cap).filter((f) => f.endsWith('.png'));
  screenshotsSummary.push({
    faultId: 'F02_canary_short_dwell',
    chromeStatus: qa.status,
    chromeErrorCodes: qa.errorCodes,
    screenshots: pngs.map((f) => path.relative(root, path.join(f02Cap, f)).replace(/\\/g, '/')),
  });
}

fs.writeFileSync(
  path.join(outDir, 'fault-screenshots-summary.json'),
  `${JSON.stringify(screenshotsSummary, null, 2)}\n`,
  'utf8',
);

console.log(
  JSON.stringify(
    {
      totalFixtures: report.totalFixtures,
      detectedCount: report.detectedCount,
      passed: report.passed,
      visualFaultProofs: screenshotsSummary,
    },
    null,
    2,
  ),
);
if (!report.passed) process.exit(1);
