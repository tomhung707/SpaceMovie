import path from 'node:path';
import {
  enqueueProject,
  loadOrCreateQueue,
  processBatchQueue,
} from '../../src/production/batch-queue.ts';
import type { BatchItemStatus } from '../../src/production/checkpoint.ts';
import {
  approveProjectPreview,
  buildProjectPublishPackage,
  compileAndMixProject,
  initProject,
  packageProjectBundle,
  planProjectAssets,
  renderProjectMaster,
  renderProjectPreview,
  runFullProduction,
  runProjectSpaceQa,
  synthesizeProjectSpeech,
  validateProject,
} from '../../src/production/pipeline.ts';

function getFlag(prefix: string): string | undefined {
  return process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length);
}

function hasFlag(name: string): boolean {
  return process.argv.includes(name);
}

function positionalArgs(): string[] {
  return process.argv.slice(2).filter((a) => !a.startsWith('--'));
}

async function main() {
  const root = process.cwd();
  const [cmd, arg1, arg2] = positionalArgs();
  const force = hasFlag('--force');
  const outDir = getFlag('--out=');
  const concurrency = Number(getFlag('--concurrency=') ?? '1');
  const scaleRaw = getFlag('--scale=');
  const previewScale = scaleRaw ? Number(scaleRaw) : undefined;

  switch (cmd) {
    case 'init': {
      const projectDir = arg1 ?? getFlag('--project=');
      const topic = getFlag('--topic=') ?? 'Chủ đề khoa học vũ trụ mới';
      const title = getFlag('--title=');
      if (!projectDir) throw new Error('Usage: studio-cli init <projectDir> --topic="..."');
      console.log(JSON.stringify(initProject({ root, projectDir, topic, title }), null, 2));
      return;
    }
    case 'validate': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      const res = validateProject({ root, projectDir, force });
      console.log(JSON.stringify({ projectId: res.brief.id, cacheStatus: res.cacheStatus, shots: res.brief.shots.length }, null, 2));
      return;
    }
    case 'asset-plan': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      console.log(JSON.stringify(planProjectAssets({ root, projectDir, force }), null, 2));
      return;
    }
    case 'speech': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      const res = await synthesizeProjectSpeech({ root, projectDir, force });
      console.log(JSON.stringify({ cacheStatus: res.cacheStatus, synthCacheHits: res.synthCacheHits, alignCacheHits: res.alignCacheHits, wallMs: Math.round(res.wallMs) }, null, 2));
      return;
    }
    case 'compile': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      const res = compileAndMixProject({ root, projectDir, outDir, force });
      console.log(JSON.stringify({ cacheStatus: res.cacheStatus, compileTimeMs: res.compileTimeMs, mixWallMs: res.mixWallMs, outDir: res.outDir }, null, 2));
      return;
    }
    case 'qa': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      const res = runProjectSpaceQa({ root, projectDir, force });
      console.log(JSON.stringify({ overallStatus: res.qa.overallStatus, claimCoveragePct: res.qa.claimCoveragePct, cacheStatus: res.cacheStatus }, null, 2));
      if (res.qa.overallStatus === 'FAIL') process.exit(1);
      return;
    }
    case 'preview': {
      const projectDir = arg1 ?? getFlag('--project=') ?? 'projects/cosmic-ep02-black-hole';
      console.log(JSON.stringify(renderProjectPreview({ root, projectDir, outDir, force, concurrency, previewScale }), null, 2));
      return;
    }
    case 'run': {
      const projectDir = arg1 ?? getFlag('--project=');
      if (!projectDir) throw new Error('Usage: studio-cli run <projectDir>');
      console.log(JSON.stringify(await runFullProduction({ root, projectDir, outDir, force: true, concurrency, previewScale }), null, 2));
      return;
    }
    case 'resume': {
      const projectDir = arg1 ?? getFlag('--project=');
      if (!projectDir) throw new Error('Usage: studio-cli resume <projectDir>');
      console.log(JSON.stringify(await runFullProduction({ root, projectDir, outDir, force: false, concurrency, previewScale }), null, 2));
      return;
    }
    case 'approve': {
      const projectDir = arg1 ?? getFlag('--project=');
      const approvedBy = getFlag('--by=') ?? 'user';
      const notes = getFlag('--notes=');
      if (!projectDir) throw new Error('Usage: studio-cli approve <projectDir> --by="user"');
      console.log(JSON.stringify(approveProjectPreview({ root, projectDir, approvedBy, notes, outDir }), null, 2));
      return;
    }
    case 'master': {
      const projectDir = arg1 ?? getFlag('--project=');
      if (!projectDir) throw new Error('Usage: studio-cli master <projectDir>');
      console.log(JSON.stringify(renderProjectMaster({ root, projectDir, outDir, concurrency }), null, 2));
      return;
    }
    case 'publish-package': {
      const projectDir = arg1 ?? getFlag('--project=');
      if (!projectDir) throw new Error('Usage: studio-cli publish-package <projectDir>');
      console.log(JSON.stringify(buildProjectPublishPackage({ root, projectDir, outDir, force }), null, 2));
      return;
    }
    case 'bundle': {
      const projectDir = arg1 ?? getFlag('--project=');
      const zipPath = getFlag('--out=') ?? 'out/review-bundles/project-review.zip';
      const phase = getFlag('--phase=') ?? 'project-review';
      if (!projectDir) throw new Error('Usage: studio-cli bundle <projectDir> --out=<zip>');
      console.log(JSON.stringify(packageProjectBundle({ root, projectDir, zipPath, phase }), null, 2));
      return;
    }
    case 'queue': {
      const queuePath = path.resolve(root, getFlag('--queue=') ?? 'projects/batch-queue.json');
      if (arg1 === 'add') {
        if (!arg2) throw new Error('Usage: studio-cli queue add <projectDir> [--queue=...]');
        const status = (getFlag('--status=') ?? 'script-ready') as BatchItemStatus;
        const timeoutMs = Number(getFlag('--timeout=') ?? '600000');
        console.log(JSON.stringify(enqueueProject({ root, queuePath, projectDir: arg2, status, timeoutMs }), null, 2));
        return;
      }
      if (arg1 === 'status') {
        console.log(JSON.stringify(loadOrCreateQueue(queuePath), null, 2));
        return;
      }
      if (arg1 === 'run') {
        console.log(JSON.stringify(await processBatchQueue({ root, queuePath, resume: false }), null, 2));
        return;
      }
      if (arg1 === 'resume') {
        console.log(JSON.stringify(await processBatchQueue({ root, queuePath, resume: true }), null, 2));
        return;
      }
      throw new Error('Usage: studio-cli queue <add|status|run|resume> ...');
    }
    default:
      throw new Error(
        `Unknown command "${cmd ?? ''}". Supported: init, validate, asset-plan, speech, compile, qa, preview, run, resume, approve, master, publish-package, bundle, queue.`,
      );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
