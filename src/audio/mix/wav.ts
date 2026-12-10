import { hash } from '../local-runtime.ts';

const toDb = (amplitude: number) => 20 * Math.log10(amplitude);

export function decodeWav(wav: Buffer) {
  const invalid = () => new Error('Invalid or unsupported RIFF/WAVE PCM');
  if (wav.length < 12 || wav.toString('ascii', 0, 4) !== 'RIFF' ||
      wav.toString('ascii', 8, 12) !== 'WAVE' || wav.readUInt32LE(4) !== wav.length - 8) throw invalid();

  let format: Buffer | undefined;
  let pcm: Buffer | undefined;
  for (let offset = 12; offset < wav.length;) {
    if (offset + 8 > wav.length) throw invalid();
    const name = wav.toString('ascii', offset, offset + 4);
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    offset = end + (size % 2);
    if (offset > wav.length) throw invalid();
    if (name === 'fmt ') {
      if (format) throw invalid();
      format = wav.subarray(start, end);
    }
    if (name === 'data') {
      if (pcm) throw invalid();
      pcm = wav.subarray(start, end);
    }
  }
  if (!format || format.length < 16 || !pcm?.length) throw invalid();
  const channels = format.readUInt16LE(2);
  const sampleRate = format.readUInt32LE(4);
  const frameBytes = format.readUInt16LE(12);
  const bitsPerSample = format.readUInt16LE(14);
  let codec = format.readUInt16LE(0);
  let validBits = bitsPerSample;
  let channelMask = channels === 1 ? 4 : 3;
  if (codec === 0xfffe) {
    if (format.length < 40 || format.readUInt16LE(16) < 22 ||
        format.toString('hex', 28, 40) !== '00001000800000aa00389b71') throw invalid();
    validBits = format.readUInt16LE(18);
    channelMask = format.readUInt32LE(20) || channelMask;
    codec = format.readUInt32LE(24);
  }
  const float = codec === 3 && bitsPerSample === 32 && validBits === 32;
  const integer = codec === 1 && [16, 24, 32].includes(bitsPerSample);
  if ((!float && !integer) || (channels !== 1 && channels !== 2) || sampleRate < 1 ||
    validBits < 1 || validBits > bitsPerSample || frameBytes !== bitsPerSample / 8 * channels ||
    format.readUInt32LE(8) !== frameBytes * sampleRate || pcm.length % frameBytes !== 0) throw invalid();

  const bytes = bitsPerSample / 8;
  const integerScale = 2 ** (bitsPerSample - 1);
  const positiveRail = integer ? 1 - 2 ** (1 - validBits) : 1;
  const frames = pcm.length / frameBytes;
  const data = pcm;
  const sample = float
    ? (offset: number) => data.readFloatLE(offset)
    : (offset: number) => data.readIntLE(offset, bytes) / integerScale;
  let peak = 0;
  let clippedSamples = 0;
  for (let offset = 0; offset < data.length; offset += bytes) {
    const value = sample(offset);
    if (!Number.isFinite(value)) throw new Error('Non-finite float WAV sample');
    peak = Math.max(peak, Math.abs(value));
    if (value >= positiveRail || value <= -1) clippedSamples++;
  }

  const signature = hash(Buffer.concat([
    Buffer.from([codec, channels, bitsPerSample, validBits]),
    Buffer.from(sampleRate + ':' + channelMask + ':', 'ascii'), data,
  ]));
  return {
    stats: { channels, sampleRate, bitsPerSample, validBits, frames, durationMs: frames * 1000 / sampleRate,
      samplePeakDbfs: peak === 0 ? null : toDb(peak), clippedSamples, silent: peak === 0, signature },
    peak(start: number, end: number) {
      let peak = 0;
      for (let offset = start * frameBytes; offset < end * frameBytes; offset += bytes) {
        peak = Math.max(peak, Math.abs(sample(offset)));
      }
      return peak;
    },
    rms(start: number, end: number) {
      let sum = 0;
      for (let offset = start * frameBytes; offset < end * frameBytes; offset += bytes) sum += sample(offset) ** 2;
      return Math.sqrt(sum / ((end - start) * channels));
    },
  };
}

export type DecodedWav = ReturnType<typeof decodeWav>;
