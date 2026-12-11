import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import { AUDIO_MIX_PRESETS } from '../../src/audio/mix/audio-presets.ts';
import { measureLoopSeam } from '../../src/audio/mix/master-qc.ts';
import { applySoundDirection } from '../../src/audio/sound-director.ts';
import { runAudioQaV2 } from '../../src/audio/audio-qa-v2.ts';

const ROOT = process.cwd();
const registry = AudioRegistrySchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/audio.registry.json'), 'utf8')));

test('new Phase 13B cosmic SFX files are valid 48 kHz stereo PCM WAVs with unique hashes', () => {
  const newIds = ['cosmic-riser', 'cosmic-digital-tick', 'cosmic-energy-pulse', 'cosmic-sweep-wide'];
  const hashes = new Set<string>();
  for (const id of newIds) {
    const asset = registry.sfx.find((s) => s.id === id);
    assert.ok(asset, `Missing registry entry for ${id}`);
    assert.equal(asset.license, 'ORIGINAL-INTERNAL');
    const wavPath = path.join(ROOT, 'public', asset.path);
    assert.ok(fs.existsSync(wavPath), `Missing WAV file at ${wavPath}`);
    const bytes = fs.readFileSync(wavPath);
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.readUInt16LE(22), 2, `${id} must be stereo`);
    assert.equal(bytes.readUInt32LE(24), 48000, `${id} must be 48 kHz`);
    assert.equal(bytes.readUInt16LE(34), 16, `${id} must be 16-bit PCM`);
    hashes.add(createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(hashes.size, 4, 'All 4 Phase 13B SFX WAVs must have distinct hashes');
});

test('AUDIO_MIX_PRESETS preserves original-soft legacy values and raises Balanced/Energetic cleanly', () => {
  assert.equal(AUDIO_MIX_PRESETS['original-soft'].scoreGain, 0.038);
  assert.equal(AUDIO_MIX_PRESETS['original-soft'].ambienceGain, 0.016);
  assert.equal(AUDIO_MIX_PRESETS['original-soft'].maxSfxGainDb, -32);
  assert.ok(AUDIO_MIX_PRESETS['cinematic-balanced'].scoreGain > AUDIO_MIX_PRESETS['original-soft'].scoreGain);
  assert.ok(AUDIO_MIX_PRESETS['cinematic-energetic'].scoreGain > AUDIO_MIX_PRESETS['cinematic-balanced'].scoreGain);
  assert.equal(AUDIO_MIX_PRESETS['cinematic-balanced'].autoSoundDirection, true);
});

test('applySoundDirection deterministically adds BGM and semantic non-spam SFX cues on Pilot 01 Venus', () => {
  const venusDir = path.join(ROOT, 'projects/cosmic-tai-sao-tren-sao-kim-mot-vong-tu-quay-la');
  const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(venusDir, 'brief.json'), 'utf8')));
  const timeline = CompiledTimelineSchema.parse(JSON.parse(fs.readFileSync(path.join(venusDir, 'timeline.json'), 'utf8')));

  const runA = applySoundDirection({ timeline, brief, registry, preset: 'cinematic-balanced', seed: 42 });
  const runB = applySoundDirection({ timeline, brief, registry, preset: 'cinematic-balanced', seed: 42 });

  assert.deepEqual(runA.sfxTimeline, runB.sfxTimeline);
  assert.equal(runA.summary.bgmPresent, true, 'BGM must be injected when brief omitted BGM');
  assert.ok((runA.timeline.scoreSpans?.length ?? 0) >= timeline.shots.length);
  assert.ok(runA.sfxTimeline.length >= 8, `Expected >= 8 directed/authored SFX cues, got ${runA.sfxTimeline.length}`);
  assert.ok(runA.sfxTimeline.every((e) => e.semanticTrigger.length > 0 && !e.semanticTrigger.includes('random')));
});

test('runAudioQaV2 flags inaudible BGM and preserves AUDIO_QA_INCOMPLETE transparently', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audio-qa-v2-test-'));
  try {
    const dur = 4;
    const mk = (name: string, expr: string) => {
      const p = path.join(tmpDir, name);
      execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `aevalsrc=${expr}:s=48000:c=stereo:d=${dur}`, '-c:a', 'pcm_s24le', p]);
      return p;
    };
    mk('dialogue.wav', '0.18*sin(2*PI*420*t)');
    mk('bgm.wav', '0.002*sin(2*PI*220*t)');
    mk('ambience.wav', '0.001*sin(2*PI*110*t)');
    mk('sfx.wav', '0.01*sin(2*PI*880*t)');
    mk('sfx-post-duck.wav', '0.007*sin(2*PI*880*t)');
    mk('underscore.wav', '0.002*sin(2*PI*220*t)');
    mk('background.wav', '0.007*sin(2*PI*220*t)');
    const masterPath = mk('master.wav', '0.18*sin(2*PI*420*t)');

    const report = await runAudioQaV2({
      masterPath,
      stemsDir: tmpDir,
      sfxTimeline: [
        { id: 'c1', shotId: 's1', globalFrame: 10, timeSec: 0.33, category: 'foreground', assetId: 'cosmic-pop', semanticTrigger: 'test', pan: 0, volume: 0.4, source: 'sound-director' },
      ],
      musicArc: [{ shotId: 's1', section: 'intro', assetId: 'cosmic-curiosity-bed', volume: 0.24, startSec: 0, endSec: 4 }],
      registry,
      preset: 'cinematic-balanced',
      masteringPreset: 'shorts-14lufs',
      alignmentStatus: 'AUDIO_QA_INCOMPLETE',
      durationSec: dur,
    });

    assert.equal(report.alignmentConfidenceStatus, 'AUDIO_QA_INCOMPLETE');
    assert.equal(report.humanListeningTest.executed, false);
    assert.equal(report.mixQualityStatus, 'FAIL');
    assert.ok(report.issues.some((i) => i.code === 'BGM_INAUDIBLE'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('user-supplied BGM tomhung-quirky-cosmic-bgm is canonical 48kHz stereo, passes loop seam QC, and works with preferredBgmAssetId', async () => {
  const bgm = registry.bgm.find((b) => b.id === 'tomhung-quirky-cosmic-bgm');
  assert.ok(bgm, 'tomhung-quirky-cosmic-bgm must be registered');
  assert.equal(bgm.license, 'USER-SUPPLIED');
  const wavPath = path.join(ROOT, 'public', bgm.path);
  assert.ok(fs.existsSync(wavPath), `Missing BGM WAV at ${wavPath}`);
  const seam = await measureLoopSeam(wavPath);
  assert.equal(seam.pass, true, `Loop seam QC failed: ${JSON.stringify(seam)}`);

  const venusDir = path.join(ROOT, 'projects/cosmic-tai-sao-tren-sao-kim-mot-vong-tu-quay-la');
  const brief = BriefSchema.parse(JSON.parse(fs.readFileSync(path.join(venusDir, 'brief.json'), 'utf8')));
  const timeline = CompiledTimelineSchema.parse(JSON.parse(fs.readFileSync(path.join(venusDir, 'timeline.json'), 'utf8')));
  const res = applySoundDirection({
    timeline,
    brief,
    registry,
    preset: 'cinematic-balanced',
    seed: 13,
    preferredBgmAssetId: 'tomhung-quirky-cosmic-bgm',
  });
  assert.deepEqual(res.summary.bgmAssets, ['tomhung-quirky-cosmic-bgm']);
  assert.ok((res.timeline.scoreSpans?.length ?? 0) === timeline.shots.length);
  assert.ok(res.timeline.scoreSpans?.every((s) => s.assetId === 'tomhung-quirky-cosmic-bgm'));
});
