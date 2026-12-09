import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import type { RemotionCaption } from '../../contracts/audio.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import type { Storyboard } from '../../contracts/storyboard.schema.ts';
import { frameToMs } from '../../contracts/timebase.ts';
import { fitSpokenShotWindows, measureVoSilence, validateEditingWindows, validateSmartEditTimeline } from '../../src/audio/editing/smart-edit.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { buildCinematicPlan, buildDuckedMasterGraph, buildTrackGraph, cinematicTracks } from '../../src/audio/mix/cinematic.ts';
import { formatSubtitles, subtitleCues } from '../../src/audio/subtitles/export.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';

const read = (file: string) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const audioRegistry = AudioRegistrySchema.parse(read('assets/audio.registry.json'));
const visualRegistry = VisualRegistrySchema.parse(read('assets/visual.registry.json'));
const base = buildStoryboard(BriefSchema.parse(read('projects/demo/brief.json')));

function word(text: string, startMs: number, endMs: number): RemotionCaption {
  return { text, startMs, endMs, timestampMs: startMs, confidence: null };
}

function cutStoryboard(pairs = 1): Storyboard {
  const common = { ...base.shots[0], role: 'dialogue' as const, manualEvents: [] };
  const shots = Array.from({ length: pairs }, (_, i) => [
    {
      ...common, id: `out-${i}`, index: i * 2, durationFrames: 21, padStartFrames: 4,
      transitionIn: { type: 'cut' as const, overlapFrames: 0 },
      voPath: 'outgoing.wav', voSourceStartMs: 101, voSourceEndMs: 1_498,
      editing: { leadInMs: 133, tailOutMs: 200, voiceCarryToShotIds: [`in-${i}`] },
      captions: [word('First.', 133, 310), word('Carried tail.', 800, 1_333)],
    },
    {
      ...common, id: `in-${i}`, index: i * 2 + 1, durationFrames: 40, padStartFrames: 3,
      transitionIn: { type: 'fade' as const, overlapFrames: 2 },
      voPath: 'incoming.wav', voSourceStartMs: 7, voSourceEndMs: 708,
      editing: { leadInMs: 100, tailOutMs: 200, audioPrelapFrames: 6 },
      captions: [word('Early.', 100, 170), word('Incoming.', 233, 650)],
    },
  ]).flat();
  return { ...base, timingSource: 'aligned-vo', shots };
}

const compile = (storyboard: Storyboard) => compileTimeline(storyboard, {
  audioRegistry, visualRegistry, contactExtractor: () => [],
});

test('aligned words distinguish leading, trailing, overlapping, and intentional silence', () => {
  const utterance = {
    shotId: 's1', durationMs: 9_000,
    captions: [word('again', 5_600, 6_200), word('hello', 1_600, 4_100), word('there', 3_500, 3_800)],
  };
  assert.deepEqual(measureVoSilence(utterance), {
    leadingMs: 1_600, trailingMs: 2_800,
    deadAir: [{ kind: 'leading', startMs: 0, endMs: 1_600 }, { kind: 'trailing', startMs: 6_200, endMs: 9_000 }],
  });
  utterance.captions[0] = word('again', 5_601, 6_200);
  assert.deepEqual(measureVoSilence(utterance).deadAir[1], {
    kind: 'between-words', startMs: 4_100, endMs: 5_601,
  });
  assert.deepEqual(measureVoSilence(utterance, { intentionalHoldReason: 'Wait for an answer' }).deadAir, []);
  assert.throws(() => measureVoSilence({ ...utterance, captions: [] }), /Missing aligned words/);
});

test('editing windows enforce normal and emotional bounds and integer J-cut offsets', () => {
  validateEditingWindows({ leadInMs: 100, tailOutMs: 600, audioPrelapFrames: 6 });
  validateEditingWindows({ leadInMs: 400, tailOutMs: 1_200, intentionalHoldReason: 'Reaction' });
  assert.throws(() => validateEditingWindows({ leadInMs: 401 }), /leadInMs/);
  assert.throws(() => validateEditingWindows({ tailOutMs: 601 }), /tailOutMs/);
  assert.throws(() => validateEditingWindows({ tailOutMs: 399, intentionalHoldReason: 'Reaction' }), /tailOutMs/);
  assert.throws(() => validateEditingWindows({ audioPrelapFrames: 6.5 }), /must be an integer/);
});

test('repeated J/L-cut pairs use integer frame anchors without cumulative sample drift', () => {
  const pairs = 250;
  const storyboard = cutStoryboard(pairs);
  const timeline = compile(storyboard);
  validateSmartEditTimeline(storyboard, timeline);
  const plan = buildCinematicPlan(timeline, audioRegistry, root);
  assert.equal(plan.totalSamples, pairs * 59 * 1_600);
  for (const [i, outgoing] of plan.tracks.dialogue.entries()) {
    if (i % 2 !== 0) continue;
    const origin = i / 2 * 59 * 1_600;
    assert.equal(outgoing.start, origin + 4 * 1_600);
    assert.equal(plan.tracks.dialogue[i + 1].start, origin + 16 * 1_600);
  }
  timeline.voSpans.at(-1)!.globalStartFrame++;
  assert.throws(() => validateSmartEditTimeline(storyboard, timeline), /VO span drifts/);
});

test('the last receiving shot grows to preserve the L-cut tail and authored exit hold', () => {
  const storyboard = cutStoryboard();
  storyboard.shots[0].padEndFrames = 6;
  const receiver = storyboard.shots[1];
  receiver.durationFrames = 20;
  receiver.voPath = undefined;
  receiver.editing = undefined;
  receiver.captions = [];
  assert.throws(() => validateSmartEditTimeline(storyboard, compile(storyboard)), /trim exceeds/);
  const fitted = fitSpokenShotWindows(storyboard);
  const timeline = compile(fitted);
  validateSmartEditTimeline(fitted, timeline);
  assert.equal(receiver.durationFrames, 20);
  assert.equal(timeline.voSpans[0].globalEndFrame, 46);
  assert.equal(timeline.totalFrames, 52);
});

test('a spoken shot capped below its VO grows before caption compilation', () => {
  const storyboard = cutStoryboard();
  const [speaker] = storyboard.shots;
  speaker.editing!.voiceCarryToShotIds = undefined;
  speaker.durationConstraints = { maxFrames: 21 };
  speaker.padEndFrames = 6;
  assert.throws(() => validateSmartEditTimeline(storyboard, compile(storyboard)), /without an L-cut/);
  const fitted = fitSpokenShotWindows(storyboard);
  const timeline = compile(fitted);
  validateSmartEditTimeline(fitted, timeline);
  assert.equal(speaker.durationFrames, 21);
  assert.equal(timeline.shots[0].localDurationFrames, 54);
  assert.equal(timeline.shots[0].captions.find(({ text }) => text === 'Carried tail.')!.globalEndFrame, 40);
});

test('the master mix trims bed and foley gains for voice prominence', () => {
  const { graph } = buildDuckedMasterGraph(cinematicTracks.map((track) => `${track}.wav`), 'duck.f32');
  assert.match(graph, /\[bedGain\]aeval=0\.70\*val\(0\),pan=stereo\|c0=c0\|c1=c0\[envelope\]/u);
  assert.match(graph, /\[foleyGain\]aeval=0\.58\*sqrt\(val\(0\)\),pan=stereo\|c0=c0\|c1=c0\[contactEnvelope\]/u);
});

test('FFmpeg trims the selected sample windows and keeps simultaneous VO and the outgoing tail', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-edit-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const timeline = compile(cutStoryboard());
  const { tracks, totalSamples } = buildCinematicPlan(timeline, audioRegistry, dir);
  const [outgoing, incoming] = tracks.dialogue;
  assert.equal(outgoing.sourceStart, 101 * 48);
  assert.equal(outgoing.end - outgoing.start, (1_498 - 101) * 48);
  assert.equal(incoming.sourceStart, 7 * 48);
  assert.equal(incoming.end - incoming.start, (708 - 7) * 48);
  assert.ok(outgoing.start < incoming.start && incoming.start < incoming.end && incoming.end < outgoing.end);
  for (const [clip, level] of [[outgoing, 0.125], [incoming, 0.25]] as const) {
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i',
      `aevalsrc=${level}|${level}:s=48000:d=2`, '-c:a', 'pcm_f32le', clip.filename]);
  }
  const original = fs.readFileSync(outgoing.filename);
  const { inputs, graph } = buildTrackGraph(tracks.dialogue, 0, totalSamples);
  assert.match(graph, /atrim=start_sample=4848:end_sample=71904/);
  const audio = execFileSync('ffmpeg', ['-v', 'error', ...inputs, '-filter_complex', graph, '-map', '[mix]', '-f', 'f32le', '-']);
  const left = (sample: number) => audio.readFloatLE(sample * 8);
  assert.equal(audio.length, totalSamples * 8);
  assert.equal(left(outgoing.start - 1), 0);
  assert.equal(left(outgoing.start), 0.125);
  assert.equal(left(incoming.start), 0.375);
  assert.equal(left(incoming.end), 0.125);
  assert.equal(left(outgoing.end - 1), 0.125);
  assert.equal(left(outgoing.end), 0);
  assert.deepEqual(fs.readFileSync(outgoing.filename), original);

  timeline.voSpans[0].sourceEndMs = 101;
  assert.throws(() => buildCinematicPlan(timeline, audioRegistry, dir), /Invalid VO trim bounds/);
});

test('SRT and VTT use routed global frames and resolve caption overlap through an L-cut', () => {
  const timeline = compile(cutStoryboard());
  const early = timeline.shots[0].captions.find(({ text }) => text === 'Early.')!;
  const tail = timeline.shots[1].captions.find(({ text }) => text === 'Carried tail.')!;
  assert.ok(early.globalStartFrame < timeline.shots[1].globalStartFrame);
  assert.ok(tail.globalStartFrame >= timeline.shots[1].globalStartFrame);
  early.startMs = 1;
  tail.startMs = 2;
  const cues = subtitleCues(timeline);
  assert.deepEqual(cues.map(({ lines }) => lines.join(' ')), ['First.', 'Early.', 'Incoming.', 'Carried tail.']);
  assert.equal(cues[1].startMs, frameToMs(early.globalStartFrame));
  assert.equal(cues[3].startMs, frameToMs(tail.globalStartFrame));
  assert.equal(cues[2].endMs, cues[3].startMs);
  assert.ok(cues.every(({ startMs, endMs }, i) => startMs < endMs && (i === 0 || cues[i - 1].endMs <= startMs)));
  assert.match(formatSubtitles(cues, 'srt'), /00:00:00,800 --> 00:00:01,333\nCarried tail\./);
  assert.match(formatSubtitles(cues, 'vtt'), /00:00:00\.800 --> 00:00:01\.333\nCarried tail\./);
});

test('an unambiguous carried sentence stays together across a picture cut', () => {
  const storyboard = cutStoryboard();
  const [speaker, receiver] = storyboard.shots;
  speaker.captions = [word('Carried', 500, 660), word(' tail.', 670, 1_050)];
  receiver.editing = { voiceCarryFromShotId: speaker.id };
  receiver.voPath = undefined;
  receiver.captions = [];
  const timeline = compile(storyboard);
  assert.equal(timeline.shots[0].captions[0].text, 'Carried');
  assert.equal(timeline.shots[1].captions[0].text, ' tail.');
  assert.deepEqual(subtitleCues(timeline), [{ startMs: 500, endMs: 1_067, lines: ['Carried tail.'] }]);
});
