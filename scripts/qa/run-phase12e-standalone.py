import json
import os
import pathlib
import subprocess
import time
from datetime import datetime, timezone

ROOT = pathlib.Path(r"D:\animation-studio")
LOG_PATH = ROOT / ".cache" / "runner" / "logs" / "phase12e-standalone-moon-disappears.jsonl"
STDERR_PATH = ROOT / ".cache" / "runner" / "logs" / "phase12e-standalone-moon-disappears.stderr.log"
LAST_MSG_PATH = ROOT / "out" / "phase12e" / "metrics" / "standalone-last-message.md"
META_PATH = ROOT / "out" / "phase12e" / "metrics" / "standalone-run-meta.json"
PROMPT = "Làm video Short về điều gì xảy ra nếu Mặt Trăng biến mất."


def resolve_codex_cmd() -> list[str]:
    direct_js = pathlib.Path(os.environ.get("APPDATA", "")) / "npm" / "node_modules" / "@openai" / "codex" / "bin" / "codex.js"
    if direct_js.exists():
        return ["node", str(direct_js)]
    return ["cmd.exe", "/c", "codex.cmd"]


def main() -> int:
    LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
    META_PATH.parent.mkdir(parents=True, exist_ok=True)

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
        str(LAST_MSG_PATH),
        "-",
    ]

    with open(LOG_PATH, "wb") as stdout_file, open(STDERR_PATH, "wb") as stderr_file:
        proc = subprocess.run(
            cmd,
            cwd=str(ROOT),
            env=env,
            input=(PROMPT + "\n").encode("utf-8"),
            stdout=stdout_file,
            stderr=stderr_file,
            check=False,
        )

    wall_sec = round(time.monotonic() - t0, 3)
    finished_at = datetime.now(timezone.utc).isoformat()

    meta = {
        "prompt": PROMPT,
        "startedAtUtc": started_at,
        "finishedAtUtc": finished_at,
        "wallTimeSec": wall_sec,
        "exitCode": proc.returncode,
        "codexHomeMode": "default (%USERPROFILE%\\.codex)",
        "sandboxMode": "workspace-write",
        "stdoutJsonlPath": str(LOG_PATH),
        "stderrLogPath": str(STDERR_PATH),
        "lastMessagePath": str(LAST_MSG_PATH),
    }
    META_PATH.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(meta, ensure_ascii=False))
    return proc.returncode


if __name__ == "__main__":
    raise SystemExit(main())
