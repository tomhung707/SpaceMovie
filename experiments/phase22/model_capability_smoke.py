"""Run bounded, read-only Codex model capability smokes and parse Phase 20 telemetry."""

from datetime import datetime, timezone
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "experiments" / "phase20a"))
from telemetry import codex_attempt

CASES = (("gpt-6-luna", "medium"), ("gpt-6.1-terra", "medium"), ("gpt-6.2-sol", "high"))
PROMPT = 'Return only this JSON object: {"status":"ok"}. Do not use tools.'
PRIVATE = ROOT / ".cache" / "phase22-model-audit" / "attempt-02"


def run(model, effort):
    PRIVATE.mkdir(parents=True, exist_ok=True)
    slug = model.replace(".", "_")
    trace = PRIVATE / f"{slug}.jsonl"
    stderr = PRIVATE / f"{slug}.stderr.log"
    if trace.exists() or stderr.exists():
        raise RuntimeError(f"Refusing to overwrite existing private evidence for {model}")
    executable = shutil.which("codex.cmd") or "codex.cmd"
    cmd = [executable, "exec", "--json", "-m", model, "-c", f'model_reasoning_effort="{effort}"',
           "--sandbox", "read-only", "--ephemeral", "-"]
    started = datetime.now(timezone.utc).isoformat()
    t0 = time.perf_counter()
    with trace.open("wb") as out, stderr.open("wb") as err:
        try:
            rc = subprocess.run(cmd, cwd=ROOT, input=PROMPT.encode("utf-8"), stdout=out,
                                stderr=err, timeout=90).returncode
        except subprocess.TimeoutExpired:
            rc = 124
    wall = round(time.perf_counter() - t0, 3)
    measured = codex_attempt(trace)
    events = [json.loads(line) for line in trace.read_text(encoding="utf-8-sig").splitlines() if line.strip()]
    tool_events = [e for e in events if e.get("type") in ("item.started", "item.completed")
                   and isinstance(e.get("item"), dict)
                   and e["item"].get("type") in {"command_execution", "mcp_tool_call", "web_search", "file_change"}]
    messages = [e.get("item", {}).get("text", "") for e in events
                if e.get("type") == "item.completed" and e.get("item", {}).get("type") == "agent_message"]
    observed_effort = measured.get("reasoningEffort")
    reported_model = measured.get("model")
    invocation_ok = (rc == 0 and measured["status"] == "MEASURED" and measured["completedTurnsWithUsage"] > 0
                     and measured["unparsedLines"] == 0 and not tool_events
                     and any('{"status":"ok"}' in text.replace(" ", "") for text in messages))
    identity_ok = reported_model == model and observed_effort == effort
    return {"modelRequested": model, "reasoningEffortRequested": effort,
            "modelReportedByTurnContext": reported_model, "reasoningEffortReportedByTurnContext": observed_effort,
            "cliExitCode": rc, "wallSeconds": wall, "startedAt": started,
            "usage": measured["usage"], "completedTurnsWithUsage": measured["completedTurnsWithUsage"],
            "toolCalls": len({e.get("item", {}).get("id") for e in tool_events
                              if isinstance(e.get("item", {}).get("id"), str)}), "toolEventRows": len(tool_events),
            "reasoningIncludedInOutput": measured["reasoningIncludedInOutput"],
            "telemetryStatus": measured["status"], "unparsedLines": measured["unparsedLines"],
            "invocationStatus": "COMPLETED" if invocation_ok else "FAILED",
            "identityEffortVerification": "VERIFIED" if identity_ok else "UNAVAILABLE",
            "smokeStatus": "PASS" if invocation_ok and identity_ok else "PARTIAL" if invocation_ok else "FAIL",
            "privateTrace": str(trace.relative_to(ROOT)), "privateStderr": str(stderr.relative_to(ROOT))}


def main():
    results = []
    for model, effort in CASES:
        print(f"Starting bounded read-only smoke: {model} ({effort})", flush=True)
        row = run(model, effort)
        results.append(row)
        print(json.dumps({k: row[k] for k in ("modelRequested", "modelReportedByTurnContext",
              "reasoningEffortRequested", "reasoningEffortReportedByTurnContext", "telemetryStatus",
              "usage", "toolCalls", "smokeStatus")}, ensure_ascii=False), flush=True)
    output = ROOT / "out" / "phase22-review" / "USAGE_BREAKDOWN-smoke.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"scope": "three single-turn capability smokes; no production usage",
        "parser": "experiments/phase20a/telemetry.py codex_attempt",
        "runs": results}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return 0 if len(results) == len(CASES) and all(r["smokeStatus"] == "PASS" for r in results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
