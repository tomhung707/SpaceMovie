# Phase 12A — Reference Video Shot-by-Shot Analysis (`flat-space-explainer.mp4`)

- **Analyzed Media:** `D:\animation-studio\.cache\reference\downloads\flat-space-explainer.mp4` (`1280×720`, `24 FPS`, `52.00s`, `4,595,835` bytes, `H.264 + AAC`).
- **Verification Tools:** `ffprobe`, FFmpeg 30-frame contact strip (`out/phase12/reference-analysis/flat-space-sheet.webp`), NumPy Lucas-Kanade optical flow at `6 FPS` (`out/phase12/reference-analysis/flat-space-motion.json`, `311` frame pairs), cross-referenced against source code in `styles/flat-space-explainer/demo/{film.js,scenes.js}`.
- **Method Note:** Camera movement vs object movement separation was verified directly from source functions (`camAt`, `solarCam`, `earthCam`, `orbiPose`, `ribbon`) and optical flow measurements — never inferred from static screenshots alone.

---

## 1. Macro Optical-Flow Pacing Profile (Measured at 6 FPS)

| Segment | Time (s) | Mean Flow | Max P95 Flow | Active Pixels | Interpretation |
|---|---:|---:|---:|---:|---|
| 01. Cold Open Lens | `0.00–2.90` | `1.514 px` | `22.52 px` | `25.6%` | Dramatic log-space pullback (`z: 7.42 -> 1.0`) with subtle overshoot reveals world context fast. |
| 02. Galaxy & Title | `2.90–10.00` | `0.139 px` | `1.53 px` | `2.6%` | Calm `2.5%` camera creep while title words snap, guide mascot acts, and target ring locks. |
| 03. Dive Through Ring | `10.00–12.00` | `1.255 px` | `18.76 px` | `41.3%` | Accelerating exponential portal dive (`K = 50x`) blowing galaxy past frame edges. |
| 04. Solar Light Walk | `12.00–17.00` | `0.314 px` | `3.28 px` | `7.5%` | Smooth multi-key camera pullback tracking photon dots & `0:00 -> 8:20` counter. |
| 05. Earth & ISS Magnifier | `17.00–25.90` | `0.177 px` | `9.21 px` | `3.5%` | Calm locked/settle reading hold (`meanFlow = 0.177 px`), local animation inside tape & magnifier inset. |
| 06. Clouds -> Hand -> Grape | `25.90–33.60` | `0.531 px` | `24.00 px` | `14.3%` | Cloud fly-through transition hides cut cleanly, settling onto fingertip scale reveal. |
| 07. Bloodstream Chase | `33.60–40.90` | `0.344 px` | `19.87 px` | `13.1%` | Iris skin transition into organic ambient drift + WBC action gag + jump reaction. |
| 08. Lens Dive & Virus/Hair | `40.90–45.80` | `0.547 px` | `24.00 px` | `11.1%` | Second portal dive through mascot eye lens onto hair-width vs virus scale contrast. |
| 09. Scale Ribbon Finale | `45.80–52.00` | `0.093 px` | `4.24 px` | `2.3%` | Quiet composed finale where the corner HUD expands to center stage (`28 powers of ten`). |

---

## 2. Shot-by-Shot Technical Breakdown (`0.00s – 52.00s`)

| # | Window | Subject | Camera Motion (from source) | Object Motion (from source) | Text & HUD Animation | Transition & Continuity | Audio Cue | Narrative Purpose & Why It Works |
|---|---|---|---|---|---|---|---|---|
| 1 | `0.00–1.25` | Guide lens macro | Push `Z0=7.0 -> 7.42` locked on lens center `L0` | Eyes dart left/right, blink (`lid`), barrel steps out (`spr(0.85)`) | None | Full-frame hook | Lens servo + shutter click | Immediate visual curiosity in `< 1.3s` with zero text clutter. |
| 2 | `1.25–2.90` | Guide + Milky Way | Log pullback `7.42 -> 1.0` + 2% sine overshoot | Galaxy glow, guide thruster wake, antenna follow-through | Subtitles slide up (`0.16s` @ `2.4s`) | Smooth 4-layer parallax (`0.18..1.0`) | Harp sweep up + bowed pad | Establishes cosmic world & guide scale hierarchy effortlessly. |
| 3 | `2.90–7.50` | Title & Sight Line | Minimal drift `z: 1 -> 1.025` toward galaxy | Title word-nods on beats; guide squashes (`5.0–5.5s`), fires dotted line (`6.25s`) | `headline` clip-rise words + corner `FIELD OF VIEW` counter rolls to `185,000 ly` | Sight line leads eye straight to solar arm dot | Pizzicato notes on title beats, wind-up half-beat silence, dot blips | Anticipation + recoil makes pointer laser feel physical; sight line tells eye where to look next. |
| 4 | `7.50–10.00` | Sun Ring Target | Slow accelerating push locked onto projected `SUN` coord | Guide smiles, hops (`8.12–8.62s`), dashed yellow target ring rotates | `"NEXT STOP / Our Sun"` wipes in | Camera anchor shifts from galaxy center onto `SUN` dot | Timpani + glockenspiel + triangle on ring lock | Emotional excitement peaks just before camera plunges into ring. |
| 5 | `10.00–12.00` | Portal Ring Dive | Accelerating exponential push `K=50x` around `SUN` screen point | Outgoing galaxy freezes & blows outward; Solar System scales up inside `circleClip` | Outgoing title drops down cleanly | **Through the ring** (diegetic scale dive) | Falling harp + cymbal crescendo | Seamless visual bridge from `10^20 m` galaxy to `10^11 m` Solar System. |
| 6 | `12.00–16.20` | Sun -> Earth Photon | Multi-key pullback (`z: 2.2 -> 1.0`) tracking sunlight walk | Sun & planets at true orbital radii; yellow photon dots advance linearly `12.6–15.6s` | `0:00 -> 8:20 min:s` giant clock springs in, bottom bar wipes full on impact | Continuity preserved from dive center | Rising glockenspiel steps + chimes on arrival | Synchronizes light travel speed visually to real time counter without crowding screen. |
| 7 | `16.20–17.00` | Earth Blue Dot | Fast `30x` exponential push anchored on `EARTH_W` | Earth dot pulses on photon hit (`ebump`), radius grows exponentially `7px -> 210px` | Ring lock fades cleanly before cut | **Shape Match:** dot radius at `17.0s` equals `Earth` disc radius in next scene | Whoosh into beat | Zero discontinuity cut between orbital view and planetary close-up. |
| 8 | `17.00–25.90` | Earth & ISS Orbits | Settle push (`z0 -> 1.0` over `1.3s`), then locked hold | Three true-scale orbit rings draw on; measuring tape extends GEO->Earth; basketball seams draw in; circular magnifier inset zooms on ISS | `"< 1 cm"` & `"400 km"` micro labels inside inset | **Frame-within-frame** inset reveals `< 1cm` ISS orbit without breaking Earth's 1:1 orbital scale | Marimba 8ths + pizzicato bass + glockenspiel seam ticks | Solves impossible scale ratio cleanly: shows orbital context + magnified surface ratio simultaneously. |
| 9 | `25.90–33.60` | Cloud Dive -> Hand & Grape | Exponential zoom `90x` into land ring -> pullback on hand (`z -> 1.0`) | Flat cloud bands rush symmetrically across frame (`26.4–27.1s`); guide lands on fingertip beside a `2 cm` grape | `"2 cm"` bracket wipe-on; night-plate backing slides behind subtitles/HUD | **Cloud-bank fly-through** masks world switch to daylight sky seamlessly | Cymbal swell -> nylon guitar arpeggios in G + vibraphone on `"true size"` | Gives abstract metrics a concrete human body benchmark (`2 cm` fingertip/grape). |
| 10 | `33.60–40.90` | Skin -> Bloodstream | Fast dive into fingertip -> gentle push inside bloodstream | Concentric skin circles peel open; RBCs drift; white blood cell chases bacterium, spots guide (guide jumps in terror), eats bacterium | Night plate clears on red ground; short labels only | **Concentric iris wipe** + micro-story gag | Heartbeat + D-minor pizzicato + xylophone jump flourish | Visual storytelling humor sustains retention at the `35–40s` midpoint. |
| 11 | `40.90–45.80` | Inside Lens -> Virus & Hair | Dive into guide lens -> slow push alongside hair edge | Virus floats left (`0.1 µm`), 80 µm thick human hair wall anchors right edge (`1000x` ratio) | Single clean label per stop | **Inside the lens** + near-silence drop | Rising glass harp -> near-silence | Contrast of `0.1 µm` dot vs massive right-hand hair edge communicates 1000× ratio instantly. |
| 12 | `45.80–52.00` | Scale Ribbon Summary | Locked centered stage | Virus morphs into final stop dot; corner scale ribbon expands smoothly to center width (`x: 1220->200`); dots fill `10^25 -> 10^-10` | `"28 powers of ten"` headline; all 6 stop names & scales wipe below bar | **HUD becomes center stage** | Glockenspiel rising 6-stop run + harp + D major finale | Payoff uses the film's persistent UI instrument to summarize the entire 28-order journey. |
