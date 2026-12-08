import fs from 'node:fs';
import path from 'node:path';
import { analyzeReferenceVideo } from '../../src/reference/analyzer.ts';
import { extractStyleDna } from '../../src/reference/style-dna-extractor.ts';
import { generateStyleSkillArtifacts } from '../../src/reference/style-skill-generator.ts';
import type { DataOrigin } from '../../src/reference/types.ts';

function getArg(prefix: string): string | undefined {
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

function main() {
  const positional = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const videoPath = positional[0] ?? 'out/demo-preview.mp4';
  const dataOrigin = (getArg('--data-origin=') ??
    'self-rendered-demo-test') as DataOrigin;
  const outDir = path.resolve(
    process.cwd(),
    getArg('--out=') ?? 'out/reference-demo-test',
  );
  const styleId = getArg('--style-id=') ?? 'demo-study-v1';
  const styleName = getArg('--style-name=') ?? 'Demo Study V1';
  const engine = (getArg('--engine=') ?? 'auto') as 'auto' | 'rea-video' | 'ffmpeg';
  const forceRefresh = process.argv.includes('--force');

  const analysisResult = analyzeReferenceVideo({
    videoPath,
    dataOrigin,
    engine,
    forceRefresh,
  });

  const dna = extractStyleDna([analysisResult.analysis], {
    dnaId: `${styleId}-dna`,
    targetDimension: '2d',
  });

  const artifacts = generateStyleSkillArtifacts(dna, {
    styleId,
    styleName,
    outDir,
  });

  fs.writeFileSync(
    path.join(outDir, 'analysis.json'),
    `${JSON.stringify(analysisResult.analysis, null, 2)}\n`,
    'utf8',
  );
  fs.writeFileSync(
    path.join(outDir, 'style-dna.json'),
    `${JSON.stringify(dna, null, 2)}\n`,
    'utf8',
  );

  console.log(
    JSON.stringify(
      {
        videoPath,
        engine: analysisResult.analysis.engine,
        dataOrigin,
        cacheHit: analysisResult.cacheHit,
        dependencyHash: analysisResult.dependencyHash,
        shots: analysisResult.analysis.summary.shots.length,
        outDir,
        stylePackPath: artifacts.stylePackPath,
        skillMdPath: artifacts.skillMdPath,
      },
      null,
      2,
    ),
  );
}

main();
