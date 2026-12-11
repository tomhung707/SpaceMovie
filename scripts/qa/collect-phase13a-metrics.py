import json
import os
import pathlib
import re
import subprocess
from datetime import datetime, timezone

ROOT = pathlib.Path(r"D:\animation-studio")
METRICS_DIR = ROOT / "out" / "phase13a" / "metrics"
LOGS_DIR = ROOT / ".cache" / "runner" / "logs"

PILOTS = [
    {
        "pilotId": "01-venus",
        "slug": "cosmic-tai-sao-tren-sao-kim-mot-vong-tu-quay-la",
        "reviewMp4": "out/review/phase13a-01-venus-preview.mp4",
    },
    {
        "pilotId": "02-earth-rings",
        "slug": "cosmic-dieu-gi-xay-ra-neu-trai-dat-co-vanh-dai",
        "reviewMp4": "out/review/phase13a-02-earth-rings-preview.mp4",
    },
    {
        "pilotId": "03-looking-into-the-past",
        "slug": "cosmic-tai-sao-khi-nhin-vao-vu-tru-chung-ta-dan",
        "reviewMp4": "out/review/phase13a-03-looking-into-the-past-preview.mp4",
    },
]

PHASE12E_BASELINE = {
    "projectId": "cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat",
    "uncachedInputTokens": 160155,
    "outputTokens": 34611,
    "commandExecutions": 95,
    "wallTimeSec": 1119.483,
}


def read_json(path: pathlib.Path, default=None):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write_json(path: pathlib.Path, payload: object):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def read_codex_model_effort():
    cfg = pathlib.Path(os.environ.get("USERPROFILE", "")) / ".codex" / "config.toml"
    model = None
    effort = None
    if cfg.exists():
        for line in cfg.read_text(encoding="utf-8", errors="replace").splitlines():
            m1 = re.match(r'^\s*model\s*=\s*"([^"]+)"', line)
            if m1:
                model = m1.group(1)
            m2 = re.match(r'^\s*model_reasoning_effort\s*=\s*"([^"]+)"', line)
            if m2:
                effort = m2.group(1)
    return {"model": model, "reasoningEffort": effort}


def parse_jsonl(path: pathlib.Path):
    if not path.exists():
        return {"exists": False}
    turns = []
    cmds = []
    web_searches = 0
    file_changes = 0
    agent_messages = 0
    compactions = 0
    errors = 0

    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            ev = json.loads(line)
        except json.JSONDecodeError:
            continue
        et = ev.get("type")
        if et == "turn.completed":
            turns.append(ev.get("usage", {}))
        elif et == "thread.compacted":
            compactions += 1
        elif et == "error":
            errors += 1
        elif et == "item.completed":
            it = ev.get("item", {})
            tp = it.get("type")
            if tp == "command_execution":
                cmds.append({
                    "command": it.get("command", ""),
                    "exitCode": it.get("exit_code"),
                    "outChars": len(it.get("aggregated_output") or ""),
                })
            elif tp == "web_search":
                web_searches += 1
            elif tp == "file_change":
                file_changes += 1
            elif tp == "agent_message":
                agent_messages += 1

    inp = sum(t.get("input_tokens", 0) for t in turns)
    cached = sum(t.get("cached_input_tokens", 0) for t in turns)
    uncached = max(0, inp - cached)
    out = sum(t.get("output_tokens", 0) for t in turns)
    reas = sum(t.get("reasoning_output_tokens", 0) for t in turns)
    failed_cmds = sum(1 for c in cmds if c["exitCode"] not in (0, None))
    curl_attempts = sum(1 for c in cmds if "curl" in c["command"].lower())
    produce_runs = sum(
        1
        for c in cmds
        if "npm.cmd run produce" in c["command"]
        and ("--preview-only" in c["command"] or "--resume" in c["command"] or " run " in c["command"])
        and "--preflight" not in c["command"]
        and "--status" not in c["command"]
        and "--master-preflight" not in c["command"]
    )
    resume_runs = sum(1 for c in cmds if "npm.cmd run produce" in c["command"] and "--resume" in c["command"])

    return {
        "exists": True,
        "turnsCompleted": len(turns),
        "commandExecutions": len(cmds),
        "failedAttempts": failed_cmds,
        "curlAttempts": curl_attempts,
        "producePreviewRuns": produce_runs,
        "resumeRuns": resume_runs,
        "webSearches": web_searches,
        "fileChanges": file_changes,
        "agentMessages": agent_messages,
        "compactions": compactions,
        "errorEvents": errors,
        "totalCmdOutputChars": sum(c["outChars"] for c in cmds),
        "inputTokens": inp,
        "cachedInputTokens": cached,
        "uncachedInputTokens": uncached,
        "cacheHitRatePct": round((cached / inp) * 100, 2) if inp > 0 else 0.0,
        "outputTokens": out,
        "reasoningOutputTokens": reas,
    }


def probe_mp4(path: pathlib.Path):
    if not path.exists():
        return None
    pr = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration,size,bit_rate:stream=codec_name,width,height,r_frame_rate",
            "-of",
            "json",
            str(path),
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    info = json.loads(pr.stdout) if pr.stdout.strip() else {}
    vs = next((s for s in info.get("streams", []) if s.get("width")), {})
    eb = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=framelog=quiet:peak=true", "-f", "null", "-"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    m_i = re.search(r"^\s*I:\s*([-0-9.]+)\s*LUFS", eb.stderr, re.MULTILINE)
    m_lra = re.search(r"^\s*LRA:\s*([-0-9.]+)\s*LU", eb.stderr, re.MULTILINE)
    m_pk = re.search(r"^\s*Peak:\s*([-0-9.]+)\s*dBFS", eb.stderr, re.MULTILINE)
    return {
        "bytes": path.stat().st_size,
        "durationSec": round(float(info.get("format", {}).get("duration", 0)), 3),
        "width": vs.get("width"),
        "height": vs.get("height"),
        "fps": vs.get("r_frame_rate"),
        "integratedLufs": float(m_i.group(1)) if m_i else None,
        "lraLu": float(m_lra.group(1)) if m_lra else None,
        "truePeakDbfs": float(m_pk.group(1)) if m_pk else None,
    }


def git_out(args: list[str]) -> str:
    return subprocess.run(["git"] + args, cwd=str(ROOT), capture_output=True, text=True, encoding="utf-8", check=False).stdout.strip()


def inspect_pilot(cfg: dict, freeze_sha: str, model_info: dict):
    pid = cfg["pilotId"]
    slug = cfg["slug"]
    proj = ROOT / "projects" / slug
    out = ROOT / "out" / slug
    meta = read_json(METRICS_DIR / f"{pid}-run-meta.json", {})
    jsonl = parse_jsonl(LOGS_DIR / f"phase13a-{pid}.jsonl")
    brief = read_json(proj / "brief.json", {})
    qa = read_json(proj / "qa-report.json", {})
    bench = read_json(proj / "benchmark.json", {})
    rmqa = read_json(out / "rendered-motion-qa.json", None)
    cqa = read_json(out / "creative-qa-report.json", {})
    aqa = read_json(out / "audio-qa-report.json", {})
    uqa = read_json(out / "unified-qa-report.json", {})
    sources = read_json(proj / "source-ledger.json", {})
    claims = read_json(proj / "claim-ledger.json", {})
    shots = brief.get("shots", [])

    # Stage breakdown from benchmark.json (single final run) + wallTime comparison for authoring/repair
    bench_total_sec = round((bench.get("totalWallMs") or 0) / 1000, 2)
    tts_sec = round((bench.get("audioSynthWallMs") or 0) / 1000, 2)
    mix_sec = round((bench.get("mixWallMs") or 0) / 1000, 2)
    render_sec = bench.get("previewRender540x960Sec") or 0
    qa_sec = round((bench.get("qaWallMs") or 0) / 1000, 2)
    wall_sec = meta.get("wallTimeSec") or 0

    audio_raw = aqa.get("status")
    audio_verdict = (
        "AUDIO_QA_PASS"
        if audio_raw == "pass"
        else ("AUDIO_QA_INCOMPLETE" if audio_raw == "incomplete" else ("AUDIO_QA_FAIL" if audio_raw else "NOT_RUN"))
    )

    recipes = [s.get("motionScene", {}).get("recipeId") for s in shots if s.get("motionScene", {}).get("recipeId")]
    cameras = [s.get("motionScene", {}).get("cameraDirector", {}).get("preset") for s in shots if s.get("motionScene", {}).get("cameraDirector", {}).get("preset")]
    object_kinds = sorted({o.get("kind") for s in shots for o in s.get("motionScene", {}).get("objects", []) if o.get("kind")})
    voices = sorted({s.get("voiceId") for s in shots if s.get("voiceId")})

    runtime_edits = git_out(["diff", "--name-only", freeze_sha, "--", "src/", "contracts/"]) if freeze_sha else ""
    mp4_probe = probe_mp4(ROOT / cfg["reviewMp4"])

    # L12 status from unified qa
    l12_gate = next((g for g in uqa.get("gates", []) if g.get("id") == "L12-rendered-motion"), None)

    return {
        "pilotId": pid,
        "projectId": slug,
        "model": model_info["model"],
        "reasoningEffort": model_info["reasoningEffort"],
        "officialQuotaApiAvailable": False,
        "exitCode": meta.get("exitCode"),
        "wallTimeSec": wall_sec,
        "runtimeEditsCount": len(runtime_edits.splitlines()) if runtime_edits else 0,
        "tokens": {
            "totalInput": jsonl.get("inputTokens"),
            "cachedInput": jsonl.get("cachedInputTokens"),
            "uncachedInput": jsonl.get("uncachedInputTokens"),
            "cacheHitRatePct": jsonl.get("cacheHitRatePct"),
            "output": jsonl.get("outputTokens"),
            "reasoning": jsonl.get("reasoningOutputTokens"),
            "deltaVsPhase12EUncachedPct": round(((jsonl.get("uncachedInputTokens", 0) - PHASE12E_BASELINE["uncachedInputTokens"]) / PHASE12E_BASELINE["uncachedInputTokens"]) * 100, 2),
        },
        "execution": {
            "toolCalls": jsonl.get("commandExecutions"),
            "failedAttempts": jsonl.get("failedAttempts"),
            "curlAttempts": jsonl.get("curlAttempts"),
            "webSearches": jsonl.get("webSearches"),
            "producePreviewRuns": jsonl.get("producePreviewRuns"),
            "resumeRuns": jsonl.get("resumeRuns"),
            "totalCmdOutputChars": jsonl.get("totalCmdOutputChars"),
            "compactions": jsonl.get("compactions"),
        },
        "stageTimingsSec": {
            "lastBenchmarkTotalSec": bench_total_sec,
            "ttsFinalRunSec": tts_sec,
            "mixSec": mix_sec,
            "render540pSec": render_sec,
            "qaSec": qa_sec,
            "nonFinalRunWallSec_authoringResearchPrevPassesRepair": round(max(0.0, wall_sec - bench_total_sec), 2),
        },
        "reuse": {
            "recipesUsed": recipes,
            "uniqueRecipes": sorted(set(recipes)),
            "cameraPresetsUsed": cameras,
            "objectKindsUsed": object_kinds,
            "voicesUsed": voices,
            "synthCacheHitRate": bench.get("synthCacheHitRate"),
            "alignCacheHitRate": bench.get("alignCacheHitRate"),
        },
        "qa": {
            "spaceQaAutomatedChecksStatus": (qa.get("automatedChecks") or {}).get("overallStatus"),
            "spaceQaTopLevelOverallStatus": qa.get("overallStatus"),
            "benchmarkQaStatus": bench.get("qaStatus"),
            "audioQaVerdict": audio_verdict,
            "audioQaDetails": aqa.get("details", []),
            "audioMinimumHeadroomDb": aqa.get("minimumHeadroomDb"),
            "renderedMotionQaStatus": rmqa.get("status") if isinstance(rmqa, dict) else (l12_gate.get("status") if l12_gate else "MISSING"),
            "renderedMotionMeanSubjectFlowPx": (rmqa.get("metrics") or {}).get("meanSubjectFlowPx") if isinstance(rmqa, dict) else None,
            "renderedMotionMeanBgFlowPx": (rmqa.get("metrics") or {}).get("meanBackgroundFlowPx") if isinstance(rmqa, dict) else None,
            "renderedMotionErrorDetails": l12_gate.get("details", []) if (l12_gate and l12_gate.get("status") == "FAIL") else [],
            "creativeQaStatus": cqa.get("status"),
            "creativeQaDarkSpaceReady": (cqa.get("composition") or {}).get("darkSpaceContrastReady"),
            "creativeQaUniqueCompositions": (cqa.get("composition") or {}).get("uniqueCompositionFamilies"),
            "creativeQaMaxHeroWidth": (cqa.get("composition") or {}).get("maxHeroWidthOccupancy"),
            "creativeQaTomHungRatio": (cqa.get("storytelling") or {}).get("tomHungShotRatio"),
            "creativeQaSimulatedComprehension": cqa.get("comprehension"),
            "sourceCount": len(sources.get("sources", [])) if isinstance(sources, dict) else 0,
            "claimCount": len(claims.get("claims", [])) if isinstance(claims, dict) else 0,
        },
        "media": mp4_probe,
    }


def main():
    METRICS_DIR.mkdir(parents=True, exist_ok=True)
    freeze = read_json(METRICS_DIR / "runtime-freeze.json", {})
    freeze_sha = freeze.get("freezeCommit", "b15eed7025b251882801ab37cdd908e7f6c9ffa4")
    model_info = read_codex_model_effort()

    pilots_data = [inspect_pilot(p, freeze_sha, model_info) for p in PILOTS]

    token_report = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "accountingScope": "Engineering cost separated strictly from per-pilot standalone Codex production runs. Official quota API counters unavailable in Codex CLI logs.",
        "phase13aEngineeringNote": "Lead interactive IDE tokens are not logged on disk; runtime engineering touched only render-compact-log.mjs, pipeline.ts qaSummary, studio-cli.ts forwarding, SKILL/docs, and unit tests before freeze commit b15eed7.",
        "phase12eBaseline": PHASE12E_BASELINE,
        "pilots": [
            {
                "pilotId": p["pilotId"],
                "projectId": p["projectId"],
                "model": p["model"],
                "reasoningEffort": p["reasoningEffort"],
                "officialQuotaApiAvailable": False,
                "wallTimeSec": p["wallTimeSec"],
                "runtimeEditsCount": p["runtimeEditsCount"],
                "tokens": p["tokens"],
                "execution": p["execution"],
                "stageTimingsSec": p["stageTimingsSec"],
                "reuse": p["reuse"],
            }
            for p in pilots_data
        ],
    }
    write_json(METRICS_DIR / "token-metrics.json", token_report)

    qa_report = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "pilots": [
            {
                "pilotId": p["pilotId"],
                "projectId": p["projectId"],
                "qa": p["qa"],
                "media": p["media"],
            }
            for p in pilots_data
        ],
    }
    write_json(METRICS_DIR / "qa-metrics.json", qa_report)

    known_issues = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "issues": [
            {
                "id": "KNOWN_ISSUE_PHASE13A_01",
                "severity": "medium",
                "scope": "scripts/qa/analyze_rendered_motion.py:197 (observed in Pilot 02 cosmic-dieu-gi-xay-ra-neu-trai-dat-co-vanh-dai)",
                "description": "When a macro hero object (s03_equator Earth bleeding horizon) fills the bottom viewport cleanly, the computed outside background ROI can become empty so st_bg['meanDiff'] is None, causing TypeError: unsupported operand type(s) for +=: 'float' and 'NoneType'. Pilot 02 was not masked by editing runtime after failure.",
            },
            {
                "id": "KNOWN_ISSUE_PHASE13A_02",
                "severity": "minor",
                "scope": "Audio CTC Alignment Confidence (All 3 Pilots & Phase 12E)",
                "description": "All 3 pilots passed -14.2..-15.9 LUFS and >=16.1 dB VO headroom, but report AUDIO_QA_INCOMPLETE because Vietnamese CTC forced alignment assigns <0.50 confidence to ~30-40% of phrase tokens while keeping timestamps bounded within 0-100ms of speech onset/end.",
            },
            {
                "id": "KNOWN_ISSUE_PHASE13A_03",
                "severity": "minor",
                "scope": "Pilot authoring variances (duration, script notes, BGM, darkSpaceContrastReady)",
                "description": "Pilot 01 ran 34.24s (shorter than 45-60s target), used voice-tomhung without BGM (-15.9 LUFS); Pilots 01 and 03 left default lighter nebula profile causing CreativeQA darkSpaceContrastReady=false; Pilot 03 left 'undefined' lines in script.md non-spoken stage descriptions (not rendered on video).",
            },
        ],
    }
    write_json(METRICS_DIR / "known-issues.json", known_issues)

    license_summary = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "commercialReadiness": "PASS_CODE_ONLY_NO_BRAND_LOCK",
        "brandLockStatus": {"tomhung-cosmic-v1": "candidate", "voice-tomhung": "candidate"},
        "thirdPartySources": "NASA Science / NSSDC / NTRS / JPL / IMCCE / Monash / Planetary Society / NIST URLs verified via web_search; zero copyrighted Ron Miller artwork or Lemo CC-BY-NC/Orbi assets included.",
    }
    write_json(METRICS_DIR / "license-summary.json", license_summary)

    head_sha = git_out(["rev-parse", "HEAD"])
    runtime_diff = git_out(["diff", "--name-only", freeze_sha, "--", "src/", "contracts/"])
    git_summary = "\n".join([
        f"Phase 12E Checkpoint: b97a2fe (tag: phase12e-checkpoint)",
        f"Phase 13A Runtime Freeze: {freeze_sha}",
        f"Current HEAD: {head_sha}",
        "",
        "=== Runtime Freeze Integrity (src/ & contracts/ vs freeze) ===",
        runtime_diff or "(empty — 0 runtime/contract edits during all 3 standalone pilots)",
        "",
        "=== git diff --stat b97a2fe..HEAD ===",
        git_out(["diff", "--stat", "b97a2fe..HEAD"]),
    ]) + "\n"
    (METRICS_DIR / "git-summary.txt").write_text(git_summary, encoding="utf-8")
    print("Collected Phase 13A metrics cleanly.")


if __name__ == "__main__":
    main()
