import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import type { VoManifest } from '../contracts/audio.schema.ts';
import { BriefSchema, type Brief } from '../contracts/brief.schema.ts';
import {
  AudioRegistrySchema,
  VisualRegistrySchema,
} from '../contracts/registry.schema.ts';
import { frameToMs } from '../contracts/timebase.ts';
import { CompiledTimelineSchema } from '../contracts/timeline.schema.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

async function loadRegistries() {
  const [visRaw, audRaw] = await Promise.all([
    fs.readFile(path.resolve('assets/visual.registry.json'), 'utf8'),
    fs.readFile(path.resolve('assets/audio.registry.json'), 'utf8'),
  ]);
  return {
    visualRegistry: VisualRegistrySchema.parse(JSON.parse(visRaw)),
    audioRegistry: AudioRegistrySchema.parse(JSON.parse(audRaw)),
  };
}

function makeDummyManifest(briefId: string): VoManifest {
  return {
    schemaVersion: '2.0',
    briefId,
    timingSource: 'aligned-vo',
    audioHash: 'a'.repeat(64),
    utterances: [
      {
        shotId: 's1',
        text: 'Xin chao khan gia',
        normalizedText: 'Xin chao khan gia',
        voiceId: 'voice-tomhung',
        speakerId: 'tomhung-v1',
        role: 'dialogue',
        model: 'vieneu-test',
        paramsHash: 'b'.repeat(64),
        audioPath: 'audio/vo/test-s1.wav',
        // Suppose WAV has 600ms dead silence at start and 800ms at end around [600..2200]
        durationMs: 3000,
        sampleRate: 48000,
        timingSource: 'aligned-vo',
        captions: [
          { text: 'Xin', startMs: 600, endMs: 900, timestampMs: 600, confidence: 0.9 },
          { text: 'chao', startMs: 900, endMs: 1300, timestampMs: 900, confidence: 0.9 },
          { text: 'khan', startMs: 1300, endMs: 1700, timestampMs: 1300, confidence: 0.9 },
          { text: 'gia', startMs: 1700, endMs: 2200, timestampMs: 1700, confidence: 0.9 },
        ],
      },
      {
        shotId: 's2',
        text: 'Day la bi an chinh',
        normalizedText: 'Day la bi an chinh',
        voiceId: 'narrator-vi-cinematic',
        speakerId: 'narrator',
        role: 'narrator',
        model: 'vieneu-test',
        paramsHash: 'c'.repeat(64),
        audioPath: 'audio/vo/test-s2.wav',
        durationMs: 2400,
        sampleRate: 48000,
        timingSource: 'aligned-vo',
        captions: [
          { text: 'Day', startMs: 100, endMs: 400, timestampMs: 100, confidence: 0.9 },
          { text: 'la', startMs: 400, endMs: 700, timestampMs: 400, confidence: 0.9 },
          { text: 'bi', startMs: 700, endMs: 1200, timestampMs: 700, confidence: 0.9 },
          { text: 'an', startMs: 1200, endMs: 1700, timestampMs: 1200, confidence: 0.9 },
          { text: 'chinh', startMs: 1700, endMs: 2200, timestampMs: 1700, confidence: 0.9 },
        ],
      },
    ],
  };
}

test('smart editing trims leading/trailing WAV dead air without honoring inflated minDurationFrames', async () => {
  const { visualRegistry, audioRegistry } = await loadRegistries();
  const brief: Brief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'test-smart-trim',
    title: 'Smart Trim Test',
    width: 1920,
    height: 1080,
    fps: 30,
    seed: 1,
    style: 'cinematic-pixel-v1',
    timingSource: 'aligned-vo',
    caption: {
      fontFamily: 'Arial',
      fontSize: 38,
      color: '#FFF5DB',
      highlight: '#FFD166',
      outline: '#0E1420',
      outlineWidth: 2,
    },
    shots: [
      {
        id: 's1',
        background: 'inn',
        character: 'tomhung-v1',
        motion: 'idle',
        expression: 'determined',
        camera: 'medium',
        dialogueText: 'Xin chao khan gia',
        // Inflated legacy minDurationFrames=240 (8.0s) should NOT cause dead air when trimVoSilence=true
        minDurationFrames: 240,
        editing: {
          trimVoSilence: true,
          leadInMs: 150,
          tailOutMs: 300,
          cameraMotif: 'reverse-shot',
        },
        caption: [],
        events: [],
      },
    ],
  });

  const sb = buildStoryboard(brief, makeDummyManifest('test-smart-trim'));
  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  CompiledTimelineSchema.parse(tl);
  // Active speech is [600..2200] -> sourceStart=560, sourceEnd=2260 -> trimmed=1700ms (51f) + lead(5f) + tail(9f) = 65f (~2.17s), NOT 240f (8.0s)!
  assert.ok(tl.totalFrames < 90, `Expected tight trimmed duration < 90 frames, got ${tl.totalFrames}`);
  assert.equal(tl.voSpans[0].sourceStartMs, 560);
  assert.equal(tl.voSpans[0].sourceEndMs, 2260);
  assert.equal(tl.totalDurationMs, frameToMs(tl.totalFrames, 30));
});

test('J-cut prelap and L-cut voiceCarry route captions cleanly inside covering shot bounds', async () => {
  const { visualRegistry, audioRegistry } = await loadRegistries();
  const brief: Brief = BriefSchema.parse({
    schemaVersion: '2.0',
    id: 'test-jl-cut',
    title: 'J/L Cut Test',
    width: 1920,
    height: 1080,
    fps: 30,
    seed: 7,
    style: 'cinematic-pixel-v1',
    timingSource: 'aligned-vo',
    caption: {
      fontFamily: 'Arial',
      fontSize: 38,
      color: '#FFF5DB',
      highlight: '#FFD166',
      outline: '#0E1420',
      outlineWidth: 2,
    },
    shots: [
      {
        id: 's1',
        background: 'inn',
        character: 'tomhung-v1',
        motion: 'talk',
        expression: 'determined',
        camera: 'medium',
        dialogueText: 'Xin chao khan gia',
        editing: {
          trimVoSilence: true,
          leadInMs: 100,
          tailOutMs: 250,
        },
        caption: [],
        events: [],
      },
      {
        id: 's2',
        background: 'inn',
        character: 'gatekeeper',
        motion: 'idle',
        expression: 'worried',
        camera: 'ots',
        dialogueText: 'Day la bi an chinh',
        durationConstraints: { targetFrames: 36 },
        editing: {
          trimVoSilence: true,
          leadInMs: 100,
          audioPrelapFrames: 9,
          voiceCarryToShotIds: ['s3'],
          cameraMotif: 'ots',
        },
        caption: [],
        events: [],
      },
      {
        id: 's3',
        background: 'inn',
        character: 'tomhung-v1',
        motion: 'look-around',
        expression: 'surprised',
        camera: 'close-up',
        silent: true,
        durationFrames: 48,
        editing: {
          voiceCarryFromShotId: 's2',
          cameraMotif: 'reaction',
        },
        caption: [],
        events: [],
      },
    ],
  });

  const sb = buildStoryboard(brief, makeDummyManifest('test-jl-cut'));
  const tl = compileTimeline(sb, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  CompiledTimelineSchema.parse(tl);
  const s2Vo = tl.voSpans.find((v) => v.shotId === 's2');
  assert.ok(s2Vo, 's2 VoSpan should exist');
  assert.ok(
    s2Vo.globalStartFrame < tl.shots[1].globalStartFrame,
    'J-cut prelap should start VO before s2 visual cut',
  );
  assert.ok(
    tl.shots[2].captions.length > 0,
    'L-cut should distribute trailing caption tokens onto reaction shot s3 within valid bounds',
  );
  assert.equal(tl.totalDurationMs, frameToMs(tl.totalFrames, 30));
});
