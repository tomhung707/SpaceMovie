import fs from 'node:fs';
import path from 'node:path';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { generateProductionBrief } from '../../src/brief/brief-generator.ts';

function readJson(p: string): unknown {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function main() {
  const args = process.argv.slice(2);
  const inputPath = path.resolve(
    process.cwd(),
    args[0] ?? 'fixtures/brief/sample-60s-prompt-input.json',
  );
  const outDir = path.resolve(process.cwd(), args[1] ?? 'out/brief-60s-test');

  const visualRegistry = VisualRegistrySchema.parse(
    readJson(path.resolve(process.cwd(), 'assets/visual.registry.json')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    readJson(path.resolve(process.cwd(), 'assets/audio.registry.json')),
  );

  const result = generateProductionBrief(readJson(inputPath), {
    visualRegistry,
    audioRegistry,
  });

  fs.mkdirSync(outDir, { recursive: true });
  const briefPath = path.join(outDir, 'brief.json');
  const storyboardPath = path.join(outDir, 'storyboard.json');
  const assetReportPath = path.join(outDir, 'asset-report.json');

  fs.writeFileSync(briefPath, `${JSON.stringify(result.brief, null, 2)}\n`, 'utf8');
  fs.writeFileSync(
    storyboardPath,
    `${JSON.stringify(result.storyboard, null, 2)}\n`,
    'utf8',
  );
  fs.writeFileSync(
    assetReportPath,
    `${JSON.stringify(result.assetReport, null, 2)}\n`,
    'utf8',
  );

  console.log(
    JSON.stringify(
      {
        briefId: result.brief.id,
        shots: result.brief.shots.length,
        estimatedDurationSec: result.estimatedDurationSec,
        timingSource: result.brief.timingSource,
        assetCheckOk: result.assetReport.ok,
        outDir,
      },
      null,
      2,
    ),
  );
}

main();
