import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledTimelineSchema, type CompiledTimeline, type ContinuousAudioSpan } from '../../contracts/timeline.schema.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { buildCinematicPlan, buildDuckedMasterGraph, buildTrackGraph, cinematicTracks, duckingKeyframes } from '../../src/audio/mix/cinematic.ts';
import { measureLoopSeam } from '../../src/audio/mix/master-qc.ts';
import { buildAvailableCinematicPlan } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { formatSubtitles, subtitleCues } from '../../src/audio/subtitles/export.ts';
import { loadAudioRegistry, resolveVoice, restorePronunciation } from '../../src/audio/tts/voices.ts';

const registry = AudioRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
const publicDir = path.join(root, 'public');

function span(id: string, assetId: string, track: 'ambience' | 'score', start: number, end: number): ContinuousAudioSpan {
  return {
    id, assetId, track, globalStartFrame: start, globalEndFrame: end,
    volume: 0.4, fadeInFrames: 12, fadeOutFrames: 12,
  };
}

function timeline() {
  const common = {
    background: 'room', character: 'minh', motion: 'walk', expression: 'neutral',
    camera: 'static', seed: 42, contactEvents: [], captions: [],
  };
  const token = (text: string, startMs: number, endMs: number, offset: number) => {
    const startFrame = Math.round(startMs * 0.03);
    const endFrame = Math.max(startFrame + 1, Math.round(endMs * 0.03));
    return {
      text, startMs, endMs, startFrame, endFrame, timestampMs: startMs, confidence: null,
      globalStartFrame: offset + startFrame, globalEndFrame: offset + endFrame,
    };
  };
  return CompiledTimelineSchema.parse({
    schemaVersion: '2.0', briefId: 'test-audio', title: 'Âm thanh', width: 1920, height: 1080,
    fps: 30, totalFrames: 125, totalDurationMs: 4167, style: 'stickman-original-v1', timingSource: 'aligned-vo',
    captionStyle: { fontFamily: 'Arial', fontSize: 68, color: '#FFFFFF', highlight: '#FFFFFF', outline: '#000000', outlineWidth: 4 },
    shots: [
      {
        ...common, id: 's1', index: 0, localDurationFrames: 62, globalStartFrame: 0, globalEndFrame: 62,
        transitionIn: { type: 'cut', overlapFrames: 0 }, audioCues: { surface: 'wood' },
        captions: [
          token('Vọng Nguyệt,', 91, 430, 0), token('một ngôi làng', 451, 800, 0),
          token('ở phía bên kia sông.', 820, 1450, 0), token(' ', 1470, 1510, 0),
          token('Chờ tôi!', 1790, 2010, 0),
        ],
        contactEvents: [{ type: 'footstep', localFrame: 18, intensity: 0.65 }],
      },
      {
        ...common, id: 's2', index: 1, localDurationFrames: 68, globalStartFrame: 57, globalEndFrame: 125,
        transitionIn: { type: 'fade', overlapFrames: 5 }, captions: [token('Về thôi!', 50, 800, 57)],
      },
    ],
    voSpans: [
      { shotId: 's1', globalStartFrame: 3, globalEndFrame: 33, durationFrames: 30, track: 'narration', audioPath: 'audio/vo/n.wav' },
      { shotId: 's2', globalStartFrame: 58, globalEndFrame: 84, durationFrames: 26, track: 'dialogue', audioPath: 'audio/vo/d.wav' },
    ],
    sfxCues: [
      { id: 'step', type: 'footstep', sfxAssetId: 'footstep', shotId: 's1', localFrame: 18, globalFrame: 18, durationFrames: 4, source: 'motion-contact', volume: 0.65, spatial: { pan: -0.5, distance: 4 } },
      { id: 'reveal', type: 'reveal-sting', sfxAssetId: 'reveal-sting', shotId: 's2', localFrame: 5, globalFrame: 62, durationFrames: 63, source: 'manual-brief', volume: 0.55, track: 'cinematicSfx' },
    ],
    ambienceSpans: [
      span('a1', 'night-village-ambience', 'ambience', 0, 60),
      span('a2', 'inn-hearth-ambience', 'ambience', 60, 125),
    ],
    scoreSpans: [
      { ...span('m1', 'mystery-intro-score', 'score', 0, 32), chapterId: 'one' },
      { ...span('m2', 'mystery-intro-score', 'score', 32, 65), chapterId: 'two' },
      span('m3', 'revelation-outro-score', 'score', 70, 110),
    ],
    ducking: { baseGain: 1, duckedGain: 0.3, attackFrames: 3, releaseFrames: 6 },
  });
}

test('cinematic Foley, weather, and sting assets are original 48 kHz stereo PCM plus spatial defaults', async () => {
  const names = [
    'footstep-dirt', 'footstep-wood', 'footstep-grass', 'footstep-stone', 'wooden-door', 'cloth',
    'object-pick', 'object-place', 'wind', 'rain', 'fire', 'night-insects',
    'thunder', 'reveal-sting', 'tension-drone', 'cinematic-impact',
  ];
  for (const name of names) {
    const asset = registry.sfx.find(({ id }) => name === id);
    assert.ok(asset, name);
    assert.equal(asset.license, 'ORIGINAL-INTERNAL');
    assert.ok(asset.version && asset.source && asset.compatibleRigs?.length && asset.spatialDefault, name);
    const wav = await fs.readFile(path.join(publicDir, asset.path));
    assert.equal(wav.readUInt16LE(20), 1);
    assert.equal(wav.readUInt16LE(22), 2);
    assert.equal(wav.readUInt32LE(24), 48_000);
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(Math.ceil((wav.length - 44) / 192), asset.durationMs);
  }
});

test('all three ambience beds and three extended evolving scores have continuous loop seams', async () => {
  const expected = new Map([
    ['night-village-ambience', 'ambience'], ['forest-wind-ambience', 'ambience'], ['inn-hearth-ambience', 'ambience'],
    ['mystery-intro-score', 'score'], ['lantern-tension-score', 'score'], ['revelation-outro-score', 'score'],
  ]);
  for (const [id, role] of expected) {
    const asset = (role === 'ambience' ? registry.ambience : registry.bgm).find((entry) => id === entry.id);
    assert.ok(asset, id);
    assert.equal(asset.trackRole, role);
    assert.equal(asset.loopable, true);
    assert.equal(asset.version, '2.0.0');
    assert.ok(asset.durationMs >= 40_000, id);
    const filename = path.join(publicDir, asset.path);
    const seam = await measureLoopSeam(filename);
    assert.ok(seam.pass, JSON.stringify(seam));
    assert.equal(seam.frames * 1_000 / 48_000, asset.durationMs);
    if (role === 'score') {
      const wav = await fs.readFile(filename);
      const period = 8 * 48_000 * 4;
      assert.ok(!wav.subarray(44, 44 + period).equals(wav.subarray(44 + period, 44 + 2 * period)), id);
    }
  }
});

test('voice roles, pronunciation and tempo preserve written captions with aligned ranges', async () => {
  const voices = await loadAudioRegistry(root);
  const narrator = resolveVoice(voices, 'narrator-vi-cinematic', 'Đến làng Arin, ở Arinland.', {
    speed: 1.06, punctuationPauses: { commaMs: 250 }, pronunciationMap: { Arin: 'A Rin' },
  });
  assert.equal(narrator.role, 'narrator');
  assert.equal(narrator.input.speed, 1.06);
  assert.equal(narrator.input.punctuationPauses?.commaMs, 250);
  assert.equal(narrator.input.punctuationPauses?.sentenceMs, 475);
  const defaultNarrator = resolveVoice(voices, 'narrator-vi-cinematic', 'Đến làng, dừng lại — chờ tôi…');
  assert.equal(defaultNarrator.input.speed, 0.9);
  assert.deepEqual(defaultNarrator.input.punctuationPauses, {
    commaMs: 235, clauseMs: 345, sentenceMs: 475, ellipsisMs: 590,
  });
  assert.equal(defaultNarrator.input.text, 'Đến làng, dừng lại — chờ tôi…');
  const noCommaPause = resolveVoice(voices, 'narrator-vi-cinematic', 'Chờ tôi, ở đây.', {
    punctuationPauses: { commaMs: 0 },
  });
  assert.equal(noCommaPause.input.punctuationPauses?.commaMs, 0);
  assert.equal(narrator.pronunciation.spoken, 'Đến làng A Rin, ở Arinland.');
  const actors = ['voice-traveler', 'voice-gatekeeper', 'voice-villager'].map((id) => resolveVoice(voices, id, 'Xin chào.'));
  assert.ok(actors.every((voice) => voice.role === 'dialogue'));
  assert.deepEqual(actors.map(({ options }) => options.speed), [0.98, 0.91, 1]);
  assert.deepEqual(actors.map(({ input }) => input.punctuationPauses?.commaMs), [125, 195, 140]);
  assert.equal(actors[2].input.speed, undefined);
  assert.equal(new Set([narrator, ...actors].map((voice) => voice.input.voiceId)).size, 4);
  const tokens = ['Đến', ' làng', ' A', ' Rin,', ' ở', ' Arinland.'].map((text, index) => ({
    text, startMs: index * 100, endMs: index * 100 + 90, timestampMs: index * 100, confidence: 0.95,
  }));
  const captions = restorePronunciation(tokens, narrator.pronunciation.replacements);
  assert.deepEqual(captions.map(({ text }) => text), ['Đến', ' làng', ' Arin,', ' ở', ' Arinland.']);
  assert.equal(captions[2].startMs, 200);
  assert.equal(captions[2].endMs, 390);
  assert.equal(resolveVoice(voices, 'Hải Đăng', 'Xin chào.').input.voiceId, 'Hải Đăng');
});

test('subtitles retain VO milliseconds, wrap by meaning and avoid overlapping timed cues', () => {
  const data = timeline();
  const cues = subtitleCues(data, 25);
  assert.deepEqual(cues[0].lines, ['Vọng Nguyệt, một ngôi', 'làng ở phía bên kia sông.']);
  assert.equal(cues[0].startMs, 91);
  assert.ok(cues.every((cue, i) => cue.lines.length <= 2 && cue.lines.every(Boolean) &&
    cue.startMs < cue.endMs && (i === 0 || cues[i - 1].endMs <= cue.startMs)));
  assert.equal(cues[1].endMs, 1950);
  assert.match(formatSubtitles(cues, 'srt'), /^1\n00:00:00,091 --> 00:00:01,450\nVọng Nguyệt/u);
  assert.match(formatSubtitles(cues, 'vtt'), /^WEBVTT\n\n00:00:00\.091 --> 00:00:01\.450/u);
  assert.equal(formatSubtitles([], 'vtt'), 'WEBVTT\n\n');
});

test('cinematic mixer follows contact frames, crossfades beds and keeps score phase and tails', () => {
  const data = timeline();
  const plan = buildCinematicPlan(data, registry, publicDir);
  const tracks = plan.tracks;
  assert.deepEqual(Object.keys(tracks), [...cinematicTracks]);
  assert.equal(tracks.narration.length, 1);
  assert.equal(tracks.dialogue.length, 1);
  assert.equal(tracks.foley[0].start, 18 * 1600);
  assert.match(tracks.foley[0].filename, /footstep-wood\.wav$/u);
  assert.equal(tracks.foley[0].end - tracks.foley[0].start, 320 * 48);
  assert.equal(tracks.cinematicSfx.length, 1);
  assert.equal(tracks.ambience[0].end - tracks.ambience[1].start, 12 * 1600);
  assert.equal(tracks.score.length, 2);
  assert.equal(tracks.score[0].end, 77 * 1600);
  assert.equal(tracks.score[1].end, 122 * 1600);
  const graph = buildTrackGraph(tracks.foley, 0, plan.totalSamples).graph;
  assert.match(graph, /pan=stereo\|c0=1\*c0\|c1=0\.7071/u);
  assert.match(graph, /lowpass=f=\d+,volume=/u);
  assert.match(graph, /adelay=28800S:all=1/u);
  assert.match(buildTrackGraph(tracks.ambience, 0, plan.totalSamples).graph, /afade=t=in:ss=0:ns=19200:curve=qsin/u);
  const masterGraph = buildDuckedMasterGraph(cinematicTracks.map((track) => track + '.wav'), 'duck.f32').graph;
  assert.match(masterGraph, /\[effects\]\[envelope\]amultiply\[ducked\]/u);
  assert.match(masterGraph, /\[2:a\]\[contactEnvelope\]amultiply\[contacts\]/u);
  assert.match(masterGraph, /\[0:a\]\[1:a\]amix=[^\n]+\[voice\]/u);
  assert.match(masterGraph, /\[ducked\]\[contacts\]amix=[^\n]+\[bed\]/u);
  assert.match(masterGraph, /\[voice\]\[bed\]amix=[^\n]+\[mix\]/u);
  const gains = duckingKeyframes(data);
  assert.ok(gains[0] > gains[1] && gains[1] > gains[2] && gains[2] > gains[3]);
  assert.ok(gains[33] < gains[36] && gains[36] < gains[39]);
  const broken: CompiledTimeline = { ...data, shots: data.shots.map((shot) => ({ ...shot, contactEvents: [] })) };
  assert.throws(() => buildCinematicPlan(broken, registry, publicDir), /no matching shot contact/u);
});

test('an ambience-only shot without VO cuts the score tail at its first frame', () => {
  const data = timeline();
  const silent = data.shots[1];
  silent.audioCues = { ambience: 'inn-hearth-ambience' };
  silent.captions = [];
  data.voSpans = data.voSpans.filter(({ shotId }) => shotId !== silent.id);
  const plan = buildCinematicPlan(data, registry, publicDir);
  assert.equal(plan.tracks.score.length, 1);
  assert.equal(plan.tracks.score[0].end, silent.globalStartFrame * plan.samplesPerFrame);
  assert.equal(plan.tracks.ambience.length, 2);
  assert.equal(plan.tracks.cinematicSfx.length, 1);
});

test('surface-based variant families repeat deterministically and cycle through distinct registered takes', () => {
  const data = timeline();
  const wood = registry.sfx.find(({ id }) => id === 'footstep-wood')!;
  const alternatives = [2, 3].map((number) => ({ ...wood, id: `wood-take-${number}`, path: `sfx/wood-take-${number}.wav` }));
  const effects = registry.sfx.map((asset) => asset.id === wood.id
    ? { ...asset, variantIds: alternatives.map(({ id }) => id) }
    : asset);
  const library = CinematicAudioRegistrySchema.parse({ ...registry, sfx: [...effects, ...alternatives] });
  data.sfxCues = [18, 25, 32, 39, 46].map((frame) => ({
    ...data.sfxCues[0], id: `step-${frame}`, globalFrame: frame, localFrame: frame,
  }));
  data.shots[0].contactEvents = data.sfxCues.map(({ type, localFrame, volume }) => ({ type, localFrame, intensity: volume }));

  const takePaths = () => buildCinematicPlan(data, library, publicDir).tracks.foley.map(({ filename }) => path.basename(filename));
  const paths = takePaths();
  assert.deepEqual(takePaths(), paths);
  assert.deepEqual(new Set(paths.slice(0, 3)), new Set(['footstep-wood.wav', 'wood-take-2.wav', 'wood-take-3.wav']));
  assert.deepEqual(paths.slice(0, 2), paths.slice(3));
  assert.throws(() => CinematicAudioRegistrySchema.parse({ ...registry, sfx: effects }), /distinct registered SFX variant/u);
});

test('absent optional takes fall back to the base recording while explicit references keep their path', async () => {
  const data = timeline();
  const wood = registry.sfx.find(({ id }) => id === 'footstep-wood')!;
  const missing = { ...wood, id: 'wood-take-unavailable', path: 'sfx/wood-take-unavailable.wav' };
  const effects = registry.sfx.map((asset) => asset.id === wood.id ? { ...asset, variantIds: [missing.id] } : asset);
  const library = CinematicAudioRegistrySchema.parse({ ...registry, sfx: [...effects, missing] });

  let plan = await buildAvailableCinematicPlan(data, library, publicDir);
  assert.deepEqual(plan.unavailableVariants, [missing.id]);
  assert.equal(plan.tracks.foley[0].filename, path.resolve(publicDir, wood.path));

  data.sfxCues[0].sfxAssetId = missing.id;
  plan = await buildAvailableCinematicPlan(data, library, publicDir);
  assert.equal(plan.tracks.foley[0].filename, path.resolve(publicDir, missing.path));
});

test('reverb preset renders a wet tail and dry override preserves the original sound', () => {
  const data = timeline();
  data.sfxCues[0].spatial!.environment = 'forest';
  assert.equal(buildCinematicPlan(data, registry, publicDir).tracks.foley[0].reverb, undefined);
  const library = CinematicAudioRegistrySchema.parse({
    ...registry, sfx: registry.sfx.map((asset) => asset.id === 'footstep-wood' ? { ...asset, reverbPreset: 'stone-hall' } : asset),
  });
  const wet = buildCinematicPlan(data, library, publicDir).tracks.foley[0];
  data.sfxCues[0].spatial!.environment = 'reverb:dry';
  const dry = buildCinematicPlan(data, library, publicDir).tracks.foley[0];
  assert.equal(wet.reverb?.preset, 'stone-hall');
  assert.equal(wet.end - dry.end, 337 * 48);
  assert.equal(dry.reverb, undefined);

  const render = (clip: typeof dry) => {
    const { inputs, graph } = buildTrackGraph([clip], clip.start, wet.end);
    return execFileSync('ffmpeg', ['-v', 'error', ...inputs, '-filter_complex', graph, '-map', '[mix]', '-f', 'f32le', '-']);
  };
  const wetAudio = render(wet);
  const dryAudio = render(dry);
  const tailOffset = (dry.end - dry.start) * 2 * 4;
  assert.equal(wetAudio.length, dryAudio.length);
  assert.ok(dryAudio.subarray(tailOffset).every((byte) => byte === 0));
  let peak = 0;
  for (let byte = tailOffset; byte < wetAudio.length; byte += 4) {
    peak = Math.max(peak, Math.abs(wetAudio.readFloatLE(byte)));
  }
  assert.ok(peak > 0.001, `wet tail peak ${peak}`);
});
