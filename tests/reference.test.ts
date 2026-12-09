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
