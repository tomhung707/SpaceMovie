# Artistic & Narrative QA Rubric (`src/qa/qa-runner.ts`)

Technical unit tests and schema validation alone **never** prove a film looks or tells its story well. Phase 4 explicitly separates QA into three distinct layers:

1. **Automated Technical Checks (`automatedChecks` & `continuityChecks`):**
   - Registry coverage & license clearance (`validateProjectAssets`)
   - Frame-accurate timeline & transition overlap bounds (`CompiledTimelineSchema`)
   - Authoritative `aligned-vo` duration on spoken shots, valid `durationConstraints` on silent shots
   - Caption contrast & safe-zone bounds, SFX contact coverage, loudness (`LUFS` / `dBTP`)
   - Camera variety (>=3 distinct camera types) and within-scene lighting continuity

2. **AI-Assisted Visual/Audio Inspection (`aiAssistedReview.rubric`):**
   Inspect extracted keyframes, contact sheet, and low-res preview against all 12 criteria:
   - Narrative purpose clarity per shot; silent readability (story still readable with VO muted)
   - Character identity consistency across cuts and lighting shifts
   - Genuine physical alignment with prop anchors (no standing beside closed door/lantern while "opening" or "picking up")
   - Clean kinematics (no foot sliding, mesh clipping, penetration, or floating sprites)
   - Purposeful camera framing & lighting continuity across cuts
   - Clear foreground/midground/background/fog depth separation
   - Visual/motion variety (no repetitive identical loops across consecutive shots)
   - Subtitle clearance (never obscuring faces/props) & spatial audio plausibility

3. **Human Approval Gate (`humanApproval`):**
   - Initialized as `status: "pending"`. Only the user may transition Gate B or Gate C to `"approved"`.
