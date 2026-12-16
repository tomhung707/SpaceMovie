# Pacing & Dead-Air Audit — `ep01-last-guest`

- **Measurement Basis:** VO stem + forced word-level alignment ONLY (`vo-stem-word-alignment-only`, zero master-audio RMS assumptions)
- **Total Shots:** `44` (`34` spoken, `10` non-spoken)
- **Total Duration:** `300.43s` (Avg shot: `6.83s`)
- **Time Breakdown:**
  - Active Speech: `146.22s` (**48.67%**)
  - Purposeful Action / Intentional Silence / Normal Cut Buffer: `57.98s` (**19.3%**)
  - Unexplained Dead Air / Excess Waiting: `96.23s` (**32.03%**) across **38** shots
- **Post-Speech Wait:** Mean `2.79s`, Max `5.02s`, Shots `> 1.5s` without hold reason: **29**
- **Continuity / Static Framing Warnings:** `1` (3+ identical static runs: `0`)

## Intentional Cinematic Silence vs. Dead Air

### Intentional Silence / Action Beats
- **s01** (`3.5s`, `action-beat`): action/events=[rain@f2, footstep-grass@f15, thunder@f24, footstep-grass@f45, footstep-grass@f75]
- **s03** (`5s`, `intentional-silence`): action/events=[object-place@f18, cloth@f81, lantern-frame-tap@f94, tension-drone@f108]

### Top Dead-Air & Static Holds to Fix

- **s26** (`TRIM`): dur=`5s`, speech=`0.07s`, postSpeech=`4.93s`, excessDeadAir=`4.48s`, cam=`wide`, motion=`idle`
- **s32** (`TRIM`): dur=`8s`, speech=`2.62s`, postSpeech=`5.02s`, excessDeadAir=`4.12s`, cam=`insert`, motion=`pick-up`
- **s24** (`TRIM`): dur=`5s`, speech=`0.07s`, postSpeech=`4.93s`, excessDeadAir=`4.03s`, cam=`wide`, motion=`open-door`
- **s40** (`TRIM`): dur=`4.5s`, speech=`0.18s`, postSpeech=`0s`, excessDeadAir=`3.87s`, cam=`wide`, motion=`idle`
- **s17** (`TRIM`): dur=`6s`, speech=`1.58s`, postSpeech=`4.06s`, excessDeadAir=`3.61s`, cam=`ots`, motion=`idle`
- **s44** (`TRIM`): dur=`5.5s`, speech=`0s`, postSpeech=`0s`, excessDeadAir=`3.3s`, cam=`pull`, motion=`walk`
- **s43** (`TRIM`): dur=`6s`, speech=`1.94s`, postSpeech=`3.62s`, excessDeadAir=`3.17s`, cam=`close-up`, motion=`idle`
- **s29** (`TRIM`): dur=`7.5s`, speech=`3.64s`, postSpeech=`3.48s`, excessDeadAir=`3.03s`, cam=`close-up`, motion=`idle`
- **s39** (`TRIM`): dur=`8s`, speech=`4.24s`, postSpeech=`3.42s`, excessDeadAir=`2.97s`, cam=`medium`, motion=`idle`
- **s13** (`TRIM`): dur=`8s`, speech=`3.84s`, postSpeech=`3.82s`, excessDeadAir=`2.92s`, cam=`close-up`, motion=`reach`
- **s15** (`TRIM`): dur=`8s`, speech=`3.92s`, postSpeech=`3.8s`, excessDeadAir=`2.9s`, cam=`insert`, motion=`place-object`
- **s14** (`TRIM`): dur=`7.5s`, speech=`3.88s`, postSpeech=`3.28s`, excessDeadAir=`2.83s`, cam=`insert`, motion=`idle`
- **s11** (`TRIM`): dur=`5s`, speech=`0s`, postSpeech=`0s`, excessDeadAir=`2.8s`, cam=`wide`, motion=`idle`
- **s18** (`TRIM`): dur=`5s`, speech=`0s`, postSpeech=`0s`, excessDeadAir=`2.8s`, cam=`insert`, motion=`place-object`
- **s19** (`TRIM`): dur=`5s`, speech=`0s`, postSpeech=`0s`, excessDeadAir=`2.8s`, cam=`medium`, motion=`shock`

## Per-Shot Breakdown

| Shot | Time (s) | Dur (s) | Speech [Start-End] (s) | Speech (s) | Lead (s) | Post-Wait (s) | Gap Events | Type | Dead Air (s) | Necessity | Notes |
|---|---:|---:|---:|---:|---:|---:|---|---|---:|---|---|
| s01 | 0-3.5 | 3.5 | - | 0 | 0 | 0 | rain@f2, footstep-grass@f15, thunder@f24 | action-beat | 0 | keep | - |
| s02 | 3.5-8 | 4.5 | 0.32-2.94 | 2.62 | 0.32 | 1.56 | - | dead-air | 0.66 | trim | - |
| s03 | 8-13 | 5 | - | 0 | 0 | 0 | object-place@f18, cloth@f81, lantern-frame-tap@f94 | intentional-silence | 0 | keep | - |
| s04 | 13-17.5 | 4.5 | - | 0 | 0 | 0 | cloth@f73 | dead-air | 2.3 | trim | - |
| s05 | 17.5-24.5 | 7 | 0.34-5.02 | 4.68 | 0.34 | 1.98 | - | dead-air | 1.53 | trim | - |
| s06 | 24.5-31 | 6.5 | 0.38-3.88 | 3.5 | 0.38 | 2.62 | footstep-stone@f135, footstep-stone@f165 | dead-air | 1.72 | trim | - |
| s07 | 31-38.5 | 7.5 | 0.36-7.5 | 7.14 | 0.36 | 0 | - | spoken | 0 | keep | - |
| s08 | 38.1-45.1 | 7 | 0-4.34 | 4.34 | 0 | 2.66 | - | dead-air | 1.76 | trim | - |
| s09 | 45.1-52.1 | 7 | 0.38-4.16 | 3.78 | 0.38 | 2.84 | - | dead-air | 1.94 | trim | - |
| s10 | 52.1-59.6 | 7.5 | 0.3-3.86 | 3.56 | 0.3 | 3.64 | cloth@f123 | dead-air | 2.74 | trim | - |
| s11 | 59.6-64.6 | 5 | - | 0 | 0 | 0 | fire@f10 | dead-air | 2.8 | trim | - |
| s12 | 64.6-71.6 | 7 | 0.3-3.54 | 3.24 | 0.3 | 3.46 | footstep-wood@f105, footstep-wood@f135, footstep-wood@f165 | dead-air | 2.56 | trim | - |
| s13 | 71.6-79.6 | 8 | 0.34-4.18 | 3.84 | 0.34 | 3.82 | cloth@f131 | dead-air | 2.92 | trim | - |
| s14 | 79.6-87.1 | 7.5 | 0.34-4.22 | 3.88 | 0.34 | 3.28 | - | dead-air | 2.83 | trim | - |
| s15 | 87.1-95.1 | 8 | 0.28-4.2 | 3.92 | 0.28 | 3.8 | object-place@f172 | dead-air | 2.9 | trim | - |
| s16 | 95.1-99.6 | 4.5 | - | 0 | 0 | 0 | footstep-wood@f28, cloth@f73 | dead-air | 2.3 | trim | - |
| s17 | 99.6-105.6 | 6 | 0.36-1.94 | 1.58 | 0.36 | 4.06 | - | dead-air | 3.61 | trim | Location jump inn -> ancient-village on hard cut with idle pose. |
| s18 | 105.6-110.6 | 5 | - | 0 | 0 | 0 | cloth@f16, object-place@f34, object-place@f107 | dead-air | 2.8 | trim | - |
| s19 | 110.6-115.6 | 5 | - | 0 | 0 | 0 | wind@f6, wooden-door-close@f16, cloth@f81 | dead-air | 2.8 | trim | - |
| s20 | 115.6-123.6 | 8 | 0.44-5.8 | 5.36 | 0.44 | 2.2 | - | dead-air | 1.3 | trim | - |
| s21 | 123.6-131.6 | 8 | 0.36-5.4 | 5.04 | 0.36 | 2.6 | - | dead-air | 1.7 | trim | - |
| s22 | 131.6-139.6 | 8 | 0.32-5.24 | 4.92 | 0.32 | 2.76 | - | dead-air | 2.31 | trim | - |
| s23 | 139.6-147.6 | 8 | 0.36-5.92 | 5.56 | 0.36 | 2.08 | footstep-wood@f180, footstep-wood@f204, footstep-wood@f228 | dead-air | 1.18 | trim | - |
| s24 | 147.2-152.2 | 5 | 0-0.07 | 0.07 | 0 | 4.93 | wooden-door@f8, cinematic-threshold-whoosh@f14, wooden-door@f81 | dead-air | 4.03 | trim | - |
| s25 | 152.2-159.2 | 7 | 0.3-4.86 | 4.56 | 0.3 | 2.14 | - | dead-air | 1.24 | trim | - |
| s26 | 158.8-163.8 | 5 | 0-0.07 | 0.07 | 0 | 4.93 | - | dead-air | 4.48 | trim | - |
| s27 | 163.8-168.3 | 4.5 | - | 0 | 0 | 0 | footstep-dirt@f14, thunder@f34, cloth@f73 | dead-air | 2.3 | trim | - |
| s28 | 168.3-176.3 | 8 | 0.34-4.98 | 4.64 | 0.34 | 3.02 | footstep-stone@f165, footstep-stone@f195, footstep-stone@f225 | dead-air | 2.12 | trim | - |
| s29 | 176.3-183.8 | 7.5 | 0.38-4.02 | 3.64 | 0.38 | 3.48 | - | dead-air | 3.03 | trim | - |
| s30 | 183.8-193.93 | 10.13 | 0.34-9.44 | 9.1 | 0.34 | 0.69 | - | spoken | 0 | keep | - |
| s31 | 193.93-201.93 | 8 | 0.28-4.38 | 4.1 | 0.28 | 3.62 | cloth@f131 | dead-air | 2.72 | trim | - |
| s32 | 201.93-209.93 | 8 | 0.36-2.98 | 2.62 | 0.36 | 5.02 | object-pick@f131 | dead-air | 4.12 | trim | - |
| s33 | 209.93-217.93 | 8 | 0.36-4.86 | 4.5 | 0.36 | 3.14 | object-place@f172 | dead-air | 2.24 | trim | - |
| s34 | 217.93-222.43 | 4.5 | - | 0 | 0 | 0 | cloth@f22 | dead-air | 2.3 | trim | - |
| s35 | 222.43-234.43 | 12 | 0.4-12 | 11.6 | 0.4 | 0 | - | spoken | 0 | keep | - |
| s36 | 233.93-244.43 | 10.5 | 0-8.22 | 8.22 | 0 | 2.28 | - | dead-air | 1.83 | trim | - |
| s37 | 244.43-254.43 | 10 | 0.4-8.8 | 8.4 | 0.4 | 1.2 | - | spoken | 0 | keep | - |
| s38 | 254.43-261.43 | 7 | 0.42-3.62 | 3.2 | 0.42 | 3.38 | object-place@f150 | dead-air | 2.48 | trim | - |
| s39 | 261.43-269.43 | 8 | 0.34-4.58 | 4.24 | 0.34 | 3.42 | - | dead-air | 2.97 | trim | - |
| s40 | 269.43-273.93 | 4.5 | 4.32-4.5 | 0.18 | 4.32 | 0 | - | spoken | 3.87 | trim | - |
| s41 | 273.43-281.43 | 8 | 0.32-4.34 | 4.02 | 0.32 | 3.66 | cloth@f131 | dead-air | 2.76 | trim | - |
| s42 | 281.43-288.93 | 7.5 | 0.28-4.44 | 4.16 | 0.28 | 3.06 | - | dead-air | 2.61 | trim | - |
| s43 | 288.93-294.93 | 6 | 0.44-2.38 | 1.94 | 0.44 | 3.62 | - | dead-air | 3.17 | trim | - |
| s44 | 294.93-300.43 | 5.5 | - | 0 | 0 | 0 | footstep-dirt@f15, footstep-dirt@f45, footstep-dirt@f75 | dead-air | 3.3 | trim | - |

## Editing Recommendations

- Trim 29 spoken shots with >1.5s unexplained post-speech holds using VO word alignment bounds instead of inflated minFrames.
- Break static shot clusters (1 warnings) with shot/reverse-shot, OTS, reaction shots, and J/L-cut overlaps.
