import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { RemotionCaption, VoManifest } from '../../contracts/audio.schema.ts';
import { CharacterSfxEventTypeSchema, MotionEventMarkerSchema } from '../../contracts/motion.schema.ts';
import { auditLevel6Audio, inspectWav } from '../../src/audio/audio-qa.ts';
import { extractEmphasisCues, extractManifestEmphasis } from '../../src/audio/emphasis-cues.ts';
import { root } from '../../src/audio/local-runtime.ts';
import { CHARACTER_SFX, mapMotionEventMarkersToSfx } from '../../src/audio/motion-sfx-mapper.ts';
import {
  EXPLAINER_VOICE_ID, TOMHUNG_VOICE_ID, loadAudioRegistry, prepareScientificPronunciation, resolveVoice,
  restorePronunciation, tomhungVoiceProfile,
} from '../../src/audio/tts/voices.ts';

const registry = await loadAudioRegistry(root);
const ffmpegAvailable = spawnSync('ffmpeg', ['-version'], { windowsHide: true }).status === 0;
const scientificWritten = 'ESA và NSIDC: 1,6cm, 1,74 m, 3m/s, 4 km/s, 109×, 2×3cm, 5°C, 20%, CO₂; tỷ lệ Roche.';
const scientificSpoken = 'ê ét a và en ét i đê xê: 1,6 xen ti mét, 1,74 mét, 3 mét trên giây, 4 ki lô mét trên giây, 109 lần, 2 nhân 3 xen ti mét, 5 độ xê, 20 phần trăm, xê ô hai; tỉ lệ Rô-sơ.';

function captions(...pieces: string[]): RemotionCaption[] {
  return pieces.map((text, index) => ({
    text, startMs: index * 100, endMs: index * 100 + 75, timestampMs: index * 100, confidence: 0.93,
  }));
}

test('the registry locks TomHưng identity and leaves both voice deliveries intact', () => {
  const locked = registry.voices.find(({ id }) => id === TOMHUNG_VOICE_ID)!;
  assert.deepEqual(
    [locked.locked, locked.lockVersion, locked.characterId, locked.modelFingerprint, locked.preset, locked.region, locked.sampleRate],
    [true, '1.0.0', 'tomhung-v1', 'b5daee790bf7f94da74232259b4d8388dd2b80a7', 'Xuân Vĩnh', 'Bắc', 48000],
  );
  const line = 'TomHưng đo 1,6 cm.';
  const host = resolveVoice(registry, TOMHUNG_VOICE_ID, line);
  assert.equal(host.input.text, 'Tôm Hưng đo 1,6 cm.');
  assert.equal(host.input.voiceId, tomhungVoiceProfile.preset);
  assert.equal(host.input.speed, 1.02);
  assert.equal(resolveVoice(registry, TOMHUNG_VOICE_ID, line, {
    pronunciationMap: { cm: 'xen ti mét' },
  }).input.text, 'Tôm Hưng đo 1,6 xen ti mét.');
  assert.throws(() => resolveVoice({ ...registry, voices: [{ ...locked, preset: 'Thiện Minh' }] }, TOMHUNG_VOICE_ID, line),
    /locked voice profile/u);
  const narrator = resolveVoice(registry, EXPLAINER_VOICE_ID, scientificWritten);
  assert.equal(narrator.input.voiceId, 'Thiện Minh');
  assert.deepEqual(narrator.input.punctuationPauses, { commaMs: 120, clauseMs: 175, sentenceMs: 250, ellipsisMs: 320 });
  assert.equal(narrator.input.speed, undefined); // Default speed 1 is omitted from synthesis parameters.
  assert.equal(narrator.input.text, scientificSpoken);
});

test('science readings keep Vietnamese decimals and restore punctuation, compact units and symbol spellings', () => {
  const aligned = captions(...scientificSpoken.match(/ ?[^ ]+/gu)!);
  aligned[1].confidence = 0.6;
  const prepared = prepareScientificPronunciation(scientificWritten.normalize('NFD'));
  assert.equal(prepared.spoken, scientificSpoken);
  const restored = restorePronunciation(aligned, prepared.replacements);
  assert.equal(restored.map(({ text }) => text).join(''), scientificWritten);
  assert.deepEqual(restored[0], { ...aligned[0], text: 'ESA', endMs: 275, confidence: 0.6 });
  assert.equal(prepareScientificPronunciation('NASA2, 1 km//s, cmx, tỉ lệ và lực thủy triều.').spoken,
    'NASA2, 1 km//s, cmx, tỉ lệ và lực thủy triều.');
  assert.equal(prepareScientificPronunciation('ESA nói.', { esa: 'Cơ quan Vũ trụ châu Âu' }).spoken, 'Cơ quan Vũ trụ châu Âu nói.');
});

function manifest(audioPath = 'vo.wav', durationMs = 1_200): VoManifest {
  return {
    schemaVersion: '2.0', briefId: 'audio-10c', timingSource: 'aligned-vo', audioHash: 'a'.repeat(64),
    utterances: [{
      shotId: 's1', text: 'Tỉ lệ 1,6cm, rồi lực thủy triều.', normalizedText: 'Tỉ lệ 1,6cm, rồi lực thủy triều.',
      captions: [
        ...captions('Tỉ', ' lệ', ' 1,6', 'cm,'),
        ...captions(' rồi', ' lực', ' thủy', ' triều.').map((caption) => ({
          ...caption, startMs: caption.startMs + 600, endMs: caption.endMs + 600, timestampMs: caption.startMs + 600,
        })),
      ],
      voiceId: EXPLAINER_VOICE_ID, model: 'vieneu-v3-turbo', paramsHash: 'b'.repeat(64),
      audioPath, durationMs, sampleRate: 48_000, timingSource: 'aligned-vo',
    }],
  };
}

test('emphasis exposes restored words, multiword phrases, shot-local pauses and repeated anchors', () => {
  const vo = manifest();
  const [result] = extractManifestEmphasis(vo, { s1: ['lực thủy triều', '1,6 cm', 'THỦY', 'không tồn tại'] });
  assert.equal(result.shotId, 's1');
  assert.equal(result.diagnostics.usableAlignment, true);
  assert.deepEqual(result.emphasis.map(({ startMs, endMs, precision }) => [startMs, endMs, precision]), [
    [700, 975, 'phrase'], [200, 375, 'phrase'], [800, 875, 'word'],
  ]);
  assert.deepEqual(result.pauses.map(({ startMs, endMs, kind }) => [startMs, endMs, kind]), [
    [375, 600, 'between'], [975, 1200, 'trailing'],
  ]);
  assert.deepEqual(result.diagnostics.unmatchedAnchors, ['không tồn tại']);
  assert.equal(result.wordSpans.length, 8);
  const repeat = extractEmphasisCues({ captions: captions('Sao', ' sao'), durationMs: 300,
    timingSource: 'aligned-vo', anchors: ['sao'] });
  assert.deepEqual(repeat.emphasis.map(({ occurrence, startMs }) => [occurrence, startMs]), [[1, 0], [2, 100]]);
});

test('merged, low-confidence, synthetic and invalid alignment stay at fallback precision', () => {
  const merged = captions('Đây', ' là lực thủy triều.', ' Sau', ' đó.');
  const input = { captions: merged, durationMs: 500, timingSource: 'aligned-vo' as const, anchors: ['lực thủy triều'] };
  const partial = extractEmphasisCues(input);
  assert.equal(partial.emphasis[0].reason, 'partial-caption');
  assert.deepEqual([partial.emphasis[0].startMs, partial.emphasis[0].endMs], [0, 175]);
  merged[1].confidence = 0.25;
  const low = extractEmphasisCues(input);
  assert.deepEqual(low.diagnostics.lowConfidenceIndices, [1]);
  assert.equal(low.emphasis[0].reason, 'low-confidence');
  merged[1].confidence = null;
  assert.equal(extractEmphasisCues(input).emphasis[0].reason, 'unknown-confidence');
  const synthetic = extractEmphasisCues({ ...input, timingSource: 'synthetic' });
  assert.equal(synthetic.emphasis[0].timingSource, 'synthetic');
  assert.equal(synthetic.emphasis[0].precision, 'phrase-fallback');
  assert.equal(synthetic.wordSpans.length, 0);
  const unavailable = extractEmphasisCues({ ...input, text: 'Đây là lực thủy triều.', captions: [] });
  assert.equal(unavailable.emphasis[0].timingSource, 'unavailable');
  assert.equal(unavailable.emphasis[0].endMs, 500);
  const invalid = extractEmphasisCues({ ...input, captions: [merged[0], { ...merged[1], startMs: 20 }] });
  assert.deepEqual(invalid.diagnostics.invalidCaptionIndices, [1]);
  assert.equal(invalid.diagnostics.usableAlignment, false);
});

test('all character events have dedicated restrained SFX and strict time-based cooldowns', () => {
  const options = { fps: 30, audioRegistry: registry, minGapFrames: 0 };
  const expected = [
    'float', 'jump', 'land', 'flyby', 'appear', 'surprise', 'interact', 'contact', 'crown-bounce',
    'science-reveal', 'brand-signature',
  ].map((suffix) => 'tomhung-' + suffix);
  const markers = CharacterSfxEventTypeSchema.options.map((characterEvent, index) =>
    MotionEventMarkerSchema.parse({ characterEvent, type: 'character-reaction', frame: index * 120, intensity: 1 }));
  const cues = mapMotionEventMarkersToSfx(markers, options);
  assert.deepEqual(cues.map(({ type }) => type), expected);
  assert.ok(cues.every(({ volume }) => volume > 0 && volume <= 0.28));
  for (const fps of [24, 30, 60]) {
    for (const marker of markers) {
      const cooldown = Math.ceil(CHARACTER_SFX[marker.characterEvent!].cooldownMs * fps / 1000);
      const burst = [cooldown, cooldown - 1, 0].map((frame) => ({ ...marker, frame }));
      assert.deepEqual(mapMotionEventMarkersToSfx(burst, { ...options, fps }).map(({ frame }) => frame), [0, cooldown]);
    }
  }
  const [first, second] = markers;
  const burst = [
    { ...second, frame: 6, pan: -0.5 }, { ...second, frame: 5 }, { ...first, frame: 0 },
    { ...first, frame: 0, characterEvent: undefined },
  ];
  const throttled = mapMotionEventMarkersToSfx(burst, { ...options, minGapFrames: 1 });
  assert.deepEqual(throttled.map(({ frame, pan }) => [frame, pan]), [[0, undefined], [6, -0.5]]);
  assert.deepEqual(mapMotionEventMarkersToSfx([...burst].reverse(), { ...options, minGapFrames: 1 }), throttled);
});

test('the 11 dedicated source WAVs have documented provenance, distinct PCM and peak headroom', async () => {
  const signatures = new Set<string>();
  for (const { assetId } of Object.values(CHARACTER_SFX)) {
    const asset = registry.sfx.find(({ id }) => id === assetId)!;
    assert.ok(asset, assetId);
    assert.equal(asset.license, 'ORIGINAL-INTERNAL');
    assert.equal(asset.version, '1.0.0');
    assert.deepEqual(asset.compatibleRigs, ['cosmic-motion-v1']);
    assert.equal(asset.source, 'scripts/audio/make_tomhung_sfx.py');
    assert.equal(asset.preview, 'public/' + asset.path);
    const wav = await inspectWav(path.join(root, asset.preview));
    assert.deepEqual([wav.channels, wav.sampleRate, wav.bitsPerSample, wav.clippedSamples], [2, 48000, 16, 0]);
    assert.equal(wav.durationMs, asset.durationMs);
    assert.ok(wav.samplePeakDbfs !== null && wav.samplePeakDbfs < -8, asset.id);
    assert.ok(!signatures.has(wav.signature), asset.id);
    signatures.add(wav.signature);
    if (asset.id === 'tomhung-brand-signature') assert.equal(wav.durationMs, 900);
  }
});

function wav(tone: (frame: number) => number, lengthMs = 1_200) {
  const frames = lengthMs * 48;
  const buffer = Buffer.alloc(44 + frames * 4);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(48_000, 24);
  buffer.writeUInt32LE(192_000, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(frames * 4, 40);
  for (let frame = 0; frame < frames; frame++) {
    const value = Math.round(tone(frame) * 32767);
    buffer.writeInt16LE(value, 44 + frame * 4);
    buffer.writeInt16LE(value, 46 + frame * 4);
  }
  return buffer;
}

const tone = (amplitude: number, hz = 1000) => (frame: number) => amplitude * Math.sin(2 * Math.PI * frame * hz / 48_000);
const fixture = { written: 'ESA: 3 cm.', spoken: 'ê ét a: 3 xen ti mét.',
  captions: captions('ê', ' ét', ' a:', ' 3', ' xen', ' ti', ' mét.') };
const motion = {
  fps: 30,
  expected: [{ globalFrame: 20, sfxAssetId: 'tomhung-jump' }],
  cues: [{ globalFrame: 22, sfxAssetId: 'tomhung-jump', volume: 0.2 }],
};

test('Level 6 verifies a deterministic mix, exact-boundary gesture sync, pauses and narration headroom', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'audio-10c-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const masterPath = path.join(dir, 'master.wav');
  const repeatMixPath = path.join(dir, 'repeat.wav');
  const voiceStemPath = path.join(dir, 'vo.wav');
  const backgroundStemPath = path.join(dir, 'bed.wav');
  const pcm = wav(tone(0.172));
  await Promise.all([
    fs.writeFile(masterPath, pcm), fs.writeFile(repeatMixPath, pcm),
    fs.writeFile(voiceStemPath, wav(tone(0.155))), fs.writeFile(backgroundStemPath, wav(tone(0.014, 250))),
  ]);
  const result = await auditLevel6Audio({
    masterPath, repeatMixPath, voiceStemPath, backgroundStemPath, publicDir: dir, manifest: manifest(),
    pronunciationFixtures: [fixture], emphasisByShot: { s1: ['lực thủy triều'] }, motion,
  });
  assert.equal(result.status, ffmpegAvailable ? 'pass' : 'incomplete', JSON.stringify(result.issues));
  assert.equal(result.pass, ffmpegAvailable);
  assert.ok(result.minimumHeadroomDb! > 20);
  assert.equal(result.master?.signature, (await inspectWav(repeatMixPath)).signature);
  if (ffmpegAvailable) assert.ok(Math.abs(result.loudness!.integratedLufs + 16) < 1);
});

test('Level 6 catches clipped, malformed and missing WAVs, masking, dead air, bad pronunciations and timing failures', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'audio-10c-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const masterPath = path.join(dir, 'master.wav');
  const voiceStemPath = path.join(dir, 'bad-alignment.wav');
  const backgroundStemPath = path.join(dir, 'bed.wav');
  const malformed = path.join(dir, 'malformed.wav');
  const oscillator = tone(0.9);
  const voice = tone(0.05);
  await Promise.all([
    fs.writeFile(masterPath, wav((frame) => frame === 0 ? 1 : oscillator(frame), 3500)),
    fs.writeFile(voiceStemPath, wav((frame) => frame >= 4800 && frame < 148800 ? 0 : voice(frame), 3500)),
    fs.writeFile(backgroundStemPath, wav(tone(0.2), 3500)),
    fs.writeFile(malformed, Buffer.from('RIFF')),
  ]);
  const vo = manifest('bad-alignment.wav', 3500);
  vo.utterances[0].captions[5].confidence = 0.1;
  const result = await auditLevel6Audio({
    masterPath, voiceStemPath, backgroundStemPath, publicDir: dir, manifest: vo, expectedMixSignature: 'c'.repeat(64),
    requiredAudioPaths: [path.join(dir, 'missing.wav'), malformed],
    emphasisByShot: { s1: ['lực thủy triều', 'missing phrase'] }, pronunciationFixtures: [{ ...fixture, spoken: 'sai' }],
    motion: {
      ...motion,
      cues: [
        { globalFrame: 25, sfxAssetId: 'tomhung-jump', volume: 0.4 },
        { globalFrame: 29, sfxAssetId: 'tomhung-jump', volume: 0.2 },
      ],
    },
  });
  assert.equal(result.status, 'fail');
  assert.equal(result.pass, false);
  const codes = result.issues.map(({ code }) => code);
  for (const code of [
    'SAMPLE_CLIPPING', 'SAMPLE_PEAK', 'MISSING_AUDIO', 'INVALID_WAV', 'NARRATION_MASKING', 'DEAD_AIR',
    'PRONUNCIATION_FIXTURE', 'EMPHASIS_UNMATCHED', 'ALIGNMENT_FALLBACK', 'GESTURE_SFX_DESYNC',
    'SFX_COOLDOWN', 'CHARACTER_SFX_GAIN', 'MIX_SIGNATURE_MISMATCH',
  ]) assert.ok(codes.includes(code), code);
  if (ffmpegAvailable) {
    assert.ok(codes.includes('TRUE_PEAK'));
    assert.ok(codes.includes('INTEGRATED_LOUDNESS'));
  }
});

test('missing QA evidence never becomes a pass', async () => {
  const result = await auditLevel6Audio({ masterPath: path.join(root, 'public/sfx/tomhung-brand-signature.wav'), ffmpeg: false });
  assert.equal(result.pass, false);
  assert.equal(result.status, 'incomplete');
  assert.equal(result.loudness, null);
  assert.ok(result.issues.some(({ code }) => code === 'SFX_SYNC_UNVERIFIED'));
});

test('EBU R128 detects intersample peaks below the PCM clipping rail', { skip: !ffmpegAvailable }, async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'audio-10c-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const masterPath = path.join(dir, 'intersample.wav');
  await fs.writeFile(masterPath, wav((frame) => 0.97 * Math.sin(Math.PI / 4 + frame * Math.PI / 2)));
  const result = await auditLevel6Audio({ masterPath });
  assert.ok(result.master!.samplePeakDbfs! < -1);
  assert.equal(result.master!.clippedSamples, 0);
  assert.ok(result.issues.some(({ code }) => code === 'TRUE_PEAK'), JSON.stringify(result.loudness));
});
