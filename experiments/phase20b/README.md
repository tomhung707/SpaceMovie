# Phase 20B · Codex usage and targeted review

This experiment does not replace the v3.1 entrypoint. Work from an isolated experiment checkout. Native media, TTS and caches are local. A benchmark attempt's raw JSONL stays under an ignored `.cache` directory and a known attempt ID. Do not publish it.

```powershell
python -X utf8 experiments/phase20b/context.py stage qa
python -X utf8 experiments/phase20b/context.py assets "jump landing gravity zoom" --limit 5
python -X utf8 experiments/phase20b/visual.py <native-delivery> --output <review-directory>
python -X utf8 experiments/phase20b/visual.py <native-delivery> --output <review-directory> --target-frame 420
python -X utf8 experiments/phase20b/usage.py episode --id episode-a --topic "Tên video" --delivery <native-delivery> --attempt <sanitized-attempt.json> --output <episode-report.json>
python -X utf8 experiments/phase20b/usage.py batch --episode <episode-report.json> --output <batch-report.json>
```

`benchmark.py` offers the bounded `small`, `author` and `review` stages. It requires the existing ChatGPT CLI login and refuses reuse of an attempt ID. Use `--image` and `--film` for the visual turn. Pass the installed native `codex.exe` using `--quota-executable` to capture official account snapshots around a review. Snapshots represent the account, not the episode's token or quota usage. Versions and exact results are in the review report.

`render_pair.py voice` prepares the shared local voice donor. `preview` runs the Native renderer and technical QA for either independently authored `--film`, with the frozen `--phrases` from this phase. `semantic-review` verifies the current SHA and the master gate before recording the private-review fingerprint. `resume-review` runs the standard resume when the fingerprint differs. It never approves or renders masters.

`delivery.py collect` assembles the measured comparison in an output directory. `package` builds allowlisted review, video and full archives. The compact contact sheet helps orient review. A targeted strip or onion skin opens a selected interval. For deep review use standard decoded QA and the full MP4 and contact evidence.
