import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { WorkerConfig, WorkerName } from './types.ts';

export function resolveUserProfile(): string {
  return process.env.USERPROFILE || process.env.HOME || os.homedir();
}

export function getWorkerConfigs(repoRoot: string = process.cwd()): Record<WorkerName, WorkerConfig> {
  const userHome = resolveUserProfile();
  const parentDir = path.dirname(path.resolve(repoRoot));

  return {
    visual: {
      name: 'visual',
      role: 'Codex A (Visual / Rigs / Motions / Styles / Style Explorer)',
      worktree: path.join(parentDir, 'studio-visual'),
      branch: 'worker/visual',
      codexHome: path.join(userHome, '.codex-visual'),
      taskQueue: 'docs/tasks/visual-queue.md',
      allowedPrefixes: [
        'src/visual/',
        'src/explorer/',
        'explorer.html',
        'vite.explorer.config.ts',
        'assets/visual.registry.json',
        'tests/visual/',
      ],
    },
    audio: {
      name: 'audio',
      role: 'Codex B (VieNeu-TTS / Forced Alignment / SFX / Audio Cache / Mixing)',
      worktree: path.join(parentDir, 'studio-audio'),
      branch: 'worker/audio',
      codexHome: path.join(userHome, '.codex-audio'),
      taskQueue: 'docs/tasks/audio-queue.md',
      allowedPrefixes: [
        'src/audio/',
        'scripts/audio/',
        'assets/audio.registry.json',
        'public/sfx/',
        'public/ambience/',
        'public/bgm/',
        'tests/audio/',
      ],
    },
  };
}

/**
 * Validates that the worker's worktree and CODEX_HOME directory exist.
 * NEVER reads, opens, or logs any file inside CODEX_HOME.
 */
export function assertWorkerEnvironment(config: WorkerConfig): void {
  if (!fs.existsSync(config.worktree)) {
    throw new Error(`Worker "${config.name}" worktree not found: ${config.worktree}`);
  }
  if (!fs.existsSync(config.codexHome)) {
    throw new Error(
      `Worker "${config.name}" CODEX_HOME directory not found: ${config.codexHome}`,
    );
  }
}

/**
 * Resolves the underlying @openai/codex JS entrypoint from `codex.cmd` so we can
 * spawn Node directly with `shell: false` (no cmd.exe string parsing).
 */
export function resolveCodexEntry(): { command: string; prefixArgs: string[] } {
  const appData = process.env.APPDATA;
  if (appData) {
    const directJs = path.join(
      appData,
      'npm',
      'node_modules',
      '@openai',
      'codex',
      'bin',
      'codex.js',
    );
    if (fs.existsSync(directJs)) {
      return { command: process.execPath, prefixArgs: [directJs] };
    }
  }

  try {
    const found = execFileSync('where.exe', ['codex.cmd'], { encoding: 'utf8' })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find(Boolean);
    if (found) {
      const binDir = path.dirname(found);
      const jsPath = path.join(binDir, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
      if (fs.existsSync(jsPath)) {
        return { command: process.execPath, prefixArgs: [jsPath] };
      }
    }
  } catch {
    // Fallback below
  }

  throw new Error('Unable to locate @openai/codex/bin/codex.js from npm global install.');
}
