import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ReaVideoSummarySchema, StyleDnaSchema } from '../contracts/reference.schema.ts';
import { StylePackSchema } from '../contracts/style.schema.ts';
import { analyzeReferenceVideo } from '../src/reference/analyzer.ts';
import { extractStyleDna } from '../src/reference/style-dna-extractor.ts';
import { generateStyleSkillArtifacts } from '../src/reference/style-skill-generator.ts';

const demoMp4 = path.resolve(process.cwd(), 'out/demo-preview.mp4');

test('Reference Analyzer runs offline, caches by video/version hash, and separates test origin', () => {
  assert.equal(fs.existsSync(demoMp4), true, 'out/demo-preview.mp4 must exist from Phase 0');
  const tmpCache = fs.mkdtempSync(path.join(os.tmpdir(), 'ref-cache-'));

  const first = analyzeReferenceVideo({
    videoPath: 'out/demo-preview.mp4',
    dataOrigin: 'self-rendered-demo-test',
    cacheDir: tmpCache,
    engine: 'ffmpeg',
  });
  assert.equal(first.cacheHit, false);
  assert.equal(first.analysis.dataOrigin, 'self-rendered-demo-test');
  assert.equal(ReaVideoSummarySchema.safeParse(first.analysis.summary).success, true);

  const second = analyzeReferenceVideo({
    videoPath: 'out/demo-preview.mp4',
    dataOrigin: 'self-rendered-demo-test',
    cacheDir: tmpCache,
    engine: 'ffmpeg',
  });
  assert.equal(second.cacheHit, true);
  assert.equal(second.dependencyHash, first.dependencyHash);

  // Changing dataOrigin invalidates dependency hash cleanly
  const externalOrigin = analyzeReferenceVideo({
    videoPath: 'out/demo-preview.mp4',
    dataOrigin: 'external-reference',
    cacheDir: tmpCache,
    engine: 'ffmpeg',
  });
  assert.equal(externalOrigin.cacheHit, false);
  assert.notEqual(externalOrigin.dependencyHash, first.dependencyHash);

  fs.rmSync(tmpCache, { recursive: true, force: true });
});

test('Style DNA Extractor populates all 7 pillars and generates Codex/Antigravity StylePack + SKILL.md', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ref-skill-'));
  const cacheDir = path.join(tmpRoot, 'cache');
  const outDir = path.join(tmpRoot, 'skill-out');

  const res = analyzeReferenceVideo({
    videoPath: 'out/demo-preview.mp4',
    dataOrigin: 'self-rendered-demo-test',
    cacheDir,
    engine: 'ffmpeg',
  });

  const dna = extractStyleDna([res.analysis], {
    dnaId: 'demo-study-dna',
    targetDimension: '2d',
  });
  assert.equal(StyleDnaSchema.safeParse(dna.coreDna).success, true);
  assert.equal(dna.coreDna.auditStatus, 'unverified');
  assert.equal(dna.coreDna.ipCleared, false);
  assert.equal(dna.coreDna.licenseAuditPassed, false);
  assert.equal(dna.dataOrigin, 'self-rendered-demo-test');
  for (const pillar of [
    dna.characterDna,
    dna.backgroundDna,
    dna.colorPaletteDna,
    dna.motionDna,
    dna.cameraGrammarDna,
    dna.captionRulesDna,
    dna.soundDesignDna,
  ]) {
    assert.ok(pillar.confidence >= 0 && pillar.confidence <= 1);
    assert.ok(pillar.evidence.length >= 1);
  }

  const artifacts = generateStyleSkillArtifacts(dna, {
    styleId: 'demo-study-v1',
    styleName: 'Demo Study V1',
    outDir,
  });

  assert.equal(StylePackSchema.safeParse(artifacts.stylePack).success, true);
  assert.equal(artifacts.stylePack.version, '0.1.0-test');
  const skillText = fs.readFileSync(artifacts.skillMdPath, 'utf8');
  assert.match(skillText, /^---\r?\nname: demo-study-v1/);
  assert.match(skillText, /TEST DATA NOTICE/);
  assert.equal(fs.existsSync(artifacts.licenseAuditPath), true);

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});

test('Science Explainer Style DNA builds 10 pillars, multi-reference consensus, and motion/pacing reports', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ref-sci-'));
  const cacheDir = path.join(tmpRoot, 'cache');
  const outDir = path.join(tmpRoot, 'cosmic-out');

  const demoAnalysis = analyzeReferenceVideo({
    videoPath: 'out/demo-preview.mp4',
    dataOrigin: 'self-rendered-demo-test',
    cacheDir,
    engine: 'ffmpeg',
  }).analysis;

  // Synthetic second reference variant with distinct sha256/dimensions to test multi-reference synthesis
  const secondRef = structuredClone(demoAnalysis);
  secondRef.summary.video.id = 'second-science-study';
  secondRef.summary.video.sha256 = 'b'.repeat(64);
  secondRef.videoWidth = 1920;
  secondRef.videoHeight = 1080;
  secondRef.audioMetrics.tempoBpm = 104;
  secondRef.paletteSamples = ['#0E1438', '#182254', '#F5A623', '#4CC9F0', '#FFF6E8'];

  const dna = extractStyleDna([demoAnalysis, secondRef], {
    dnaId: 'cosmic-multi-test',
    targetDimension: '2d',
    genre: 'science-explainer',
    visualSemanticReview: [
      {
        pillar: 'scaleVisualization',
        observation: 'Inspected frames show numeric callouts anchored to geometric ratio bars.',
        principle: 'Pair astronomical numbers with geometric scale rulers.',
        frameTimestampsSec: [4.5, 16.0],
      },
    ],
  });

  assert.ok(dna.scienceExplainerDna, 'scienceExplainerDna must be populated');
  const pillars = Object.values(dna.scienceExplainerDna);
  assert.equal(pillars.length, 10);
  assert.equal(dna.scienceExplainerDna.scaleVisualization.evidenceTier, 'visual-semantic-review');
  assert.equal(dna.multiReferenceSynthesis?.synthesisStatus, 'multi-reference-consensus');
  assert.equal(dna.multiReferenceSynthesis?.sourceCount, 2);
  assert.ok((dna.multiReferenceSynthesis?.sharedTraits.length ?? 0) >= 1);
  assert.equal(dna.multiReferenceSynthesis?.videoSpecificTraits.length, 2);

  const artifacts = generateStyleSkillArtifacts(dna, {
    styleId: 'cosmic-test-v1',
    styleName: 'Cosmic Test V1',
    outDir,
    analyses: [demoAnalysis, secondRef],
    renderer: 'svg-cosmic',
  });
  assert.equal(artifacts.stylePack.renderer, 'svg-cosmic');
  assert.ok(artifacts.motionPatternsPath && fs.existsSync(artifacts.motionPatternsPath));
  assert.ok(artifacts.pacingProfilePath && fs.existsSync(artifacts.pacingProfilePath));

  fs.rmSync(tmpRoot, { recursive: true, force: true });
});
