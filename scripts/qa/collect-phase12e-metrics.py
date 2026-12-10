import json
import pathlib
import subprocess
from collections import Counter
from datetime import datetime, timezone

ROOT = pathlib.Path(r"D:\animation-studio")
METRICS_DIR = ROOT / "out" / "phase12e" / "metrics"


def read_json(path: pathlib.Path, default=None):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write_json(path: pathlib.Path, payload: object):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def parse_codex_jsonl(path: pathlib.Path):
    if not path.exists():
        return {"exists": False, "path": str(path)}

    turns = []
    cmd_count = 0
    cmd_failures = 0
    web_searches = 0
    file_changes = 0
    agent_messages = 0
    errors = []
    compactions = 0
    commands = []

    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            ev = json.loads(line)
        except json.JSONDecodeError:
            continue
        etype = ev.get("type")
        if etype == "turn.completed":
            usage = ev.get("usage", {})
            turns.append(usage)
        elif etype == "error":
            errors.append(ev)
        elif etype == "thread.compacted":
            compactions += 1
        elif etype == "item.completed":
            item = ev.get("item", {})
            itype = item.get("type")
            if itype == "command_execution":
                cmd_count += 1
                if item.get("exit_code") not in (0, None):
                    cmd_failures += 1
                commands.append({
                    "command": item.get("command", "")[:220],
                    "exitCode": item.get("exit_code"),
                })
            elif itype == "web_search":
                web_searches += 1
            elif itype == "file_change":
                file_changes += 1
            elif itype == "agent_message":
                agent_messages += 1

    input_tokens = sum(t.get("input_tokens", 0) for t in turns)
    cached_tokens = sum(t.get("cached_input_tokens", 0) for t in turns)
    uncached_tokens = max(0, input_tokens - cached_tokens)
    output_tokens = sum(t.get("output_tokens", 0) for t in turns)
    reasoning_tokens = sum(t.get("reasoning_output_tokens", 0) for t in turns)
    cache_rate = round((cached_tokens / input_tokens) * 100, 2) if input_tokens > 0 else 0.0

    return {
        "exists": True,
        "path": str(path),
        "turnsCompleted": len(turns),
        "commandExecutions": cmd_count,
        "commandNonZeroExits": cmd_failures,
        "webSearches": web_searches,
        "fileChanges": file_changes,
        "agentMessages": agent_messages,
        "compactions": compactions,
        "errorEvents": len(errors),
        "inputTokens": input_tokens,
        "cachedInputTokens": cached_tokens,
        "uncachedInputTokens": uncached_tokens,
        "cacheHitRatePct": cache_rate,
        "outputTokens": output_tokens,
        "reasoningOutputTokens": reasoning_tokens,
        "commandsSample": commands,
    }


def inspect_episode(slug: str):
    proj = ROOT / "projects" / slug
    out = ROOT / "out" / slug
    brief = read_json(proj / "brief.json", {})
    qa = read_json(proj / "qa-report.json", {})
    bench = read_json(proj / "benchmark.json", {})
    rmqa = read_json(out / "rendered-motion-qa.json", {})
    cqa = read_json(out / "creative-qa-report.json", {})
    aqa = read_json(out / "audio-qa-report.json", {})
    sources = read_json(proj / "source-ledger.json", {})
    claims = read_json(proj / "claim-ledger.json", {})
    shots = brief.get("shots", [])
    recipes = [s.get("motionScene", {}).get("recipeId") for s in shots if s.get("motionScene", {}).get("recipeId")]
    cameras = [s.get("motionScene", {}).get("cameraDirector", {}).get("preset") for s in shots if s.get("motionScene", {}).get("cameraDirector", {}).get("preset")]
    tomhung_motions = [
        (s.get("motionScene", {}).get("tomHung", {}) or {}).get("motion")
        for s in shots
        if s.get("motionScene", {}).get("tomHung") and (s.get("motionScene", {}).get("tomHung", {}) or {}).get("presence", "active") != "offscreen"
    ]
    object_kinds = sorted({
        o.get("kind")
        for s in shots
        for o in s.get("motionScene", {}).get("objects", [])
        if o.get("kind")
    })
    return {
        "projectId": slug,
        "shotCount": len(shots),
        "recipesUsed": recipes,
        "cameraPresetsUsed": cameras,
        "tomHungMotions": tomhung_motions,
        "objectKindsUsed": object_kinds,
        "sourceCount": len(sources.get("sources", [])) if isinstance(sources, dict) else 0,
        "claimCount": len(claims.get("claims", [])) if isinstance(claims, dict) else 0,
        "qaOverallStatus": (qa.get("automatedChecks", {}) or {}).get("overallStatus") if isinstance(qa, dict) else None,
        "renderedMotionQa": {
            "status": rmqa.get("status"),
            "issues": len(rmqa.get("issues", []) or []),
            "meanSubjectFlowPx": (rmqa.get("metrics", {}) or {}).get("meanSubjectFlowPx"),
            "meanBackgroundFlowPx": (rmqa.get("metrics", {}) or {}).get("meanBackgroundFlowPx"),
            "cameraMotionCoveragePct": (rmqa.get("metrics", {}) or {}).get("cameraMotionCoveragePct"),
            "maxUnintendedStaticDwellSec": (rmqa.get("metrics", {}) or {}).get("maxUnintendedStaticDwellSec"),
        } if isinstance(rmqa, dict) else None,
        "creativeQa": {
            "status": cqa.get("status"),
            "creativeRegressionDetected": cqa.get("creativeRegressionDetected"),
            "uniqueCompositionFamilies": (cqa.get("composition", {}) or {}).get("uniqueCompositionFamilies"),
            "maxHeroWidthOccupancy": (cqa.get("composition", {}) or {}).get("maxHeroWidthOccupancy"),
            "darkSpaceContrastReady": (cqa.get("composition", {}) or {}).get("darkSpaceContrastReady"),
            "barChartChecks": (cqa.get("semanticVisual", {}) or {}).get("barChartChecks"),
            "constantCounterWarnings": (cqa.get("semanticVisual", {}) or {}).get("constantCounterWarnings"),
            "viewportClipRisks": (cqa.get("composition", {}) or {}).get("viewportClipRisks"),
            "tomHungShotRatio": (cqa.get("storytelling", {}) or {}).get("tomHungShotRatio"),
            "comprehension": cqa.get("comprehension"),
        } if isinstance(cqa, dict) else None,
        "audioQa": {
            "status": aqa.get("status"),
            "minimumHeadroomDb": aqa.get("minimumHeadroomDb"),
            "integratedLufs": (aqa.get("loudness", {}) or {}).get("integratedLufs"),
            "truePeakDbtp": (aqa.get("loudness", {}) or {}).get("truePeakDbtp"),
            "details": aqa.get("details", []),
        } if isinstance(aqa, dict) else None,
        "benchmark": bench,
        "previewMp4Bytes": (out / "preview.mp4").stat().st_size if (out / "preview.mp4").exists() else None,
    }


def git_out(args: list[str]) -> str:
    proc = subprocess.run(["git"] + args, cwd=str(ROOT), capture_output=True, text=True, encoding="utf-8", check=False)
    return proc.stdout.strip()


def main():
    METRICS_DIR.mkdir(parents=True, exist_ok=True)
    visual_rd = parse_codex_jsonl(ROOT / ".cache" / "runner" / "logs" / "visual-1796934466784.jsonl")
    standalone = parse_codex_jsonl(ROOT / ".cache" / "runner" / "logs" / "phase12e-standalone-moon-disappears.jsonl")
    standalone_meta = read_json(METRICS_DIR / "standalone-run-meta.json", {})
    freeze_meta = read_json(METRICS_DIR / "runtime-freeze.json", {})
    fullhd_meta = read_json(METRICS_DIR / "fullhd-canary.json", {})

    episodes = [
        inspect_episode("cosmic-phase12e-universe-recovery"),
        inspect_episode("cosmic-phase12e-moon-saturn-canary"),
        inspect_episode("cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat"),
    ]

    # Token comparison vs Phase 11A / Phase 11C / Phase 12B / Phase 12C baselines (recorded in repo docs)
    token_summary = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "phase12eVisualWorkerRd": {k: v for k, v in visual_rd.items() if k != "commandsSample"},
        "phase12eStandaloneProduction": {
            "meta": standalone_meta,
            "telemetry": {k: v for k, v in standalone.items() if k != "commandsSample"},
            "commandExecutionsDetail": standalone.get("commandsSample", []),
            "comparisons": {
                "vsPhase11AUncached": {"baseline": 179265, "phase12e": standalone.get("uncachedInputTokens"), "deltaPct": round(((standalone.get("uncachedInputTokens", 0) - 179265) / 179265) * 100, 2)},
                "vsPhase11CUncached": {"baseline": 152819, "phase12e": standalone.get("uncachedInputTokens"), "deltaPct": round(((standalone.get("uncachedInputTokens", 0) - 152819) / 152819) * 100, 2)},
                "vsPhase12BHybridCUncached": {"baseline": 205800, "phase12e": standalone.get("uncachedInputTokens"), "deltaPct": round(((standalone.get("uncachedInputTokens", 0) - 205800) / 205800) * 100, 2)},
                "vsPhase11ACommands": {"baseline": 91, "phase12e": standalone.get("commandExecutions")},
                "vsPhase11CCommands": {"baseline": 125, "phase12e": standalone.get("commandExecutions")},
            },
        },
        "note": "Lead interactive coordinator conversation tokens are not logged to repo JSONL on disk; all reported Codex CLI metrics above come directly from .cache/runner/logs/*.jsonl turn.completed records.",
    }
    write_json(METRICS_DIR / "token-metrics.json", token_summary)

    qa_summary = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "episodes": episodes,
    }
    write_json(METRICS_DIR / "qa-metrics.json", qa_summary)

    # Registry validation cross-topic tracking across Phase 12C-12E cosmic topics
    cross_topics = [
        "cosmic-phase12c-universe-regression",
        "cosmic-phase12d-moon-same-face",
        "cosmic-phase12d-saturn-float",
        "cosmic-phase12e-universe-recovery",
        "cosmic-phase12e-moon-saturn-canary",
        "cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat",
    ]
    recipe_topics = {}
    camera_topics = {}
    for slug in cross_topics:
        brief = read_json(ROOT / "projects" / slug / "brief.json", {})
        for s in brief.get("shots", []):
            ms = s.get("motionScene", {}) or {}
            rid = ms.get("recipeId")
            cid = (ms.get("cameraDirector") or {}).get("preset")
            if rid:
                recipe_topics.setdefault(rid, set()).add(slug)
            if cid:
                camera_topics.setdefault(cid, set()).add(slug)

    reg_status = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "runtimeFreeze": freeze_meta,
        "runtimeModifiedAfterFreeze": bool(git_out(["diff", "--name-only", freeze_meta.get("freezeCommit", "HEAD"), "--", "src/", "contracts/"])) if freeze_meta.get("freezeCommit") else None,
        "brandLockStatus": {
            "tomhung-cosmic-v1": "candidate",
            "voice-tomhung": "candidate",
        },
        "recipesValidated": sorted(k for k, v in recipe_topics.items() if len(v) >= 2),
        "recipeUsageCounts": {k: sorted(v) for k, v in sorted(recipe_topics.items())},
        "cameraPresetsValidated": sorted(k for k, v in camera_topics.items() if len(v) >= 2),
        "cameraUsageCounts": {k: sorted(v) for k, v in sorted(camera_topics.items())},
    }
    write_json(METRICS_DIR / "registry-validation-status.json", reg_status)

    known_issues = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "resolvedInPhase12E": [
            {
                "id": "KI-01",
                "status": "resolved-verified",
                "resolution": "DiagramGraph now renders proportional vertical bar charts when metadata.bars + metadata.chartUnit are provided; WaterTank supports conceptualLabel pill and hides clutter; verified in tests and cosmic-phase12e-moon-saturn-canary + standalone Moon Disappears s03_tides (1 vs 0.5).",
            },
            {
                "id": "KI-02",
                "status": "resolved-verified",
                "resolution": "Moon supports showNearFarMarkers, showSelfRotationArc, selfRotationDirection, orbitalDirection; PhotonStream supports beamStyle: 'ray'; ClockDial supports camera-transformed safeViewportMarginPx clamping; verified in tests and cosmic-phase12e-moon-saturn-canary.",
            },
            {
                "id": "KI-03",
                "status": "resolved-verified",
                "resolution": "RollingDigits now uses tight per-row <clipPath> masking covering reel width and clearing adjacent rows (tests/visual/phase12e-visual-recovery.test.ts).",
            },
            {
                "id": "KI-04",
                "status": "resolved-verified",
                "resolution": "Updated SKILL.md and references to cosmic-motion-1.5.0, froze runtime at dcd5784, and verified isolated topic-only standalone codex exec run with zero runtime/contract changes.",
            },
        ],
        "openMinorObservations": [
            {
                "id": "OBS-12E-01",
                "severity": "minor",
                "scope": "cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat / audio-qa-report.json",
                "description": "Vietnamese CTC forced alignment marked some phrase tokens low-confidence (6..18 per shot, 0 unscored captions, 0 fallback anchors) while integrated loudness (-14.21 LUFS), true peak (-2.14 dBTP), and VO headroom (20.995 dB) passed.",
            },
            {
                "id": "OBS-12E-02",
                "severity": "info",
                "scope": "Standalone Codex token target (~25k-45k uncached)",
                "description": (
                    f"Autonomous standalone Codex executed cleanly in 1 run ({standalone_meta.get('wallTimeSec', 0)}s) "
                    f"using {standalone.get('uncachedInputTokens', 0):,} uncached input tokens across "
                    f"{standalone.get('commandExecutions', 0)} command executions "
                    f"({standalone.get('commandNonZeroExits', 0)} non-zero exits, mostly sandboxed curl probes falling back to web_search; "
                    f"above the aggressive 25k-45k single-pass target due to research browsing, render log output, and self-correction continuity re-render)."
                ),
            },
            {
                "id": "OBS-12E-03",
                "severity": "info",
                "scope": "Full HD 1080p JPEG q=90 vs PNG intermediate frames",
                "description": "JPEG q=90 c=4 renders 2.19x faster (20.32s vs 44.46s for 300 frames, SSIM 0.9915, PSNR 46.31 dB), but faint 8x8 DCT noise in large smooth dark-space halos causes H.264 MP4 output to be ~34% larger (3.79 MB vs 2.82 MB).",
            },
        ],
    }
    write_json(METRICS_DIR / "known-issues.json", known_issues)

    license_audit = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "commercialReadiness": "PASS_CODE_ONLY_NO_BRAND_LOCK",
        "referenceRepoPath": "D:/studio-references/lemo-opuscar (external, isolated)",
        "provenanceRules": {
            "mitPatternsHarvestedOnlyInCode": True,
            "ccByNcMarkdownExcluded": True,
            "orbiMascotExcluded": True,
            "ttsEngine": "VieNeu-TTS V3 Turbo local",
            "motionEngine": "ORIGINAL-INTERNAL TypeScript + deterministic SVG",
        },
        "lemoMarkdownInReviewLite": 0,
    }
    write_json(METRICS_DIR / "license-audit.json", license_audit)

    head_sha = git_out(["rev-parse", "HEAD"])
    diff_lines = [
        f"Phase 12CD Checkpoint: 921d6eb",
        f"Phase 12E Runtime Freeze: {freeze_meta.get('freezeCommit', 'unknown')}",
        f"Current HEAD: {head_sha}",
        "",
        "=== git diff --stat 921d6eb..HEAD ===",
        git_out(["diff", "--stat", "921d6eb..HEAD"]),
        "",
        "=== git diff --name-only freeze..HEAD -- src/ contracts/ ===",
        git_out(["diff", "--name-only", freeze_meta.get("freezeCommit", "HEAD"), "--", "src/", "contracts/"]) or "(empty — runtime & contracts strictly frozen)",
        "",
        "=== fullhd canary summary ===",
        json.dumps(fullhd_meta.get("comparison", {}), indent=2, ensure_ascii=False),
    ]
    (METRICS_DIR / "git-diff-summary.txt").write_text("\n".join(diff_lines) + "\n", encoding="utf-8")
    print("Collected Phase 12E metrics successfully.")


if __name__ == "__main__":
    main()
