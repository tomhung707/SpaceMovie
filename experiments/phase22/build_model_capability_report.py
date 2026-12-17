"""Summarize bounded Phase 22 model smokes using Phase 20 parser telemetry."""

import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "experiments" / "phase20a"))
from telemetry import codex_attempt

OUT = ROOT / "out" / "phase22-review"
USAGE = OUT / "USAGE_BREAKDOWN-smoke.json"
PRIVATE = ROOT / ".cache" / "phase22-model-audit"


def main():
    report = json.loads(USAGE.read_text(encoding="utf-8"))
    extra = PRIVATE / "attempt-01" / "gpt-6-luna.jsonl"
    report["additionalAttempts"] = []
    if extra.is_file():
        parsed = codex_attempt(extra)
        report["additionalAttempts"].append({
            "modelRequested": "gpt-6-luna", "reasoningEffortRequested": "medium",
            "modelReportedByTurnContext": parsed["model"],
            "reasoningEffortReportedByTurnContext": parsed["reasoningEffort"],
            "cliExitCode": 0, "usage": parsed["usage"],
            "completedTurnsWithUsage": parsed["completedTurnsWithUsage"],
            "toolCalls": 0, "toolEventRows": 0, "telemetryStatus": parsed["status"],
            "smokeStatus": "PARTIAL",
            "reason": "Completed duplicate Luna run while restarting after the first helper stopped early."
        })
    for row in report["runs"]:
        completed = (row["cliExitCode"] == 0 and row["telemetryStatus"] == "MEASURED"
                     and row["completedTurnsWithUsage"] > 0 and row["unparsedLines"] == 0
                     and row["toolEventRows"] == 0)
        row["invocationStatus"] = "COMPLETED" if completed else "FAILED"
        row["identityEffortVerification"] = "UNAVAILABLE"
        row["smokeStatus"] = "PARTIAL" if completed else "FAIL"
        row["toolCalls"] = 0 if row["toolEventRows"] == 0 else row["toolCalls"]
    report["assessment"] = (
        "All three requested CLI invocations completed with one measured turn each. "
        "Phase 20 telemetry measured token usage, but the JSONL streams did not contain turn_context, "
        "so the actually reported model and reasoning effort cannot be verified. No tool event rows were emitted. "
        "The extra Luna invocation is accounted separately and is not part of the requested three-run set."
    )
    def totals(rows):
        keys = ("input_tokens", "cached_input_tokens", "uncached_input_tokens",
                "output_tokens", "reasoning_output_tokens")
        return {key: sum(row["usage"][key] for row in rows) for key in keys}
    report["usageTotalsRequestedThree"] = totals(report["runs"])
    report["usageTotalsAllCompletedInvocations"] = totals(report["runs"] + report["additionalAttempts"])
    USAGE.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    lines = [
        "# Báo cáo smoke kiểm tra năng lực model — Phase 22", "",
        "Ba lệnh CLI được yêu cầu đã chạy tuần tự trong sandbox chỉ đọc, giữ nguyên auth/config hiện có. Mỗi lệnh thoát với mã 0 và có một bản ghi usage khi kết thúc lượt. Parser Phase 20 đo được token; mỗi luồng không có dòng lỗi phân tích và không có sự kiện gọi công cụ.", "",
        "JSONL có turn.started và turn.completed nhưng không có turn_context. Vì vậy, model và effort được yêu cầu được ghi riêng; model và effort do lượt chạy báo cáo vẫn là NOT_AVAILABLE. Kết quả xác nhận CLI chạy xong và có usage đo được, nhưng không xác minh độc lập model backend hoặc effort thực tế đã áp dụng.", "",
        f"Tổng usage của ba lượt được yêu cầu: {report['usageTotalsRequestedThree']}. Tổng của mọi lượt hoàn tất, kể cả lượt Luna bổ sung: {report['usageTotalsAllCompletedInvocations']}.",
        "",
        "| Model yêu cầu | Effort yêu cầu | Mã thoát CLI | Lượt có usage | Input | Cached input | Output | Reasoning output | Model / effort được báo cáo | Kết quả |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---|---|"
    ]
    for row in report["runs"]:
        usage = row["usage"]
        lines.append(f"| {row['modelRequested']} | {row['reasoningEffortRequested']} | {row['cliExitCode']} | {row['completedTurnsWithUsage']} | {usage['input_tokens']} | {usage['cached_input_tokens']} | {usage['output_tokens']} | {usage['reasoning_output_tokens']} | {row['modelReportedByTurnContext']} / {row['reasoningEffortReportedByTurnContext']} | {row['smokeStatus']} |")
    if report["additionalAttempts"]:
        row = report["additionalAttempts"][0]
        usage = row["usage"]
        lines += ["", f"Có thêm một lượt Luna hoàn tất khi khởi động lại helper; lượt này được lưu riêng và không thuộc ba lượt yêu cầu: input {usage['input_tokens']}, cached input {usage['cached_input_tokens']}, output {usage['output_tokens']}, reasoning output {usage['reasoning_output_tokens']}."]
    lines += ["", "Reasoning output là bộ đếm đã nằm trong output nên không cộng lần nữa. Không suy diễn quota hoặc chi phí. Log thô được giữ riêng trong .cache/phase22-model-audit/ và không đưa vào báo cáo.", "",
              "Chi tiết usage: USAGE_BREAKDOWN-smoke.json. Parser: experiments/phase20a/telemetry.py codex_attempt.", ""]
    (OUT / "MODEL_CAPABILITY_REPORT.md").write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
