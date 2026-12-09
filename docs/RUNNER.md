# Multi-Agent Codex Task Runner

Lead-owned orchestrator (`src/runner/`, `scripts/runner/codex-runner.ts`) for dispatching and auditing **Codex Visual** (`D:\studio-visual`, `worker/visual`) and **Codex Audio** (`D:\studio-audio`, `worker/audio`) via `codex exec`.

## Security & Control Guarantees
1. **Isolated `CODEX_HOME`:** Sets `CODEX_HOME=%USERPROFILE%\.codex-visual` for `visual` and `%USERPROFILE%\.codex-audio` for `audio`. Never reads, opens, or logs any credential/config file inside `CODEX_HOME`, and strips unrelated API key env vars (`OPENAI_API_KEY`, `GEMINI_API_KEY`, etc.).
2. **Sandbox Never Disabled:** Accepts only `read-only` or `workspace-write` (`SafeSandboxModeSchema`). Never permits `danger-full-access` or `--dangerously-bypass-approvals-and-sandbox`.
3. **Reasoning High Default:** Passes `-c model_reasoning_effort="high"` by default.
4. **No Account Switching on Quota:** Quota/rate-limit errors mark `status: "quota_exhausted"` and halt cleanly without switching `CODEX_HOME`.
5. **No Auto-Merge:** `review` audits `git diff` against strict worker path ownership (`allowedPrefixes`) and writes `.cache/runner/reviews/<worker>-review.md`, never merging automatically.
6. **Secret Redaction:** Redacts Bearer tokens, `sk-*`, JWTs, and key/token patterns before saving logs under `.cache/runner/logs/`.

## Commands (Windows PowerShell)
```powershell
# Parallel read-only smoke test
npm.cmd run runner -- start all --mode=read-only --wait --prompt="..."

# Start both workers in workspace-write mode (detached background or --wait parallel)
npm.cmd run runner -- start all --mode=workspace-write

# Check status and tail logs
npm.cmd run runner -- status all --tail=20

# Stop running worker(s)
npm.cmd run runner -- stop visual

# Review branch ownership & hygiene before manual merge
npm.cmd run runner -- review all

# Resume previous session on the same CODEX_HOME
npm.cmd run runner -- resume visual --wait --prompt="..."
```
