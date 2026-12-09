# Pacing & Dead-Air Audit — `ep01-last-guest`

- **Measurement Basis:** VO stem + forced word-level alignment ONLY (`vo-stem-word-alignment-only`, zero master-audio RMS assumptions)
- **Total Shots:** `29` (`27` spoken, `2` non-spoken)
- **Total Duration:** `168.93s` (Avg shot: `5.83s`)
- **Time Breakdown:**
  - Active Speech: `155.14s` (**91.84%**)
  - Purposeful Action / Intentional Silence / Normal Cut Buffer: `10.45s` (**6.19%**)
  - Unexplained Dead Air / Excess Waiting: `3.34s` (**1.98%**) across **2** shots
- **Post-Speech Wait:** Mean `0.21s`, Max `0.63s`, Shots `> 1.5s` without hold reason: **0**
- **Continuity / Static Framing Warnings:** `0` (3+ identical static runs: `0`)

## Intentional Cinematic Silence vs. Dead Air

### Intentional Silence / Action Beats
- **s19** (`2s`, `action-beat`): action/events=[tomhung-compass-activate@f8, gate-latch-metal@f26, object-pick@f32, reveal-sting@f38]
- **s20** (`2s`, `intentional-silence`): action/events=[cloth@f22]

### Top Dead-Air & Static Holds to Fix

- **s03** (`TRIM`): dur=`2.5s`, speech=`0.03s`, postSpeech=`0s`, excessDeadAir=`2.02s`, cam=`close-up`, motion=`reach`
- **s15** (`TRIM`): dur=`1.8s`, speech=`0.03s`, postSpeech=`0s`, excessDeadAir=`1.32s`, cam=`wide`, motion=`run`

## Per-Shot Breakdown

| Shot | Time (s) | Dur (s) | Speech [Start-End] (s) | Speech (s) | Lead (s) | Post-Wait (s) | Gap Events | Type | Dead Air (s) | Necessity | Notes |
|---|---:|---:|---:|---:|---:|---:|---|---|---:|---|---|
| s01 | 0-9.27 | 9.27 | 0.21-8.93 | 8.72 | 0.21 | 0.34 | - | spoken | 0 | keep | - |
| s02 | 9.27-13.53 | 4.27 | 0.17-3.91 | 3.74 | 0.17 | 0.36 | - | spoken | 0 | keep | - |
| s03 | 13.53-16.03 | 2.5 | 2.47-2.5 | 0.03 | 2.47 | 0 | - | spoken | 2.02 | trim | - |
| s04 | 16.03-23.2 | 7.17 | 0-6.61 | 6.61 | 0 | 0.56 | - | spoken | 0 | keep | - |
| s05 | 23.2-29.23 | 6.03 | 0.17-5.71 | 5.54 | 0.17 | 0.32 | - | spoken | 0 | keep | - |
| s06 | 29.23-33.23 | 4 | 0.17-4 | 3.83 | 0.17 | 0 | - | spoken | 0 | keep | - |
| s07 | 33.23-36.53 | 3.3 | 0-3.3 | 3.3 | 0 | 0 | - | spoken | 0 | keep | - |
| s08 | 36.53-40.43 | 3.9 | 0-3.4 | 3.4 | 0 | 0.5 | footstep-wood@f105 | spoken | 0 | keep | - |
| s09 | 40.43-48.9 | 8.47 | 0.17-8.47 | 8.29 | 0.17 | 0 | - | spoken | 0 | keep | - |
| s10 | 48.5-52.7 | 4.2 | 0-4.2 | 4.2 | 0 | 0 | - | spoken | 0 | keep | - |
| s11 | 52.7-57.03 | 4.33 | 0-4.33 | 4.33 | 0 | 0 | - | spoken | 0 | keep | - |
| s12 | 56.63-65.93 | 9.3 | 0.17-8.95 | 8.78 | 0.17 | 0.35 | - | spoken | 0 | keep | - |
| s13 | 65.93-71.8 | 5.87 | 0.17-5.55 | 5.38 | 0.17 | 0.32 | - | spoken | 0 | keep | - |
| s14 | 71.8-79.83 | 8.03 | 0.17-7.77 | 7.6 | 0.17 | 0.26 | - | spoken | 0 | keep | - |
| s15 | 79.83-81.63 | 1.8 | 1.77-1.8 | 0.03 | 1.77 | 0 | - | spoken | 1.32 | trim | - |
| s16 | 81.63-85.5 | 3.87 | 0-3.35 | 3.35 | 0 | 0.52 | footstep-stone@f105 | spoken | 0 | keep | - |
| s17 | 85.5-90.07 | 4.57 | 0.17-4.27 | 4.1 | 0.17 | 0.3 | - | spoken | 0 | keep | - |
| s18 | 90.07-98.03 | 7.97 | 0.17-7.61 | 7.44 | 0.17 | 0.36 | - | spoken | 0 | keep | - |
| s19 | 98.03-100.03 | 2 | - | 0 | 0 | 0 | tomhung-compass-activate@f8, gate-latch-metal@f26, object-pick@f32 | action-beat | 0 | keep | - |
| s20 | 100.03-102.03 | 2 | - | 0 | 0 | 0 | cloth@f22 | intentional-silence | 0 | keep | - |
| s21 | 102.03-109.1 | 7.07 | 0.17-7.07 | 6.89 | 0.17 | 0 | - | spoken | 0 | keep | - |
| s22 | 108.7-120.1 | 11.4 | 0-11.4 | 11.4 | 0 | 0 | - | spoken | 0 | keep | - |
| s23 | 119.7-131.67 | 11.97 | 0-11.97 | 11.97 | 0 | 0 | - | spoken | 0 | keep | - |
| s24 | 131.27-139.93 | 8.67 | 0-8.67 | 8.67 | 0 | 0 | - | spoken | 0 | keep | - |
| s25 | 139.93-146.97 | 7.03 | 0-6.49 | 6.49 | 0 | 0.54 | - | spoken | 0 | keep | - |
| s26 | 146.97-154.57 | 7.6 | 0.17-6.97 | 6.8 | 0.17 | 0.63 | - | spoken | 0 | keep | - |
| s27 | 154.57-160.1 | 5.53 | 0.17-5.53 | 5.36 | 0.17 | 0 | - | spoken | 0 | keep | - |
| s28 | 159.7-164.9 | 5.2 | 0-5.2 | 5.2 | 0 | 0 | - | spoken | 0 | keep | - |
| s29 | 164.9-168.93 | 4.03 | 0-3.69 | 3.69 | 0 | 0.34 | - | spoken | 0 | keep | - |

## Editing Recommendations

- Pacing & dead-air ratios pass automated Smart Editing thresholds.
