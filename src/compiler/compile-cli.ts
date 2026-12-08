import fs from 'node:fs';
import path from 'node:path';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { validateProjectAssets } from '../../contracts/validate.ts';
import { extractMotionContacts } from '../visual/motions/contacts.ts';
import { buildStoryboard } from './storyboard-builder.ts';
import { compileTimeline } from './timeline-compiler.ts';

function readJson(filePath: string): unknown {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function main() {
  const args = process.argv.slice(2);
  const briefPath = path.resolve(process.cwd(), args[0] ?? 'projects/demo/brief.json');
  const projectDir = path.dirname(briefPath);

  const brief = BriefSchema.parse(readJson(briefPath));
  const visualRegistry = VisualRegistrySchema.parse(
    readJson(path.resolve(process.cwd(), 'assets/visual.registry.json')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    readJson(path.resolve(process.cwd(), 'assets/audio.registry.json')),
  );

  const assetReport = validateProjectAssets(brief, visualRegistry, audioRegistry);
  if (!assetReport.ok) {
    console.error('Asset validation failed:', JSON.stringify(assetReport, null, 2));
    process.exit(1);
  }

  const voManifestPath = path.join(projectDir, 'vo.manifest.json');
  const voManifest = fs.existsSync(voManifestPath)
    ? VoManifestSchema.parse(readJson(voManifestPath))
    : undefined;

  const storyboard = buildStoryboard(brief, voManifest);
  const timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  const storyboardOut = path.join(projectDir, 'storyboard.json');
  const timelineOut = path.join(projectDir, 'timeline.json');
  fs.writeFileSync(storyboardOut, `${JSON.stringify(storyboard, null, 2)}\n`, 'utf8');
  fs.writeFileSync(timelineOut, `${JSON.stringify(timeline, null, 2)}\n`, 'utf8');

  console.log(
    `Compiled "${timeline.briefId}" (${timeline.timingSource}): ${timeline.shots.length} shots, ${timeline.totalFrames} frames (${(timeline.totalDurationMs / 1000).toFixed(2)}s), ${timeline.sfxCues.length} SFX cues.`,
  );
}

main();
