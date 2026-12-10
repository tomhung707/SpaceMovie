import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import { BriefSchema } from '../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import {
  classifyTextCueLayer,
  DEFAULT_PRODUCTION_VISIBILITY_POLICY,
  isTextCueVisible,
  resolveTypographyHierarchyLevel,
  shouldRenderNotToScaleLabel,
} from '../contracts/visibility.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { loadOrCreateProductionState } from '../src/production/checkpoint.ts';
import { packageProjectBundle } from '../src/production/pipeline.ts';
import { generatePublishPackage } from '../src/production/publish-package.ts';
import { runSemanticVisualQa, SEMANTIC_QA_ERROR_CODES } from '../src/qa/semantic-visual-qa.ts';
import { SourceLedgerSchema } from '../src/qa/space-explainer-qa.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';
import { getStylePack } from '../src/visual/styles/index.ts';

const srcRootUrl = new URL('../src/', import.meta.url).href;
const tsxHooks = registerHooks({
  load(url, context, nextLoad) {
    if (!url.startsWith(srcRootUrl) || !url.endsWith('.tsx')) return nextLoad(url, context);
    return {
      format: 'module',
      shortCircuit: true,
      source: ts.transpileModule(fs.readFileSync(new URL(url), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
      }).outputText,
    };
  },
});
const { CosmicMotionStage, MotionExplorerDebugContext } = await import(
  '../src/visual/motion-engine/CosmicMotionStage.tsx'
);
const { CosmicExplainerStage } = await import('../src/visual/cosmic/CosmicExplainerStage.tsx');
tsxHooks.deregister();

const root = process.cwd();
const visualRegistry = VisualRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/visual.registry.json'), 'utf8')),
);
const audioRegistry = AudioRegistrySchema.parse(
  JSON.parse(fs.readFileSync(path.join(root, 'assets/audio.registry.json'), 'utf8')),
);

function buildCleanVisualTestBrief(overrides: Partial<Record<string, unknown>> = {}) {
  return BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'clean-visual-test',
    title: 'Clean Visual Test',
    width: 1080,
    height: 1920,
    fps: 30,
    seed: 12,
    style: 'cosmic-motion-v1',
    timingSource: 'synthetic',
    captionMode: 'karaoke',
    showTitleBanner: false,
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
        briefId: 'clean-visual-test',
        centralQuestion: 'Trái Đất đứng yên trong khung?',
        beats: [
          {
            beatId: 'cv_b1',
            shotId: 's01',
            narration: 'Nhìn lớp băng và đại dương trên Trái Đất.',
            scientificClaim: 'Đại dương phủ phần lớn bề mặt Trái Đất.',
            viewerQuestion: 'Bề mặt hành tinh có gì?',
            visualEvidence: 'Trái Đất cùng nhãn khoa học.',
            subject: 'earth-1',
            subjectAction: 'Trái Đất xuất hiện giữa khung hình.',
            hostAction: 'Ẩn host.',
            hostPresence: 'offscreen',
            cameraIntent: 'Khung tĩnh quan sát Trái Đất.',
            compositionFamily: 'fullscreen-science-viz',
            transitionMotivation: 'Mở đầu.',
            expectedViewerTakeaway: 'Trái Đất xanh.',
            sourceReference: 'NASA Earth Fact Sheet',
            requiredVisualKinds: ['earth'],
          },
        ],
      },
      sharedObjects: [],
    },
    shots: [
      {
        id: 's01',
        durationFrames: 120,
        background: 'deep-space',
        character: 'tomhung-cosmic-v1',
        motion: 'orbit',
        expression: 'focused',
        camera: 'static',
        transitionIn: { type: 'cut', overlapFrames: 0 },
        dialogueText: 'Đây là Trái Đất của chúng ta.',
        caption: [
          { text: 'Đây là', startFrame: 5, endFrame: 25 },
          { text: ' Trái Đất.', startFrame: 25, endFrame: 60 },
        ],
        motionScene: {
          sceneGroupId: 'cv-s01',
          compositionFamily: 'fullscreen-science-viz',
          notToScaleLabel: 'Sơ đồ hóa tổng hợp đáy biển NOAA',
          objects: [
            {
              id: 'earth-1',
              kind: 'earth',
              isHero: true,
              position: { x: 540, y: 780 },
              baseRadius: 170,
            },
          ],
          textCues: [
            {
              id: 'cue-title',
              role: 'title',
              text: 'TRÁI ĐẤT XANH',
              x: 540,
              y: 230,
              fontSize: 54,
              startFrame: 0,
              endFrame: 110,
            },
            {
              id: 'cue-sci',
              role: 'scientific-label',
              text: 'Bán kính 6.371 km',
              x: 540,
              y: 1120,
              fontSize: 32,
              startFrame: 0,
              endFrame: 110,
            },
            {
              id: 'cue-source',
              role: 'source-attribution',
              text: 'Nguồn NASA / ESA',
              x: 540,
              y: 1240,
              fontSize: 28,
              startFrame: 0,
              endFrame: 110,
            },
            {
              id: 'cue-tech',
              role: 'technical-annotation',
              text: 'Claim CL-01 technical evidence note',
              x: 540,
              y: 1280,
              fontSize: 26,
              startFrame: 0,
              endFrame: 110,
            },
            {
              id: 'cue-debug',
              role: 'debug-overlay',
              text: 'DEBUG sceneGroupId=cv-s01',
              x: 540,
              y: 1320,
              fontSize: 24,
              startFrame: 0,
              endFrame: 110,
            },
            {
              id: 'cue-scale-disclaimer',
              role: 'scale-disclaimer',
              text: 'Sơ đồ không theo tỉ lệ',
              x: 540,
              y: 1200,
              fontSize: 28,
              startFrame: 0,
              endFrame: 110,
            },
            {
              id: 'cue-scale-note',
              role: 'scale-note',
              text: 'Không theo tỉ lệ thật',
              x: 540,
              y: 1160,
              fontSize: 28,
              startFrame: 0,
              endFrame: 110,
            },
            {
              id: 'cue-license-req',
              role: 'source-attribution',
              text: 'Credit: CC-BY License Required',
              licenseAttributionRequired: true,
              x: 540,
              y: 1360,
              fontSize: 24,
              startFrame: 0,
              endFrame: 110,
            },
          ],
        },
      },
    ],
    ...overrides,
  });
}

test('Clean Visual Standard hides source/tech/debug layers in production, keeps labels/subtitles/required license, and supports Explorer inspection', () => {
  const brief = buildCleanVisualTestBrief();
  const storyboard = buildStoryboard(brief);
  const timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  assert.equal(DEFAULT_PRODUCTION_VISIBILITY_POLICY.showScaleDisclaimerWhenRequired, false);
  assert.deepEqual(timeline.visibilityPolicy, DEFAULT_PRODUCTION_VISIBILITY_POLICY);
  assert.equal(classifyTextCueLayer({ role: 'title', text: 'TRÁI ĐẤT' }), 'title');
  assert.equal(resolveTypographyHierarchyLevel({ role: 'title' }), 1);
  assert.equal(resolveTypographyHierarchyLevel({ role: 'scientific-label' }), 2);
  assert.equal(resolveTypographyHierarchyLevel({ role: 'subtitle' }), 3);
  assert.equal(shouldRenderNotToScaleLabel('Sơ đồ hóa tổng hợp đáy biển NOAA', timeline.visibilityPolicy), false);
  assert.equal(shouldRenderNotToScaleLabel('Sơ đồ không theo tỉ lệ', timeline.visibilityPolicy), false);
  assert.equal(shouldRenderNotToScaleLabel('Không theo tỉ lệ thật', timeline.visibilityPolicy), false);
  assert.equal(shouldRenderNotToScaleLabel('Minh họa không theo tỉ lệ', timeline.visibilityPolicy), false);
  assert.equal(isTextCueVisible({ role: 'source-attribution', text: 'Nguồn NASA' }, timeline.visibilityPolicy), false);
  assert.equal(isTextCueVisible({ role: 'scale-disclaimer', text: 'Sơ đồ không theo tỉ lệ' }, timeline.visibilityPolicy), false);
  assert.equal(
    isTextCueVisible({ role: 'source-attribution', text: 'Credit', licenseAttributionRequired: true }, timeline.visibilityPolicy),
    true,
  );

  const stylePack = getStylePack('cosmic-motion-v1');
  const stageProps = {
    timeline,
    shot: timeline.shots[0],
    localFrame: 30,
    stylePack,
    visualRegistry,
    fps: timeline.fps,
    width: timeline.width,
    height: timeline.height,
  };
  const prodHtml = renderToStaticMarkup(
    React.createElement('svg', null, React.createElement(CosmicMotionStage, stageProps)),
  );
  assert.ok(!prodHtml.includes('Nguồn NASA / ESA'), 'Production render must hide source attribution');
  assert.ok(!prodHtml.includes('Sơ đồ hóa tổng hợp đáy biển NOAA'), 'Production render must hide NOAA scale-note');
  assert.ok(!prodHtml.includes('Sơ đồ không theo tỉ lệ'), 'Production render must hide scale disclaimer');
  assert.ok(!prodHtml.includes('Không theo tỉ lệ thật'), 'Production render must hide scale note');
  assert.ok(!prodHtml.includes('Claim CL-01 technical evidence note'), 'Production render must hide technical annotation');
  assert.ok(!prodHtml.includes('DEBUG sceneGroupId=cv-s01'), 'Production render must hide debug overlay');
  assert.ok(prodHtml.includes('TRÁI ĐẤT XANH'), 'Production render must keep Level 1 title');
  assert.ok(prodHtml.includes('Bán kính 6.371 km'), 'Production render must keep Level 2 scientific label');
  assert.equal(timeline.visibilityPolicy.showSubtitles, true, 'Production policy must keep Level 3 subtitles enabled');
  assert.ok(timeline.shots[0].captions.some((c) => c.text.includes('Trái Đất.')), 'Compiled shot keeps subtitles');
  assert.ok(prodHtml.includes('Credit: CC-BY License Required'), 'Mandatory license attribution must remain visible');

  const explorerHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(
        MotionExplorerDebugContext.Provider,
        { value: { sourceAttribution: true, technicalAnnotations: true, debugOverlay: true, safeZones: true } },
        React.createElement(CosmicMotionStage, stageProps),
      ),
    ),
  );
  assert.ok(explorerHtml.includes('Nguồn NASA / ESA'), 'Explorer inspection reveals source attribution');
  assert.ok(explorerHtml.includes('Sơ đồ hóa tổng hợp đáy biển NOAA'), 'Explorer reveals agency notes');
  assert.ok(explorerHtml.includes('Claim CL-01 technical evidence note'), 'Explorer reveals technical annotation');
  assert.ok(explorerHtml.includes('DEBUG sceneGroupId=cv-s01'), 'Explorer reveals debug overlay');
  assert.ok(explorerHtml.includes('data-motion-debug="safeZones"'), 'Explorer reveals safe-zone debug box');

  // Semantic Visual QA must ignore hidden source/tech/debug layers and pass cleanly on clean production brief
  const semQa = runSemanticVisualQa({ brief, timeline });
  assert.equal(semQa.status, 'PASS', JSON.stringify(semQa.issues));

  // Enabling showSourceAttribution or showScaleDisclaimerWhenRequired in production must trip CLEAN_VISUAL_VIOLATION
  const pollutedBrief = buildCleanVisualTestBrief({
    visibilityPolicy: { ...DEFAULT_PRODUCTION_VISIBILITY_POLICY, showSourceAttribution: true },
  });
  const pollutedTimeline = compileTimeline(buildStoryboard(pollutedBrief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const pollutedQa = runSemanticVisualQa({ brief: pollutedBrief, timeline: pollutedTimeline });
  assert.equal(pollutedQa.status, 'FAIL');
  assert.ok(pollutedQa.errorCodes.includes(SEMANTIC_QA_ERROR_CODES.CLEAN_VISUAL_VIOLATION));

  const scalePollutedBrief = buildCleanVisualTestBrief({
    visibilityPolicy: { ...DEFAULT_PRODUCTION_VISIBILITY_POLICY, showScaleDisclaimerWhenRequired: true },
  });
  const scalePollutedTimeline = compileTimeline(buildStoryboard(scalePollutedBrief), {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const scalePollutedQa = runSemanticVisualQa({ brief: scalePollutedBrief, timeline: scalePollutedTimeline });
  assert.equal(scalePollutedQa.status, 'FAIL');
  assert.ok(scalePollutedQa.errorCodes.includes(SEMANTIC_QA_ERROR_CODES.CLEAN_VISUAL_VIOLATION));
});

test('Legacy CosmicExplainerStage also hides notToScaleLabel in production unless opted in', () => {
  const cosmicPack = getStylePack('cosmic-explainer-v1');
  const shotWithDisclaimer = {
    ...compileTimeline(buildStoryboard(buildCleanVisualTestBrief()), {
      contactExtractor: extractMotionContacts,
      visualRegistry,
      audioRegistry,
    }).shots[0],
    cosmicScene: {
      template: 'orbit-diagram' as const,
      layout: 'full-bleed-hero' as const,
      headline: 'QUỸ ĐẠO HÀNH TINH',
      notToScaleLabel: 'Sơ đồ không theo tỉ lệ',
      claimIds: ['CL-01'],
      showGuideProbe: false,
      bodies: [
        { id: 'sun', label: 'Mặt Trời', kind: 'star' as const, color: '#F5A623', radiusPct: 24 },
        { id: 'earth', label: 'Trái Đất', kind: 'planet' as const, color: '#4CC9F0', radiusPct: 12, orbitPct: 48 },
      ],
    },
  };
  const hiddenHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(CosmicExplainerStage, {
        shot: shotWithDisclaimer,
        localFrame: 30,
        fps: 30,
        width: 1080,
        height: 1920,
        stylePack: cosmicPack,
      }),
    ),
  );
  assert.ok(!hiddenHtml.includes('Sơ đồ không theo tỉ lệ'));

  const optedInHtml = renderToStaticMarkup(
    React.createElement(
      'svg',
      null,
      React.createElement(CosmicExplainerStage, {
        shot: shotWithDisclaimer,
        localFrame: 30,
        fps: 30,
        width: 1080,
        height: 1920,
        stylePack: cosmicPack,
        timeline: {
          visibilityPolicy: { ...DEFAULT_PRODUCTION_VISIBILITY_POLICY, showScaleDisclaimerWhenRequired: true },
        } as never,
      }),
    ),
  );
  assert.ok(optedInHtml.includes('Sơ đồ không theo tỉ lệ'));
});

test('packageProjectBundle lite mode omits heavy MP4/WAV media and keeps ZIP lightweight', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clean-visual-lite-'));
  try {
    const outZip = path.join(tmp, 'lite-review.zip');
    const res = packageProjectBundle({
      root,
      projectDir: 'projects/cosmic-earth-stop-spin',
      zipPath: outZip,
      phase: 'test-lite',
      lite: true,
    });
    assert.ok(res.zipBytes > 0 && res.zipBytes < 5 * 1024 * 1024);
    assert.equal(res.entries.some((e) => /\.(mp4|wav)$/i.test(e.name)), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Publishing package preserves complete source-credits and ledgers off-screen', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clean-visual-pub-'));
  try {
    const projectDir = path.join(dir, 'project');
    const outDir = path.join(dir, 'out');
    fs.mkdirSync(projectDir, { recursive: true });
    fs.mkdirSync(outDir, { recursive: true });

    const brief = buildCleanVisualTestBrief();
    const sourceLedger = SourceLedgerSchema.parse({
      schemaVersion: '1.0',
      projectId: brief.id,
      verifiedAt: '2026-12-10',
      sources: [
        {
          id: 'SRC-NOAA',
          publisher: 'NOAA Ocean Exploration',
          title: 'Hydrothermal Vents',
          url: 'https://oceanexplorer.noaa.gov/facts/hydrothermal-vents.html',
          httpStatus: 200,
          factsSupported: ['Deep-sea vent chemosynthesis'],
        },
      ],
    });
    fs.writeFileSync(path.join(projectDir, 'source-ledger.json'), JSON.stringify(sourceLedger, null, 2));
    fs.writeFileSync(path.join(outDir, 'subtitles.srt'), '1\n00:00:00,100 --> 00:00:02,000\nĐây là Trái Đất.\n');

    const state = loadOrCreateProductionState(projectDir, brief.id);
    const { packageDir, metadata } = generatePublishPackage({
      root: dir,
      projectDir,
      outDir,
      brief,
      sourceLedger,
      visualRegistry,
      audioRegistry,
      durationSec: 4,
      productionState: state,
    });

    assert.equal(metadata.autoUpload, false);
    const creditsMd = fs.readFileSync(path.join(packageDir, 'source-credits.md'), 'utf8');
    const descTxt = fs.readFileSync(path.join(packageDir, 'description.txt'), 'utf8');
    const titlesJson = JSON.parse(fs.readFileSync(path.join(packageDir, 'titles.json'), 'utf8'));
    assert.ok(creditsMd.includes('https://oceanexplorer.noaa.gov/facts/hydrothermal-vents.html'));
    assert.ok(descTxt.includes('NOAA Ocean Exploration'));
    assert.equal(titlesJson.suggestions.length, 3);
    assert.ok(fs.existsSync(path.join(projectDir, 'source-ledger.json')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Phase 10D benchmarks D1, D2, D3 retain Semantic Visual PASS under Clean Visual Standard', () => {
  for (const id of ['cosmic-d1-earth-marble', 'cosmic-d2-sun-vanish', 'cosmic-d3-moon-tidal-lock']) {
    const brief = BriefSchema.parse(
      JSON.parse(fs.readFileSync(path.join(root, 'projects', id, 'brief.json'), 'utf8')),
    );
    const timeline = JSON.parse(fs.readFileSync(path.join(root, 'projects', id, 'timeline.json'), 'utf8'));
    const report = runSemanticVisualQa({ brief, timeline });
    assert.equal(report.status, 'PASS', `${id} failed after Clean Visual update: ${JSON.stringify(report.issues)}`);
  }
});
