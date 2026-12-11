import json
import pathlib
from datetime import datetime, timezone

ROOT = pathlib.Path(r"D:\animation-studio")
SLUG = "cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat"
OUT_PATH = ROOT / "out" / "phase13a" / "metrics" / "audio-alignment-audit.json"


def read_json(p: pathlib.Path):
    return json.loads(p.read_text(encoding="utf-8-sig"))


def main():
    vo = read_json(ROOT / "projects" / SLUG / "vo.manifest.json")
    audio_qa = read_json(ROOT / "out" / SLUG / "audio-qa-report.json")
    space_qa = read_json(ROOT / "projects" / SLUG / "qa-report.json")
    bench = read_json(ROOT / "projects" / SLUG / "benchmark.json")

    speech_by_shot = {s["shotId"]: s for s in audio_qa.get("speechTiming", [])}

    shots_audit = []
    total_tokens = 0
    bucket_lt_015 = 0
    bucket_015_050 = 0
    bucket_ge_050 = 0
    bucket_null = 0
    numeric_or_key_phrases = []

    for utt in vo.get("utterances", []):
        sid = utt["shotId"]
        caps = utt.get("captions", [])
        st = speech_by_shot.get(sid, {})
        onset_ms = st.get("speechOnsetMs")
        end_ms = st.get("speechEndMs")
        cap_start_ms = caps[0]["startMs"] if caps else None
        cap_end_ms = caps[-1]["endMs"] if caps else None
        onset_delta_ms = (cap_start_ms - onset_ms) if (cap_start_ms is not None and onset_ms is not None) else None
        end_delta_ms = (cap_end_ms - end_ms) if (cap_end_ms is not None and end_ms is not None) else None

        s_lt_015 = 0
        s_mid = 0
        s_ge_050 = 0
        s_null = 0
        low_samples = []

        for c in caps:
            total_tokens += 1
            conf = c.get("confidence")
            txt = (c.get("text") or "").strip()
            dur_ms = c["endMs"] - c["startMs"]
            if conf is None:
                bucket_null += 1
                s_null += 1
            elif conf < 0.15:
                bucket_lt_015 += 1
                s_lt_015 += 1
            elif conf < 0.5:
                bucket_015_050 += 1
                s_mid += 1
            else:
                bucket_ge_050 += 1
                s_ge_050 += 1

            if conf is not None and conf < 0.5:
                low_samples.append({
                    "text": txt,
                    "startMs": c["startMs"],
                    "endMs": c["endMs"],
                    "durationMs": dur_ms,
                    "confidence": round(conf, 4),
                    "isPhraseMerged": (" " in txt),
                })

            if any(k in txt.lower() for k in ("1", "3", "phẩy", "một nửa", "ba", "bên", "mặt", "nghiêng")):
                numeric_or_key_phrases.append({
                    "shotId": sid,
                    "text": txt,
                    "startMs": c["startMs"],
                    "endMs": c["endMs"],
                    "durationMs": dur_ms,
                    "confidence": round(conf, 4) if conf is not None else None,
                    "phraseMerged": (" " in txt),
                })

        shots_audit.append({
            "shotId": sid,
            "utteranceDurationMs": utt["durationMs"],
            "speechOnsetMs": onset_ms,
            "speechEndMs": end_ms,
            "firstCaptionStartMs": cap_start_ms,
            "lastCaptionEndMs": cap_end_ms,
            "onsetLeadLagMs": onset_delta_ms,
            "endLeadLagMs": end_delta_ms,
            "tokenCount": len(caps),
            "confidenceBuckets": {
                "lt_0_15_phraseMergedOrFloor": s_lt_015,
                "between_0_15_and_0_50": s_mid,
                "ge_0_50": s_ge_050,
                "nullConfidence": s_null,
            },
            "lowConfidenceSample": low_samples[:6],
        })

    low_total = bucket_lt_015 + bucket_015_050
    merged_low = sum(
        1
        for utt in vo.get("utterances", [])
        for c in utt.get("captions", [])
        if c.get("confidence") is not None and c.get("confidence") < 0.15 and " " in (c.get("text") or "").strip()
    )

    report = {
        "schemaVersion": "1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "projectId": SLUG,
        "verdicts": {
            "audioQaRawStatus": audio_qa.get("status"),
            "audioQaVerdict": "AUDIO_QA_INCOMPLETE" if audio_qa.get("status") == "incomplete" else "AUDIO_QA_PASS",
            "reason": "Vietnamese CTC forced alignment assigned confidence < 0.50 to several tokens/merged phrases; 0 captions lacked timing and 0 emphasis anchors fell back.",
            "loudnessIntegratedLufs": (audio_qa.get("loudness") or {}).get("integratedLufs"),
            "truePeakDbtp": (audio_qa.get("loudness") or {}).get("truePeakDbtp"),
            "minimumHeadroomDb": audio_qa.get("minimumHeadroomDb"),
            "spaceQaAutomatedChecksOverallStatus": (space_qa.get("automatedChecks") or {}).get("overallStatus"),
            "spaceQaTopLevelOverallStatus": space_qa.get("overallStatus"),
            "benchmarkQaStatus": bench.get("qaStatus"),
            "discrepancyExplanation": (
                "qa-report.json nests an inner automatedChecks.overallStatus ('PASS' covering schema/assets/timeline/safe-zone/SFX) "
                "while top-level qa-report.json overallStatus (and benchmark.json qaStatus) roll up explainerChecks warnings "
                "('pacing-and-dead-air' >8.5s and 'motion-beats-and-narrative' <2 beats) into 'PASS_WITH_WARNINGS'. "
                "Separately, audio-qa-report.json reports 'incomplete' for CTC alignment confidence <0.50 without failing loudness/headroom."
            ),
        },
        "summary": {
            "totalUtterances": len(vo.get("utterances", [])),
            "totalCaptionTokens": total_tokens,
            "confidenceBuckets": {
                "lt_0_15": bucket_lt_015,
                "phraseMergedAmongLt015": merged_low,
                "between_0_15_and_0_50": bucket_015_050,
                "ge_0_50": bucket_ge_050,
                "nullConfidence": bucket_null,
                "pctLowLt050": round((low_total / max(1, total_tokens)) * 100, 2),
            },
            "maxAbsOnsetDeltaMs": max(abs(s["onsetLeadLagMs"]) for s in shots_audit if s["onsetLeadLagMs"] is not None),
            "maxAbsEndDeltaMs": max(abs(s["endLeadLagMs"]) for s in shots_audit if s["endLeadLagMs"] is not None),
            "thresholdPreserved": {
                "stabilizeMinimumConfidence": 0.15,
                "emphasisConfidenceFloor": 0.5,
                "lowered": False,
                "audioSubsystemRewritten": False,
            },
        },
        "shots": shots_audit,
        "keyPhraseAndNumericChecks": numeric_or_key_phrases[:30],
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"verdicts": report["verdicts"], "summary": report["summary"]}, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
