import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { EpisodeOutlineSchema } from '../../contracts/story-engine.schema.ts';
import { loadSeriesMemory } from '../../src/story/series-memory.ts';
import { evaluateEpisodeOutline } from '../../src/story/story-critic.ts';

async function main() {
  const [, , outlineArg, memoryArg, outArg] = process.argv;
  if (!outlineArg || !memoryArg) {
    console.error('Usage: npx.cmd tsx scripts/qa/story-critic.ts <outline.json> <series-memory.json> [report-out.json]');
    process.exit(1);
  }

  const outline = EpisodeOutlineSchema.parse(
    JSON.parse(await fs.readFile(path.resolve(outlineArg), 'utf8')),
  );
  const memory = await loadSeriesMemory(memoryArg);
  const report = evaluateEpisodeOutline(outline, memory);

  if (outArg) {
    const absOut = path.resolve(outArg);
    await fs.mkdir(path.dirname(absOut), { recursive: true });
    await fs.writeFile(absOut, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  }

  console.log(JSON.stringify(report, null, 2));
  if (report.deterministicStatus !== 'PASS') {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
