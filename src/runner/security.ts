import {
  ReasoningEffortSchema,
  SafeSandboxModeSchema,
  type ReasoningEffort,
  type SafeSandboxMode,
} from './types.ts';

const STRIPPED_SECRET_ENV_KEYS = [
  'OPENAI_API_KEY',
  'GEMINI_API_KEY',
  'ANTHROPIC_API_KEY',
  'REA_VLM_API_KEY',
  'REA_VLM_BASE_URL',
  'CODEX_API_KEY',
];

/**
 * Builds an isolated child environment pinned to `codexHome`.
 * Never reads or logs files inside `codexHome` and strips unrelated cloud API keys.
 */
export function buildWorkerEnv(
  codexHome: string,
  baseEnv: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...baseEnv };
  for (const key of STRIPPED_SECRET_ENV_KEYS) {
    delete env[key];
  }
  env.CODEX_HOME = codexHome;
  return env;
}

/**
 * Redacts potential bearer tokens, API keys, and JWT strings from logs or output.
 */
export function redactSecrets(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9._\-+=]+/gi, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_\-]{12,}\b/g, 'sk-[REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{6,}\b/g, '[REDACTED_JWT]')
    .replace(/((?:API_KEY|AUTH_TOKEN|ACCESS_TOKEN|REFRESH_TOKEN|SECRET)\s*[:=]\s*)[^\s"']+/gi, '$1[REDACTED]');
}

/**
 * Detects rate-limit / quota exhaustion messages so the runner stops cleanly
 * without ever switching accounts.
 */
export function detectQuotaExhaustion(text: string): boolean {
  return /quota\s*exhausted|usage\s*limit|rate\s*limit\s*exceeded|insufficient_quota|429\s+too\s+many\s+requests|hit\s+your\s+usage\s+limit/i.test(
    text,
  );
}

/**
 * Builds safe `codex exec` argument list.
 * Always enforces Reasoning High by default and forbids sandbox bypass flags.
 */
export function buildExecArgs(options: {
  sandbox: SafeSandboxMode;
  reasoning?: ReasoningEffort;
  worktree: string;
  lastMessagePath: string;
}): string[] {
  const sandbox = SafeSandboxModeSchema.parse(options.sandbox);
  const reasoning = ReasoningEffortSchema.parse(options.reasoning ?? 'high');

  const args = ['exec'];
  if (sandbox === 'workspace-write') {
    args.push('--approve-for-me');
  } else {
    args.push('-s', sandbox);
  }
  args.push(
    '-c',
    `model_reasoning_effort="${reasoning}"`,
    '-C',
    options.worktree,
    '--color',
    'never',
    '--json',
    '-o',
    options.lastMessagePath,
    '-',
  );
  return args;
}

/**
 * Builds safe `codex exec resume` argument list with pinned reasoning and JSONL output.
 */
export function buildResumeArgs(options: {
  sessionId?: string | null;
  reasoning?: ReasoningEffort;
  lastMessagePath: string;
}): string[] {
  const reasoning = ReasoningEffortSchema.parse(options.reasoning ?? 'high');
  const args = ['exec', 'resume'];
  if (options.sessionId && options.sessionId.trim().length > 0) {
    args.push(options.sessionId.trim());
  } else {
    args.push('--last');
  }
  args.push(
    '-c',
    'approvals_reviewer="auto_review"',
    '-c',
    `model_reasoning_effort="${reasoning}"`,
    '--json',
    '-o',
    options.lastMessagePath,
    '-',
  );
  return args;
}
