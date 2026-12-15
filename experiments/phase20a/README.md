# Phase 20A · isolated efficiency pilot

This opt-in experiment runs in a separate worktree and requires the installed tooling and repository-local assets from a provisioned Studio checkout. It pins the same Lemo Native backend as Production v3.1. The benchmark topic is original to this phase. Its source, authored script, scene file and aligned display phrases are in this directory.

Run these commands from the experiment worktree. Use fresh worktree-local pilot caches for a new cold measurement. Resource provisioning, cold/warm execution, and semantic review are separate so the performance claim has an explicit scope. Run the warm checks before recording the semantic review, because that review updates the delivery evidence from the cold checkpoint.

```powershell
python -X utf8 experiments/phase20a/pilot.py voice --resources D:/animation-studio
python -X utf8 experiments/phase20a/pilot.py cold --run-id controlled --side A --resources D:/animation-studio
python -X utf8 experiments/phase20a/pilot.py cold --run-id controlled --side B --resources D:/animation-studio
python -X utf8 experiments/phase20a/pilot.py warm --run-id controlled --side A --resources D:/animation-studio
python -X utf8 experiments/phase20a/pilot.py warm --run-id controlled --side B --resources D:/animation-studio
```

The phrase plan is tied to the actual local donor alignment. If the voice or timestamps change, inspect and regenerate the display phrases using the production alignment path. Preview technical QA is unchanged. A human or agent inspecting the decoded output can record findings for the exact artifact with `review_pilot.py`. Its saved observations describe the Phase 20A pilot. Reassess them for a different edit.

The `report.py prepare` command exports allowed review evidence, timing summaries, a compact contact sheet per side, an early style frame and stills, an onion skin, camera trajectory plots and the comparison reel. `report.py package` validates each entry hash and creates media, Lite and full archives. The committed evidence omits rendered media and local logs. The JSON measurements are under `reports/` and the review bundles are produced outside version control.

If a dedicated run provides its CLI JSONL, run `python -X utf8 experiments/phase20a/telemetry.py <known-attempt.jsonl> --episode marble-earth --stage storyboard --role worker`. Keep the source trace private and retain only the structured summary. Assign each completed turn to a single episode and stage or declare attribution unavailable.
