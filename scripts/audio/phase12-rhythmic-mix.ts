import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';
import { inspectWav } from '../../src/audio/audio-qa.ts';
import { publicAudioPath } from '../../src/audio/mix/cinematic.ts';
import { ffmpeg, measureLoudness } from '../../src/audio/mix/ffmpeg.ts';
import {
  buildPhase12RhythmicSchedule, phase12Samples, PHASE12_MIN_HEADROOM_DB, PHASE12_SAMPLE_RATE,
  PHASE12_SFX_GAIN_CAP_DB, PHASE12_UNDERSCORE, type Phase12TimingMap,
} from '../../src/audio/phase12-rhythmic-events.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const publicDir = path.join(root, 'public');
const timingPath = 'out/phase12/shared-benchmark-pack/vo-timing-map.json';
const output = path.join(root, 'out/phase12/C-hybrid');
const sampleRate = PHASE12_SAMPLE_RATE;
const targetLufs = -14;
const peakLimitDbtp = -1;
const loudnessToleranceLu = 0.25;
const speechGateDbfs = -28;
const stereoFormat = `aresample=${sampleRate},aformat=sample_fmts=flt:channel_layouts=stereo`;
type Schedule = ReturnType<typeof buildPhase12RhythmicSchedule>;
type Benchmark = Phase12TimingMap & { m4AudioMasterWav?: string };

const seconds = (samples: number) => samples / sampleRate;
const db = (amplitude: number) => 20 * Math.log10(amplitude);
const gain = (dbValue: number) => 10 ** (dbValue / 20);
const rounded = (number: number) => Number(number.toFixed(3));
const readJson = async (filename: string): Promise<unknown> => JSON.parse(await fs.readFile(filename, 'utf8'));

function configureFfmpeg() {
  const probe = spawnSync('ffmpeg', ['-version'], { windowsHide: true });
  if ((probe.error as NodeJS.ErrnoException | undefined)?.code === 'ENOENT' && process.platform === 'win32' &&
      existsSync('C:/ffmpeg/bin/ffmpeg.exe')) {
    process.env.PATH = ['C:\\ffmpeg\\bin', process.env.PATH].filter(Boolean).join(path.delimiter);
  }
  ffmpeg(['-version']);
}

function endAt(samples: number) {
  return `apad=whole_len=${samples},atrim=end_sample=${samples}`;
}

function sumInputs(labels: string[], outputLabel: string) {
  return labels.map((label) => `[${label}]`).join('') +
    `amix=inputs=${labels.length}:duration=longest:normalize=0[${outputLabel}]`;
}

function pocketEnvelope(pocket: Schedule['silencePockets'][number]) {
  const start = pocket.startSample;
  const end = pocket.endSample;
  const attack = phase12Samples(pocket.attackMs);
  const release = phase12Samples(pocket.releaseMs);
  const floor = gain(pocket.depthDb);
  const ramp = (from: number, duration: number) => `(0.5-0.5*cos(PI*(n-${from})/${duration}))`;
  return `if(lt(n,${start - attack}),1,if(lt(n,${start}),1-${1 - floor}*${ramp(start - attack, attack)},` +
    `if(lt(n,${end}),${floor},if(lt(n,${end + release}),${floor}+${1 - floor}*${ramp(end, release)},1))))`;
}

async function renderStems(schedule: Schedule, temp: string) {
  const registry = AudioRegistrySchema.parse(await readJson(path.join(root, 'assets/audio.registry.json')));
  const { totalSamples, silencePockets } = schedule;
  const music = PHASE12_UNDERSCORE.music;
  const ambience = PHASE12_UNDERSCORE.ambience;
  const beds = [
    { ...music, asset: registry.bgm.find(({ id }) => id === music.assetId) },
    { ...ambience, asset: registry.ambience.find(({ id }) => id === ambience.assetId) },
  ];
  const sfx = new Map(registry.sfx.map((asset) => [asset.id, asset]));
  const verified = new Map<string, ReturnType<typeof inspectWav>>();
  async function verify(relative: string, minimumSamples: number, exact = false) {
    const filename = publicAudioPath(publicDir, relative);
    const check = verified.get(filename) ?? inspectWav(filename);
    verified.set(filename, check);
    const stats = await check;
    const samplesAtMixRate = Math.round(stats.frames * sampleRate / stats.sampleRate);
    if (stats.silent || samplesAtMixRate < minimumSamples || (exact && samplesAtMixRate !== minimumSamples)) {
      throw new Error(`Missing signal or unexpected WAV duration in ${relative}`);
    }
    return filename;
  }

  const inputs: string[] = [];
  const graph: string[] = [];
  function track(filename: string, filters: (string | undefined)[]) {
    const index = inputs.length / 2;
    inputs.push('-i', filename);
    const label = `clip${index}`;
    graph.push(`[${index}:a]${[stereoFormat, ...filters].filter(Boolean).join(',')}[${label}]`);
    return label;
  }

  const voiceTracks = [];
  for (const clip of schedule.voice) {
    const length = clip.endSample - clip.startSample;
    voiceTracks.push(track(await verify(clip.audioPath, clip.sourceSamples, true), [
      `atrim=end_sample=${length}`,
      clip.tailFadeSamples ? `afade=t=out:ss=${length - clip.tailFadeSamples}:ns=${clip.tailFadeSamples}` : undefined,
      `adelay=${clip.startSample}S:all=1`, endAt(totalSamples),
    ]));
  }
  graph.push(sumInputs(voiceTracks, 'voice'));

  const filters = silencePockets.map(pocketEnvelope).join('*');
  const closingSamples = phase12Samples(PHASE12_UNDERSCORE.closingFadeMs);
  const bedTracks = [];
  for (const { assetId, asset, gainDb, lowpassHz } of beds) {
    if (!asset?.loopable) throw new Error(`Missing registered loopable underscore asset ${assetId}`);
    const loopSamples = phase12Samples(asset.durationMs);
    bedTracks.push(track(await verify(asset.path, loopSamples, true), [
      `aloop=loop=-1:size=${loopSamples}`, `atrim=end_sample=${totalSamples}`, `lowpass=f=${lowpassHz}`,
      `aeval='val(ch)*${gain(gainDb)}*${filters}':c=stereo`,
      `afade=t=in:ns=${phase12Samples(PHASE12_UNDERSCORE.openingFadeMs)}:curve=hsin`,
      `afade=t=out:ss=${totalSamples - closingSamples}:ns=${closingSamples}:curve=hsin`,
    ]));
  }
  graph.push(sumInputs(bedTracks, 'underscore'));

  const cueTracks = [];
  for (const event of schedule.events) {
    const asset = sfx.get(event.assetId);
    if (!asset) throw new Error(`Missing registered SFX ${event.assetId}`);
    const length = event.endSample - event.startSample;
    const fadeOut = phase12Samples(event.fadeOutMs);
    cueTracks.push(track(await verify(asset.path, length), [
      `atrim=end_sample=${length}`, event.reverse ? 'areverse' : undefined,
      event.lowpassHz ? `lowpass=f=${event.lowpassHz}` : undefined,
      event.fadeInMs ? `afade=t=in:ns=${phase12Samples(event.fadeInMs)}:curve=hsin` : undefined,
      `afade=t=out:ss=${length - fadeOut}:ns=${fadeOut}:curve=hsin`,
      `volume=${event.gainDb}dB`, `adelay=${event.startSample}S:all=1`, endAt(totalSamples),
    ]));
  }
  graph.push(sumInputs(cueTracks, 'sfx'));
  const stems = {
    voice: path.join(temp, 'voice.f32'), underscore: path.join(temp, 'underscore.f32'), sfx: path.join(temp, 'sfx.f32'),
  };
  ffmpeg(['-v', 'error', '-xerror', ...inputs, '-filter_complex_threads', '1', '-filter_complex', graph.join(';'),
    ...Object.entries(stems).flatMap(([label, filename]) => ['-map', `[${label}]`, '-f', 'f32le', filename]),
  ]);
  return stems;
}

function floatInput(filename: string) {
  return ['-f', 'f32le', '-ar', String(sampleRate), '-ac', '2', '-i', filename];
}

function floatSamples(buffer: Buffer, totalSamples: number) {
  if (buffer.byteLength !== totalSamples * 2 * Float32Array.BYTES_PER_ELEMENT) {
    throw new Error('A stereo audit stem does not span the benchmark');
  }
  return new Float32Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / Float32Array.BYTES_PER_ELEMENT);
}

function rms(track: Float32Array, start: number, end: number, add?: Float32Array) {
  let power = 0;
  for (let i = start * 2; i < end * 2; i++) power += (track[i] + (add?.[i] ?? 0)) ** 2;
  return Math.sqrt(power / (2 * (end - start)));
}

function measureHeadroom(voice: Float32Array, underscore: Float32Array, sfx?: Float32Array) {
  const stats = { windows: 0, combinedDb: Infinity, underscoreDb: Infinity, sfxDb: Infinity, worstWindowStartSample: 0 };
  const block = phase12Samples(400);
  const step = phase12Samples(100);
  for (let start = 0; start + step <= voice.length / 2; start += step) {
    const end = Math.min(start + block, voice.length / 2);
    const speech = rms(voice, start, end);
    if (speech < gain(speechGateDbfs)) continue;
    stats.windows++;
    const combinedDb = db(speech / rms(underscore, start, end, sfx));
    if (combinedDb < stats.combinedDb) {
      stats.combinedDb = combinedDb;
      stats.worstWindowStartSample = start;
    }
    stats.underscoreDb = Math.min(stats.underscoreDb, db(speech / rms(underscore, start, end)));
    if (sfx) stats.sfxDb = Math.min(stats.sfxDb, db(speech / rms(sfx, start, end)));
  }
  if (!stats.windows || !Number.isFinite(stats.combinedDb)) throw new Error('Could not meter speech headroom');
  return stats;
}

function masterMix(premaster: string, wav: string, aac: string, schedule: Schedule) {
  let ceiling = -1.6;
  let target = targetLufs;
  for (let attempt = 0; attempt < 4; attempt++) {
    const settings = `I=${target}:TP=${ceiling}:LRA=11`;
    const passOne = ffmpeg(['-i', premaster, '-af', `loudnorm=${settings}:print_format=json`, '-f', 'null', '-']);
    const json = passOne.match(/\{[^{}]*"input_i"[^{}]*\}/s)?.[0];
    if (!json) throw new Error('FFmpeg did not report loudnorm pass-one measurements');
    const measured = JSON.parse(json);
    const fields = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'] as const;
    if (fields.some((field) => !Number.isFinite(Number(measured[field])))) {
      throw new Error('Invalid loudnorm pass-one measurements');
    }
    const options = `measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:` +
      `measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}`;
    ffmpeg(['-v', 'error', '-y', '-i', premaster, '-af',
      `loudnorm=${settings}:${options}:linear=true,aresample=${sampleRate},${endAt(schedule.totalSamples)}`,
      '-c:a', 'pcm_s16le', '-fflags', '+bitexact', wav]);
    ffmpeg(['-v', 'error', '-y', '-i', wav, '-c:a', 'aac', '-b:a', '128k',
      '-movie_timescale', String(sampleRate), '-movflags', '+faststart', aac]);
    const pcm = measureLoudness(wav);
    const delivery = measureLoudness(aac);
    const highPeak = Math.max(pcm.truePeakDbtp, delivery.truePeakDbtp);
    const lufsError = targetLufs - pcm.integratedLufs;
    if (highPeak <= peakLimitDbtp && Math.abs(lufsError) <= loudnessToleranceLu &&
        Math.abs(targetLufs - delivery.integratedLufs) <= loudnessToleranceLu) {
      return { pcm, aac: delivery, loudnormTruePeakTargetDbtp: ceiling };
    }
    if (highPeak > peakLimitDbtp) ceiling -= highPeak - peakLimitDbtp + 0.2;
    target += lufsError;
  }
  throw new Error('The WAV and AAC could not both meet the loudness and true-peak targets');
}

async function measureBaseline(timing: Benchmark, schedule: Schedule, temp: string) {
  if (!timing.m4AudioMasterWav || !existsSync(timing.m4AudioMasterWav)) return null;
  const master = timing.m4AudioMasterWav;
  // The Phase 11C M4 benchmark stores its audit stems alongside the rendered preview.
  const studioRoot = path.resolve(path.dirname(master), '../../..');
  const benchmark = path.join(studioRoot, 'out/phase11c-benchmarks/M4');
  const timelinePath = path.join(benchmark, 'timeline.json');
  const timeline = existsSync(timelinePath) ? await readJson(timelinePath) as {
    sfxCues: { sfxAssetId: string; globalFrame: number }[];
  } : null;
  const stems = ['dialogue', 'background'].map((label) => path.join(benchmark, 'stems', `${label}.wav`));
  let headroomDb = null;
  if (stems.every(existsSync)) {
    const [voice, backing] = await Promise.all(stems.map(async (input, index) => {
      const raw = path.join(temp, `baseline-${index}.f32`);
      ffmpeg(['-v', 'error', '-i', input, '-af', `${stereoFormat},${endAt(schedule.totalSamples)}`, '-f', 'f32le', raw]);
      return floatSamples(await fs.readFile(raw), schedule.totalSamples);
    }));
    headroomDb = measureHeadroom(voice, backing).combinedDb;
  }
  return { master, ...measureLoudness(master), headroomDb, cues: timeline?.sfxCues ?? null };
}

async function main() {
  configureFfmpeg();
  const timing = await readJson(path.join(root, timingPath)) as Benchmark;
  const schedule = buildPhase12RhythmicSchedule(timing);
  await fs.mkdir(output, { recursive: true });
  const temp = await fs.mkdtemp(path.join(output, '.mix-'));
  try {
    const stems = await renderStems(schedule, temp);
    const [voice, underscore, sfx] = await Promise.all(Object.values(stems).map(async (filename) =>
      floatSamples(await fs.readFile(filename), schedule.totalSamples)));
    const headroom = measureHeadroom(voice, underscore, sfx);
    // Use a 2 dB margin above the minimum for the common mastering pass.
    const backingGainDb = Math.min(0, headroom.combinedDb - PHASE12_MIN_HEADROOM_DB - 2);
    const headroomDb = {
      combined: rounded(headroom.combinedDb - backingGainDb),
      underscore: rounded(headroom.underscoreDb - backingGainDb),
      sfx: rounded(headroom.sfxDb - backingGainDb),
      worstWindowStartSec: seconds(headroom.worstWindowStartSample),
      activeWindows: headroom.windows,
    };
    const premaster = path.join(temp, 'premaster.wav');
    ffmpeg(['-v', 'error', ...Object.values(stems).flatMap(floatInput), '-filter_complex',
      `[1:a]volume=${backingGainDb}dB[m];[2:a]volume=${backingGainDb}dB[s];${sumInputs(['0:a', 'm', 's'], 'mix')}`,
      '-map', '[mix]', '-c:a', 'pcm_f32le', premaster]);
    const wavName = 'master-audio-c.wav';
    const aacName = 'master-audio-c.m4a';
    const wav = path.join(temp, wavName);
    const aac = path.join(temp, aacName);
    const metrics = masterMix(premaster, wav, aac, schedule);
    const inspected = await inspectWav(wav);
    if (inspected.sampleRate !== sampleRate || inspected.channels !== 2 || inspected.bitsPerSample !== 16 ||
        inspected.frames !== schedule.totalSamples || inspected.clippedSamples !== 0) {
      throw new Error('The mastered WAV failed sample count, format or clipping verification');
    }
    const baseline = await measureBaseline(timing, schedule, temp);
    const { events, silencePockets } = schedule;
    const pockets = silencePockets.map((pocket) => ({
      ...pocket,
      underscoreRmsDbfs: rounded(db(rms(underscore, pocket.startSample, pocket.endSample)) + backingGainDb),
      sfxSilent: rms(sfx, pocket.startSample, pocket.endSample) === 0,
    }));
    if (pockets.some((pocket) => !pocket.sfxSilent)) throw new Error('An SFX stem is audible in a silence pocket');
    const range = (entry: { startSample: number; endSample: number }) =>
      `${seconds(entry.startSample).toFixed(3)}–${seconds(entry.endSample).toFixed(3)} s`;
    const edits = events.filter((event) => event.edit).map((event) =>
      `- ${event.edit} \`${event.id}\` spans ${range(event)} across the ${seconds(event.cutSample).toFixed(3)} s cut.`);
    const comparison = baseline ? [
      `Baseline master \`${baseline.master}\`.`,
      '',
      '| Metric | Phase 11C M4 | Phase 12 C | Change |',
      '| --- | ---: | ---: | ---: |',
      `| Integrated loudness (LUFS) | ${baseline.integratedLufs} | ${metrics.pcm.integratedLufs} | ${rounded(metrics.pcm.integratedLufs - baseline.integratedLufs)} |`,
      `| True peak (dBTP) | ${baseline.truePeakDbtp} | ${metrics.pcm.truePeakDbtp} | ${rounded(metrics.pcm.truePeakDbtp - baseline.truePeakDbtp)} |`,
      baseline.headroomDb === null ? '' :
        `| Minimum VO over backing (dB) | ${rounded(baseline.headroomDb)} | ${headroomDb.combined} | ${rounded(headroomDb.combined - baseline.headroomDb)} |`,
      '',
      ...(baseline.cues ? [
        `Phase 11C timeline cues were ${baseline.cues.map((cue) =>
          `\`${cue.sfxAssetId}\` at ${(cue.globalFrame / schedule.fps).toFixed(3)} s`).join(', ')}.`,
      ] : ['Phase 11C timeline cue metadata was unavailable.']),
      'C uses three photon pings, a Proxima bridge and arrival, expansion ticks, and a layered payoff. Its cue schedule contains zero whooshes.',
    ] : ['The Phase 11C M4 master referenced by the timing map was unavailable for measurement.'];
    const report = [
      '# Phase 12 C rhythmic mix',
      '',
      `Duration is ${seconds(schedule.totalSamples).toFixed(3)} s (${schedule.totalFrames} frames at ${schedule.fps} fps, ${schedule.totalSamples} samples per channel).`,
      '',
      '| Output | Format | Integrated loudness | True peak |',
      '| --- | --- | ---: | ---: |',
      `| WAV | 48 kHz stereo PCM16 | ${metrics.pcm.integratedLufs} LUFS | ${metrics.pcm.truePeakDbtp} dBTP |`,
      `| M4A | 48 kHz stereo AAC, 128 kb/s target | ${metrics.aac.integratedLufs} LUFS | ${metrics.aac.truePeakDbtp} dBTP |`,
      '',
      `Minimum VO headroom is **${headroomDb.combined} dB** over combined backing, ${headroomDb.underscore} dB over music and ambience, and ${headroomDb.sfx} dB over SFX.`,
      `Measurements use ${headroomDb.activeWindows} active premaster windows (400 ms RMS, 100 ms hop, ${speechGateDbfs} dBFS VO gate). The lowest combined margin occurs at ${headroomDb.worstWindowStartSec} s.`,
      '',
      '## Transitions and breath pockets',
      '',
      ...edits,
      ...pockets.map((pocket) => `- ${range(pocket)} \`${pocket.id}\` lowers music and ambience by ${-pocket.depthDb} dB (${pocket.underscoreRmsDbfs} dBFS premaster RMS) with zero SFX. VO follows the timing map through both pockets.`),
      `- Payoff impact and chime enter together at ${seconds(events.find((event) => event.id === 'payoff-bloom')!.startSample).toFixed(3)} s. The underscore fades to zero across the final ${PHASE12_UNDERSCORE.closingFadeMs / 1000} s.`,
      '',
      '## Phase 11C M4 comparison',
      '',
      ...comparison,
      '',
    ].join('\n');
    const eventName = 'audio-events-c.json';
    const reportName = 'audio-comparison-report.md';
    await fs.writeFile(path.join(temp, eventName), JSON.stringify({
      schemaVersion: '1.0', timingPath, ...schedule, durationSec: seconds(schedule.totalSamples),
      silencePockets: pockets, underscore: PHASE12_UNDERSCORE, sfxGainCapDb: PHASE12_SFX_GAIN_CAP_DB,
      backingGainDb: rounded(backingGainDb), headroomDb, metrics,
    }, null, 2) + '\n');
    await fs.writeFile(path.join(temp, reportName), report);
    for (const filename of [wavName, aacName, eventName, reportName]) {
      await fs.rename(path.join(temp, filename), path.join(output, filename));
    }
    console.log(report);
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

await main();
