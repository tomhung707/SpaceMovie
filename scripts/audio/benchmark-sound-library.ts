import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { validateProjectAssets } from '../../contracts/validate.ts';
import { hash, root, writeAtomic } from '../../src/audio/local-runtime.ts';
import { buildAvailableCinematicPlan, formatAudioReport, mixCinematic } from '../../src/audio/mix/render-cinematic.ts';
import { CinematicAudioRegistrySchema } from '../../src/audio/mix/sound-library.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';

const outputDir = path.join(root, 'out', 'phase6b', 'canary');
const publicDir = path.join(root, 'public');
const readJson = async (relative: string): Promise<unknown> => JSON.parse(await fs.readFile(path.join(root, relative), 'utf8'));
const [audioJson, visualJson] = await Promise.all([readJson('assets/audio.registry.json'), readJson('assets/visual.registry.json')]);
const registry = CinematicAudioRegistrySchema.parse(audioJson);
const visualRegistry = VisualRegistrySchema.parse(visualJson);
const walk = { durationFrames: 112, silent: true, character: 'traveler', motion: 'walk', expression: 'neutral' };
const brief = BriefSchema.parse({
  schemaVersion: '2.0', id: 'phase6b-sound-canary', title: 'TomHưng sound library canary',
  width: 1920, height: 1080, fps: 30, seed: 606, style: 'cinematic-pixel-v1', timingSource: 'synthetic',
  caption: { fontFamily: 'Arial', fontSize: 42, color: '#FFFFFF', highlight: '#FFE7BB', outline: '#000000', outlineWidth: 3 },
  captionMode: 'off', qualityProfile: 'preview', showProgressBar: false, showTitleBanner: false,
  shots: [
    {
      ...walk, id: 'grass', background: 'forest', camera: 'wide', lighting: 'night',
      characters: [{ id: 'traveler', motion: 'walk', expression: 'neutral', facing: 'right', position: { x: 2.3, y: 0, z: 1.3 } }],
      audioCues: { surface: 'grass', ambience: 'forest-wind-ambience', scoreMood: 'mystery-intro-score' },
    },
    {
      ...walk, id: 'dirt', background: 'forest', camera: 'tracking', lighting: 'moonlight',
      characters: [{ id: 'traveler', motion: 'walk', expression: 'neutral', facing: 'back', position: { x: 0.2, y: 0, z: 1.3 } }],
      audioCues: { surface: 'dirt', ambience: 'night-village-ambience', scoreMood: 'mystery-intro-score' },
    },
    {
      ...walk, id: 'wood', background: 'inn', camera: 'medium', lighting: 'lantern',
      characters: [{ id: 'traveler', motion: 'walk', expression: 'neutral', facing: 'right', position: { x: -1.5, y: 0, z: 3.5 } }],
      audioCues: { surface: 'wood', ambience: 'inn-hearth-ambience', scoreMood: 'mystery-intro-score' },
    },
    {
      ...walk, id: 'stone', durationFrames: 172, background: 'ancient-ruins', camera: 'close-up', lighting: 'moonlight',
      vfx: ['rain'],
      transitionIn: { type: 'fade', overlapFrames: 7 },
      audioCues: {
        surface: 'stone', ambience: 'rain-eaves-ambience', scoreMood: 'lantern-tension-score',
        cinematicSfx: [
          { id: 'tomhung-compass-click', frame: 13, pan: -0.45, distance: 1 },
          { id: 'tomhung-compass-activate', frame: 38, pan: 0.2, distance: 1.6 },
          { id: 'tomhung-compass-anomaly', frame: 82, pan: 0.35, distance: 2.7 },
        ],
      },
    },
  ],
});
const validation = validateProjectAssets(brief, visualRegistry, registry);
assert.ok(validation.ok, JSON.stringify(validation));
const timeline = compileTimeline(buildStoryboard(brief), { audioRegistry: registry, visualRegistry, contactExtractor: extractMotionContacts });
const writeJson = (name: string, value: unknown) => writeAtomic(path.join(outputDir, name), `${JSON.stringify(value, formatAudioReport, 2)}\n`);
await Promise.all([
  writeJson('brief.json', brief), writeJson('timeline.json', timeline),
  writeJson('preview-props.json', { timeline, qualityProfile: 'preview' }),
]);

const plan = await buildAvailableCinematicPlan(timeline, registry, publicDir);
assert.deepEqual(plan.unavailableVariants, [], 'Build the full Phase 6B library before running this benchmark');
const sampleRate = timeline.fps * plan.samplesPerFrame;
const idForPath = new Map(registry.sfx.map((asset) => [path.resolve(publicDir, asset.path), asset.id]));
const selectedTakes = Object.fromEntries(timeline.shots.map((shot) => {
  const frames = new Set(timeline.sfxCues.filter((cue) => cue.shotId === shot.id && cue.source === 'motion-contact').map((cue) => cue.globalFrame));
  return [shot.id, plan.tracks.foley.filter((clip) => frames.has(clip.start / plan.samplesPerFrame)).map((clip) => idForPath.get(clip.filename))];
}));
const reverb = plan.tracks.cinematicSfx.flatMap((clip) => clip.reverb ? [{
  id: idForPath.get(clip.filename), preset: clip.reverb.preset,
  tailMs: (clip.end - clip.start - clip.reverb.dryLength) * 1_000 / sampleRate,
}] : []);
const crossfadesMs = plan.tracks.ambience.slice(1).map((incoming, i) => (plan.tracks.ambience[i].end - incoming.start) * 1_000 / sampleRate);
assert.deepEqual(crossfadesMs, [500, 500, 500]);
assert.ok(Object.values(selectedTakes).every((takes) => new Set(takes).size === 3));
assert.deepEqual(reverb, [{ id: 'tomhung-compass-anomaly', preset: 'stone-hall', tailMs: 337 }]);

async function render(attempt: number) {
  const start = performance.now();
  const output = path.join(outputDir, `master-${attempt}.wav`);
  const encodedOutput = path.join(outputDir, `delivery-${attempt}.m4a`);
  const mix = await mixCinematic({
    timeline, registry, publicDir, output, encodedOutput,
    ...(attempt === 1 ? { stemsDir: path.join(outputDir, 'stems') } : {}),
  });
  const elapsedMs = Math.round(performance.now() - start);
  const [pcm, aac] = await Promise.all([fs.readFile(output), fs.readFile(encodedOutput)]);
  return { elapsedMs, pcmSha256: hash(pcm), aacSha256: hash(aac), pcmBytes: pcm.length, aacBytes: aac.length, ...mix };
}
const first = await render(1);
const second = await render(2);
const deterministic = first.pcmSha256 === second.pcmSha256 && first.aacSha256 === second.aacSha256;
const report = { timingSource: timeline.timingSource, frames: timeline.totalFrames, seconds: timeline.totalFrames / timeline.fps,
  selectedTakes, reverb, crossfadesMs, deterministic, runs: [first, second] };
await writeJson('report.json', report);
assert.ok(deterministic, 'The two local cinematic renders produced different audio hashes');
console.log(JSON.stringify(report, formatAudioReport, 2));
