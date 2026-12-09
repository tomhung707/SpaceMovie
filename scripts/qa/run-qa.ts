import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { buildStoryboard } from '../../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { formatQaReportMarkdown, runProjectQa } from '../../src/qa/qa-runner.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';

function readJson(p: string): unknown {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function getArg(prefix: string): string | undefined {
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

function main() {
  const positional = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const briefPath = path.resolve(
    process.cwd(),
    positional[0] ?? 'projects/demo/brief.json',
  );
  const outDir = path.resolve(
    process.cwd(),
    getArg('--out=') ?? 'out/qa-report',
  );

  const visualRegistry = VisualRegistrySchema.parse(
    readJson(path.resolve(process.cwd(), 'assets/visual.registry.json')),
  );
  const audioRegistry = AudioRegistrySchema.parse(
    readJson(path.resolve(process.cwd(), 'assets/audio.registry.json')),
  );

  const start = performance.now();
  const brief = BriefSchema.parse(readJson(briefPath));
  const voManifestPath = path.join(path.dirname(briefPath), 'vo.manifest.json');
  const voManifest = fs.existsSync(voManifestPath)
    ? VoManifestSchema.parse(readJson(voManifestPath))
    : undefined;
  const storyboard = buildStoryboard(brief, voManifest);
  const timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });
  const compileTimeMs = performance.now() - start;

  const report = runProjectQa({
    brief,
    storyboard,
    timeline,
    visualRegistry,
    audioRegistry,
    compileTimeMs,
  });

  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'qa-report.json');
  const mdPath = path.join(outDir, 'qa-report.md');
  fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  fs.writeFileSync(mdPath, formatQaReportMarkdown(report), 'utf8');

  console.log(
    JSON.stringify(
      {
        briefId: report.briefId,
        overallStatus: report.overallStatus,
        benchmarks: report.benchmarks,
        mdPath,
      },
      null,
      2,
    ),
  );

  if (report.overallStatus === 'FAIL') {
    process.exit(1);
  }
}

main();
