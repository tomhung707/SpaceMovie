import { verifyLoudness } from '../../src/audio/mix/ffmpeg.ts';

const [filename] = process.argv.slice(2);
if (!filename) throw new Error('Usage: node scripts/audio/loudness.ts <audio-or-video-file>');
const result = verifyLoudness(filename);
console.log(JSON.stringify(result, (_, value) => typeof value === 'number' && !Number.isFinite(value) ? String(value) : value, 2));
if (!result.pass) process.exitCode = 1;
