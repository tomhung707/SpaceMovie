import argparse
import json
import os
import pathlib
import subprocess
import time
from datetime import datetime, timezone

ROOT = pathlib.Path(r"D:\animation-studio")
LOGS_DIR = ROOT / ".cache" / "runner" / "logs"
METRICS_DIR = ROOT / "out" / "phase13a" / "metrics"


def resolve_codex_cmd() -> list[str]:
    direct_js = (
        pathlib.Path(os.environ.get("APPDATA", ""))
        / "npm"
        / "node_modules"
        / "@openai"
        / "codex"
        / "bin"
        / "codex.js"
    )
    if direct_js.exists():
        return ["node", str(direct_js)]
    return ["cmd.exe", "/c", "codex.cmd"]


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--id", required=True)
    parser.add_argument("--prompt", required=True)
    args = parser.parse_args()

    LOGS_DIR.mkdir(parents=True, exist_ok=True)
    METRICS_DIR.mkdir(parents=True, exist_ok=True)

    log_path = LOGS_DIR / f"phase13a-{args.id}.jsonl"
    stderr_path = LOGS_DIR / f"phase13a-{args.id}.stderr.log"
    last_msg_path = METRICS_DIR / f"{args.id}-last-message.md"
    meta_path = METRICS_DIR / f"{args.id}-run-meta.json"

    env = os.environ.copy()
    env.pop("CODEX_HOME", None)
    env["PYTHONUTF8"] = "1"
    env["PYTHONIOENCODING"] = "utf-8"

    started_at = datetime.now(timezone.utc).isoformat()
    t0 = time.monotonic()

    cmd = resolve_codex_cmd() + [
        "exec",
        "--sandbox",
        "workspace-write",
        "--color",
        "never",
        "--json",
        "-C",
        str(ROOT),
        "-o",
        str(last_msg_path),
        "-",
    ]

    with open(log_path, "wb") as stdout_file, open(stderr_path, "wb") as stderr_file:
        proc = subprocess.run(
            cmd,
            cwd=str(ROOT),
            env=env,
            input=(args.prompt + "\n").encode("utf-8"),
            stdout=stdout_file,
            stderr=stderr_file,
            check=False,
        )

    wall_sec = round(time.monotonic() - t0, 3)
    finished_at = datetime.now(timezone.utc).isoformat()

    meta = {
        "pilotId": args.id,
        "prompt": args.prompt,
        "startedAtUtc": started_at,
        "finishedAtUtc": finished_at,
        "wallTimeSec": wall_sec,
        "exitCode": proc.returncode,
        "codexHomeMode": "default (%USERPROFILE%\\.codex)",
        "sandboxMode": "workspace-write",
        "stdoutJsonlPath": str(log_path),
        "stderrLogPath": str(stderr_path),
        "lastMessagePath": str(last_msg_path),
    }
    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False))
    return proc.returncode


if __name__ == "__main__":
    raise SystemExit(main())
