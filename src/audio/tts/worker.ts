import { spawn } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { python, root, speechEnvironment } from '../local-runtime.ts';

export type SpeechWorker = ReturnType<typeof startSpeechWorker>;

export function startSpeechWorker() {
  const child = spawn(python, ['-X', 'utf8', '-u', path.join(root, 'scripts/audio/local.py'), 'tts-server'], {
    cwd: root, env: speechEnvironment(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stderr = '';
  let failure: Error | undefined;
  let closing = false;
  let nextId = 0;
  const outstanding = new Map<number, {
    resolve: (value: unknown) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }>();

  function fail(error: Error) {
    failure ??= error;
    for (const request of outstanding.values()) {
      clearTimeout(request.timeout);
      request.reject(failure);
    }
    outstanding.clear();
    child.kill();
  }

  child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
    stderr = (stderr + chunk).slice(-8_000);
  });
  child.on('error', fail);
  child.stdin.on('error', fail);
  const closed = new Promise<void>((resolve) => {
    child.once('close', (code) => {
      if (!closing || code !== 0 || outstanding.size) {
        fail(new Error(`Speech worker exited (${code ?? 'signal'})\n${stderr.trim()}`));
      }
      resolve();
    });
  });

  createInterface({ input: child.stdout }).on('line', (line) => {
    try {
      const reply = JSON.parse(line) as { id: number; result?: unknown; error?: string };
      const request = outstanding.get(reply.id);
      if (!request) throw new Error('Unexpected speech worker reply');
      clearTimeout(request.timeout);
      outstanding.delete(reply.id);
      if (reply.error) request.reject(new Error(reply.error));
      else request.resolve(reply.result);
    } catch (error) {
      fail(new Error('Invalid speech worker message', { cause: error }));
    }
  });

  return {
    synthesize(input: object): Promise<unknown> {
      if (failure || closing) return Promise.reject(failure ?? new Error('Speech worker is closed'));
      const id = ++nextId;
      const line = JSON.stringify({ id, input });
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => fail(new Error(`Speech worker timed out\n${stderr.trim()}`)), 300_000);
        outstanding.set(id, { resolve, reject, timeout });
        child.stdin.write(`${line}\n`);
      });
    },
    async close() {
      closing = true;
      child.stdin.end();
      const timeout = setTimeout(() => child.kill(), 5_000);
      try {
        await closed;
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}
