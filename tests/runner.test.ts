import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { getWorkerConfigs } from '../src/runner/config.ts';
import { checkAllowedPaths } from '../src/runner/review.ts';
import {
  buildExecArgs,
  buildResumeArgs,
  buildWorkerEnv,
  detectQuotaExhaustion,
  redactSecrets,
} from '../src/runner/security.ts';
import {
  parseSessionIdFromJsonl,
  readWorkerState,
  writeWorkerState,
} from '../src/runner/state.ts';
import { SafeSandboxModeSchema } from '../src/runner/types.ts';

test('runner enforces isolated CODEX_HOME, Reasoning High default, and safe sandbox', () => {
  const cfgs = getWorkerConfigs();
  assert.notEqual(cfgs.visual.codexHome, cfgs.audio.codexHome);
  assert.match(cfgs.visual.codexHome, /\.codex-visual$/);
  assert.match(cfgs.audio.codexHome, /\.codex-audio$/);
  assert.equal(cfgs.visual.taskQueue, 'docs/tasks/visual-queue.md');
  assert.equal(cfgs.audio.taskQueue, 'docs/tasks/audio-queue.md');

  assert.equal(SafeSandboxModeSchema.safeParse('danger-full-access').success, false);

  const readOnlyArgs = buildExecArgs({
    sandbox: 'read-only',
    worktree: cfgs.visual.worktree,
    lastMessagePath: 'out.md',
  });
  assert.ok(readOnlyArgs.includes('-s'));
  assert.ok(readOnlyArgs.includes('read-only'));
  assert.equal(readOnlyArgs.includes('--approve-for-me'), false);
  assert.ok(readOnlyArgs.includes('model_reasoning_effort="high"'));
  assert.equal(readOnlyArgs.includes('--dangerously-bypass-approvals-and-sandbox'), false);

  const writeArgs = buildExecArgs({
    sandbox: 'workspace-write',
    worktree: cfgs.audio.worktree,
    lastMessagePath: 'out.md',
  });
  assert.ok(writeArgs.includes('workspace-write'));
  assert.ok(writeArgs.includes('--approve-for-me'));
  assert.equal(writeArgs.includes('--dangerously-bypass-approvals-and-sandbox'), false);

  const resumeArgs = buildResumeArgs({
    sessionId: 'abc-123',
    lastMessagePath: 'out.md',
  });
  assert.deepEqual(resumeArgs.slice(0, 3), ['exec', 'resume', 'abc-123']);
  assert.ok(resumeArgs.includes('approvals_reviewer="auto_review"'));
  assert.ok(resumeArgs.includes('model_reasoning_effort="high"'));
});

test('runner strips external API keys, redacts secrets, and detects quota without switching', () => {
  const env = buildWorkerEnv('C:\\Users\\Test\\.codex-visual', {
    PATH: 'C:\\Windows',
    OPENAI_API_KEY: 'sk-should-be-stripped',
    GEMINI_API_KEY: 'gemini-secret',
  });
  assert.equal(env.CODEX_HOME, 'C:\\Users\\Test\\.codex-visual');
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.equal(env.GEMINI_API_KEY, undefined);

  const redacted = redactSecrets(
    'Authorization: Bearer abc.def.ghi sk-1234567890abcdef1234 API_KEY=xyz987',
  );
  assert.equal(redacted.includes('sk-1234567890abcdef1234'), false);
  assert.equal(redacted.includes('xyz987'), false);
  assert.ok(redacted.includes('[REDACTED]'));

  assert.equal(detectQuotaExhaustion('Error: You hit your usage limit (429)'), true);
  assert.equal(detectQuotaExhaustion('Completed 5 unit tests'), false);
});

test('review path checker catches unauthorized edits and forbidden artifacts', () => {
  const cfgs = getWorkerConfigs();
  const clean = checkAllowedPaths(
    ['src/visual/VisualStage.tsx', 'assets/visual.registry.json'],
    cfgs.visual.allowedPrefixes,
  );
  assert.deepEqual(clean.unauthorizedFiles, []);
  assert.deepEqual(clean.forbiddenArtifacts, []);

  const dirty = checkAllowedPaths(
    ['contracts/brief.schema.ts', 'src/audio/tts/vieneu.ts', '.cache/tmp.json'],
    cfgs.visual.allowedPrefixes,
  );
  assert.equal(dirty.unauthorizedFiles.length, 3);
  assert.deepEqual(dirty.forbiddenArtifacts, ['.cache/tmp.json']);
});

test('state persistence and JSONL session extraction work cleanly', () => {
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-state-'));
  const saved = writeWorkerState(
    {
      schemaVersion: '1.0',
      worker: 'visual',
      runId: 'visual-1',
      status: 'completed',
      pid: null,
      sandbox: 'read-only',
      reasoning: 'high',
      sessionId: 'thread_xyz',
      startedAt: '2026-12-09T00:00:00.000Z',
      finishedAt: '2026-12-09T00:00:05.000Z',
      exitCode: 0,
      worktree: 'D:\\studio-visual',
      branch: 'worker/visual',
      taskQueue: 'docs/tasks/visual-queue.md',
      logPath: 'a.jsonl',
      stderrPath: 'a.err',
      lastMessagePath: 'a.md',
      errorSummary: null,
    },
    tmpRepo,
  );
  assert.equal(readWorkerState('visual', tmpRepo)?.sessionId, saved.sessionId);

  const parsed = parseSessionIdFromJsonl(
    '{"type":"thread.started","thread_id":"019a-test-thread"}\n{"type":"turn.completed"}',
  );
  assert.equal(parsed, '019a-test-thread');
  fs.rmSync(tmpRepo, { recursive: true, force: true });
});
