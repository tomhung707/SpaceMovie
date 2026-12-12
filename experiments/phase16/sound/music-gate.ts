import fs from 'node:fs';
import path from 'node:path';
import { musicReleaseReadiness, recordMusicMix, recordMusicPreview } from '../../../src/production/music-license.ts';

const [root, stash, preview] = process.argv.slice(2).map(x => path.resolve(x));
const registry = JSON.parse(fs.readFileSync(path.join(root, 'gate-registry.json'), 'utf8'));
const master = path.join(stash, 'master.wav');
recordMusicMix(root, stash, master, registry);
recordMusicPreview(root, stash, master, preview, registry);
const gate = musicReleaseReadiness(root, stash, master, preview, registry);
process.stdout.write(JSON.stringify(gate) + '\n');

