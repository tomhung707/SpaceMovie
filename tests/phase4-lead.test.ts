import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import audioRegistryJson from '../assets/audio.registry.json' with { type: 'json' };
import visualRegistryJson from '../assets/visual.registry.json' with { type: 'json' };
import type { VoManifest } from '../contracts/audio.schema.ts';
import type { LongformFilm } from '../contracts/longform.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../contracts/registry.schema.ts';
import type { StoryBible } from '../contracts/story-bible.schema.ts';
import { resolveProjectAssets } from '../src/brief/asset-resolver.ts';
import { lowerLongformToBrief } from '../src/brief/longform-generator.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { runCinematicQaReport } from '../src/qa/qa-runner.ts';
import {
  isSegmentCacheValid,
  planRenderSegments,
  saveRenderManifestAtomic,
} from '../src/render/segment-renderer.ts';
import { buildProductionTelemetry } from '../src/telemetry/telemetry.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);
const audioRegistry = AudioRegistrySchema.parse(audioRegistryJson);

function makeSampleBible(): StoryBible {
  return {
    schemaVersion: '1.0',
    filmId: 'pilot-test',
    title: 'Test Film',
    genre: 'Mystery',
    synopsis: 'A traveler enters a quiet street.',
    worldRules: ['Lanterns go out after midnight'],
    characterIdentities: [
      {
        id: 'minh',
        displayName: 'Minh',
        archetype: 'traveler',
        role: 'Protagonist',
        personality: 'Curious',
        visualNotes: 'Blue tunic',
        voiceId: 'Hải Đăng',
      },
    ],
    locations: [
      {
        id: 'street-loc',
        backgroundId: 'street',
        name: 'Street',
        description: 'Quiet lane',
        defaultLighting: 'night',
        recurringProps: [],
      },
    ],
    artDirection: {
      stylePackId: 'stickman-original-v1',
      cameraPhilosophy: 'Grounded framing',
      pixelGrammar: 'Sharp sprites',
    },
    colorScript: [
      {
        chapterId: 'ch1',
        dominantHex: '#1B263B',
        accentHex: '#F4A261',
        lightingMood: 'night',
        emotionalTone: 'mysterious',
      },
    ],
    narrativeArcs: ['Arrival -> Discovery'],
    emotionalBeats: ['Curiosity'],
    continuityRules: ['Keep coat on'],
    audioMotifs: {
      narratorVoiceId: 'Hải Đăng',
      leitmotifs: ['low drone'],
      silenceUsageRule: 'Use silent pauses for tension',
    },
  };
}

function makeSampleFilm(): LongformFilm {
  return {
    schemaVersion: '1.0',
    id: 'pilot-test',
    title: 'Test 16:9 Silent + Spoken Film',
    storyBibleRef: 'story-bible.json',
    width: 1920,
    height: 1080,
    fps: 30,
    seed: 101,
    style: 'stickman-original-v1',
    timingSource: 'aligned-vo',
    captionMode: 'cinematic',
    qualityProfile: 'preview',
    caption: {
      fontFamily: 'Arial',
      fontSize: 40,
      color: '#FFFFFF',
      highlight: '#F4A261',
      outline: '#10141C',
      outlineWidth: 3,
      safeZone: 'landscape-16x9',
      maxLines: 2,
    },
    chapters: [
      {
        id: 'ch1',
        title: 'Arrival',
        summary: 'Opening chapter',
        scenes: [
          {
            id: 'sc1',
            title: 'Opening street',
            locationId: 'street-loc',
            shots: [
              {
                id: 's01',
                narrativePurpose: 'Establish quiet mood silently',
                beats: [{ id: 'b1', description: 'Hold on night street', emotion: 'eerie' }],
                background: 'street',
                character: 'minh',
                motion: 'idle',
                expression: 'neutral',
                camera: 'wide',
                lighting: 'night',
                vfx: ['fog'],
                transitionIn: { type: 'cut', overlapFrames: 0 },
                silent: true,
                padStartFrames: 0,
                padEndFrames: 0,
                durationConstraints: { minFrames: 45, targetFrames: 60 },
                entryState: 'standing',
                exitState: 'listening',
                continuityRequirements: [],
              },
              {
                id: 's02',
                narrativePurpose: 'Narration begins',
                beats: [{ id: 'b2', description: 'Narrator speaks', emotion: 'tense' }],
                background: 'street',
                character: 'minh',
                motion: 'walk',
                expression: 'focused',
                camera: 'medium',
                lighting: 'lantern',
                vfx: [],
                transitionIn: { type: 'fade', overlapFrames: 12 },
                silent: false,
                dialogueText: 'Đêm đã muộn rồi.',
                padStartFrames: 3,
                padEndFrames: 6,
                durationConstraints: { minFrames: 30 },
                entryState: 'listening',
                exitState: 'walking',
                continuityRequirements: [],
              },
            ],
          },
        ],
      },
      {
        id: 'ch2',
        title: 'Echo',
        summary: 'Second chapter',
        scenes: [
          {
            id: 'sc2',
            title: 'Pause',
            locationId: 'street-loc',
            shots: [
              {
                id: 's03',
                narrativePurpose: 'Final beat',
                beats: [{ id: 'b3', description: 'Sudden reveal', emotion: 'shock' }],
                background: 'street',
                character: 'minh',
                motion: 'celebrate',
                expression: 'happy',
                camera: 'close-up',
                lighting: 'moonlight',
                vfx: [],
                transitionIn: { type: 'cut', overlapFrames: 0 },
                silent: true,
                padStartFrames: 0,
                padEndFrames: 0,
                durationConstraints: { targetFrames: 45 },
                entryState: 'walking',
                exitState: 'stopped',
                continuityRequirements: [],
              },
            ],
          },
        ],
      },
    ],
  };
}

test('Phase 4: hierarchical film lowers to 16:9 Brief, handles silent shots in aligned-vo, and separates human approval', () => {
  const brief = lowerLongformToBrief(makeSampleFilm(), makeSampleBible());
  assert.equal(brief.width, 1920);
  assert.equal(brief.height, 1080);

  const voManifest: VoManifest = {
    schemaVersion: '2.0',
    briefId: brief.id,
    timingSource: 'aligned-vo',
    audioHash: 'a'.repeat(64),
    utterances: [
      {
        shotId: 's02',
        text: 'Đêm đã muộn rồi.',
        normalizedText: 'Đêm đã muộn rồi.',
        voiceId: 'Hải Đăng',
        model: 'vieneu-turbo-v3',
        paramsHash: 'b'.repeat(64),
        audioPath: 'audio/test/s02.wav',
        durationMs: 1200,
        sampleRate: 48000,
        timingSource: 'aligned-vo',
        captions: [
          { text: 'Đêm', startMs: 0, endMs: 400, timestampMs: 200, confidence: 0.9 },
          { text: 'muộn', startMs: 450, endMs: 1100, timestampMs: 750, confidence: 0.9 },
        ],
      },
    ],
  };

  const sb = buildStoryboard(brief, voManifest);
  assert.equal(sb.shots[0].durationSource, 'brief-manual');
  assert.equal(sb.shots[1].durationSource, 'audio-vo');

  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  assert.equal(tl.width, 1920);
  assert.equal(tl.voSpans.length, 1);

  const qa = runCinematicQaReport({
    brief,
    storyboard: sb,
    timeline: tl,
    visualRegistry,
    audioRegistry,
  });
  assert.equal(qa.automatedChecks.overallStatus, 'PASS');
  assert.equal(qa.humanApproval.status, 'pending');
  assert.equal(qa.aiAssistedReview.rubric.length, 12);
});

test('Phase 4: render segment planner keeps overlap transitions intact and invalidates strictly per changed segment', () => {
  const brief = lowerLongformToBrief(makeSampleFilm(), makeSampleBible());
  const filmCopy = makeSampleFilm();
  filmCopy.chapters[0].scenes[0].shots[1].silent = true;
  filmCopy.chapters[0].scenes[0].shots[1].dialogueText = undefined;
  filmCopy.chapters[0].scenes[0].shots[1].durationConstraints = { targetFrames: 50 };

  const briefA = lowerLongformToBrief(filmCopy, makeSampleBible());
  briefA.timingSource = 'synthetic';
  briefA.shots.forEach((s) => {
    s.durationFrames = 50;
  });

  const sbA = buildStoryboard(briefA);
  const tlA = compileTimeline(sbA, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  const segsA = planRenderSegments(tlA, {
    visualRegistry,
    qualityProfile: 'preview',
  });
  // s01 + s02 share a 12-frame fade overlap -> MUST be grouped together in segment 1; ch2 s03 is segment 2
  assert.equal(segsA.length, 2);
  assert.deepEqual(segsA[0].shotIds, ['s01', 's02']);
  assert.deepEqual(segsA[1].shotIds, ['s03']);

  // Mutate only s03 (chapter 2) -> chapter 1 segment hash MUST remain identical!
  const tlB = structuredClone(tlA);
  tlB.shots[2].lighting = 'storm';
  const segsB = planRenderSegments(tlB, {
    visualRegistry,
    qualityProfile: 'preview',
  });
  assert.equal(segsB[0].dependencyHash, segsA[0].dependencyHash);
  assert.notEqual(segsB[1].dependencyHash, segsA[1].dependencyHash);

  // Resume check via manifest + tmp file
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seg-cache-'));
  const seg1File = path.join(tmpDir, 'seg1.mp4');
  fs.writeFileSync(seg1File, Buffer.from('fake-mp4-bytes'));
  const manifestPath = path.join(tmpDir, 'render-manifest.json');
  saveRenderManifestAtomic(manifestPath, {
    schemaVersion: '1.0',
    briefId: tlA.briefId,
    engineVersion: 'hd2d-render-1.0',
    qualityProfile: 'preview',
    width: 960,
    height: 540,
    fps: 30,
    segments: [
      {
        segmentId: segsA[0].segmentId,
        chapterId: segsA[0].chapterId,
        shotIds: segsA[0].shotIds,
        startFrame: segsA[0].startFrame,
        endFrame: segsA[0].endFrame,
        frameCount: segsA[0].frameCount,
        dependencyHash: segsA[0].dependencyHash,
        outputPath: seg1File,
        status: 'rendered',
        renderWallMs: 500,
        renderedAt: new Date().toISOString(),
      },
    ],
    cacheHits: 0,
    cacheMisses: 1,
    updatedAt: new Date().toISOString(),
  });

  const valid = isSegmentCacheValid(segsB[0], JSON.parse(fs.readFileSync(manifestPath, 'utf8')), seg1File);
  assert.ok(valid !== null);
  const invalid = isSegmentCacheValid(segsB[1], JSON.parse(fs.readFileSync(manifestPath, 'utf8')), seg1File);
  assert.equal(invalid, null);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Phase 4: asset resolver flags missing variants and blocks unverified AI licenses; telemetry validates', () => {
  const brief = lowerLongformToBrief(makeSampleFilm(), makeSampleBible());
  brief.shots[0].character = 'traveler-new';

  const moddedVisual = structuredClone(visualRegistry);
  moddedVisual.characters.push({
    id: 'minh',
    version: '9.9.9',
    source: 'ai-gen',
    license: 'ai-generated-unlicensed',
    preview: 'x',
    name: 'Dup',
    rigId: 'stickman-v1',
    palette: { shirt: '#112233', head: '#445566' },
  });
  // Keep valid minh out of first find by prepending unverified entry? Let's replace minh in test copy:
  const blockedVisual = {
    ...visualRegistry,
    characters: visualRegistry.characters.map((c) =>
      c.id === 'minh' ? { ...c, license: 'ai-generated-unlicensed' } : c,
    ),
  };

  const report = resolveProjectAssets(brief, blockedVisual, audioRegistry);
  assert.equal(report.okForProduction, false);
  assert.ok(report.licenseBlockedCount >= 1);
  assert.ok(report.variantCandidateCount >= 1);

  const telemetry = buildProductionTelemetry({
    projectId: brief.id,
    model: 'gpt-5-codex',
    reasoningLevel: 'high',
    tokenUsage: {
      source: 'unavailable',
      inputTokens: null,
      cachedInputTokens: null,
      outputTokens: null,
      modelCalls: 1,
      retries: 0,
    },
    quotaStatus: { source: 'official-cli', status: 'ok' },
    workerRuntimeMs: { visual: 12000, audio: 9500 },
    assets: { newAssetsCreated: 0, existingAssetsReused: 6 },
    cacheRates: { renderCacheHitRate: 0.5, ttsCacheHitRate: 1, alignmentCacheHitRate: 1 },
    stageTimings: [{ stage: 'compile', wallMs: 25, worker: 'lead' }],
    totalWallMs: 21525,
  });
  assert.equal(telemetry.quotaStatus.status, 'ok');
});
