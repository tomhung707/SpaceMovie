import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getRunnerDirs } from './state.ts';
import type { WorkerConfig, WorkerReviewResult } from './types.ts';

const FORBIDDEN_ARTIFACT_PATTERNS = [
  /^node_modules\//,
  /^\.cache\//,
  /^\.venv/,
  /^out\//,
  /\.env($|\.)/,
  /auth\.json$/,
  /\.key$/,
  /\.pem$/,
];

export function checkAllowedPaths(
  files: string[],
  allowedPrefixes: string[],
): { unauthorizedFiles: string[]; forbiddenArtifacts: string[] } {
  const unauthorizedFiles: string[] = [];
  const forbiddenArtifacts: string[] = [];

  for (const rawFile of files) {
    const f = rawFile.replace(/\\/g, '/');
    if (FORBIDDEN_ARTIFACT_PATTERNS.some((rx) => rx.test(f))) {
      forbiddenArtifacts.push(f);
    }
    const allowed = allowedPrefixes.some((prefix) =>
      prefix.endsWith('/') ? f.startsWith(prefix) : f === prefix,
    );
    if (!allowed) {
      unauthorizedFiles.push(f);
    }
  }

  return { unauthorizedFiles, forbiddenArtifacts };
}

/**
 * Read-only Git audit of a worker branch against `main`.
 * Never runs `git merge` or `git push`.
 */
export function reviewWorkerBranch(
  config: WorkerConfig,
  repoRoot: string = process.cwd(),
): WorkerReviewResult {
  const baseCommit = execFileSync(
    'git',
    ['-C', repoRoot, 'merge-base', 'main', config.branch],
    { encoding: 'utf8' },
  ).trim();

  const headCommit = execFileSync(
    'git',
    ['-C', repoRoot, 'rev-parse', '--short', config.branch],
    { encoding: 'utf8' },
  ).trim();

  const logOut = execFileSync(
    'git',
    ['-C', repoRoot, 'log', '--oneline', `${baseCommit}..${config.branch}`],
    { encoding: 'utf8' },
  ).trim();
  const commitsAhead = logOut ? logOut.split(/\r?\n/).length : 0;

  const diffOut = execFileSync(
    'git',
    ['-C', repoRoot, 'diff', '--name-only', `${baseCommit}..${config.branch}`],
    { encoding: 'utf8' },
  ).trim();
  const changedFiles = diffOut ? diffOut.split(/\r?\n/).filter(Boolean) : [];

  const worktreeStatusOut = execFileSync(
    'git',
    ['-C', config.worktree, 'status', '--short'],
    { encoding: 'utf8' },
  ).trim();
  const dirtyWorktreeFiles = worktreeStatusOut
    ? worktreeStatusOut.split(/\r?\n/).filter(Boolean)
    : [];

  const { unauthorizedFiles, forbiddenArtifacts } = checkAllowedPaths(
    changedFiles,
    config.allowedPrefixes,
  );

  const passed =
    unauthorizedFiles.length === 0 &&
    forbiddenArtifacts.length === 0 &&
    dirtyWorktreeFiles.length === 0;

  const { reviewsDir } = getRunnerDirs(repoRoot);
  fs.mkdirSync(reviewsDir, { recursive: true });
  const reportPath = path.join(reviewsDir, `${config.name}-review.md`);

  const md = [
    `# Worker Review Report — \`${config.name}\` (\`${config.branch}\`)`,
    '',
    `- **Status:** **${passed ? 'PASS' : 'FAIL'}**`,
    `- **Worktree:** \`${config.worktree}\``,
    `- **Merge Base:** \`${baseCommit.slice(0, 7)}\` | **HEAD:** \`${headCommit}\` | **Commits Ahead:** ${commitsAhead}`,
    `- **Changed Files (${changedFiles.length}):** ${changedFiles.length === 0 ? 'None' : ''}`,
    ...changedFiles.map((f) => `  - \`${f}\``),
    `- **Unauthorized Files (${unauthorizedFiles.length}):** ${unauthorizedFiles.length === 0 ? 'None' : unauthorizedFiles.join(', ')}`,
    `- **Forbidden Artifacts (${forbiddenArtifacts.length}):** ${forbiddenArtifacts.length === 0 ? 'None' : forbiddenArtifacts.join(', ')}`,
    `- **Dirty Worktree Entries (${dirtyWorktreeFiles.length}):** ${dirtyWorktreeFiles.length === 0 ? 'Clean' : dirtyWorktreeFiles.join(', ')}`,
    '',
    '## Commits',
    logOut ? '```text\n' + logOut + '\n```' : '_No commits ahead of main._',
    '',
  ].join('\n');

  fs.writeFileSync(reportPath, md, 'utf8');

  return {
    worker: config.name,
    branch: config.branch,
    baseCommit: baseCommit.slice(0, 7),
    headCommit,
    commitsAhead,
    changedFiles,
    unauthorizedFiles,
    forbiddenArtifacts,
    dirtyWorktreeFiles,
    passed,
    reportPath,
  };
}
