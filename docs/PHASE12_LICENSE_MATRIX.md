# Phase 12A — Lemo-Opuscar License & Commercial Safety Matrix

- **Upstream Audited Repo:** `D:\studio-references\lemo-opuscar` (`https://github.com/lemomo-ai/lemo-opuscar`, commit `439b98af08b04400f8fd8a8dd19cd773c0c96532`)
- **Authoritative Upstream Files Verified:** `LICENSE`, `REUSE.toml` (REUSE Spec v1, precedence override), `styles/flat-space-explainer/demo/CREDITS`, `core/fonts/OFL.md`, `core/tts/LICENSE-Apache-2.0.txt`, `core/assets/polyhaven/SOURCES.md`, `core/audio/INSTRUMENTS.md`.
- **Rights Holder (per `LICENSE`):** SecondFirst Pty Ltd (ACN 701 727 237), trading as LemoLab.

---

## 1. Per-Component License Matrix

| Component / Path in Lemo-Opuscar | License (`LICENSE` / `REUSE.toml`) | Commercial YouTube Monetization Allowed? | Key Conditions & Restrictions | Studio Action |
|---|---|---|---|---|
| **Core & Demo Software Code** (`core/*.js`, `core/**/*.mjs`, `core/**/*.py`, `core/**/*.sh`, `tools/*`, `styles/*/demo/*.js`, `styles/*/demo/*.html` excluding restricted marks) | **MIT License** | **YES** | Preserve copyright & MIT notice if reusing or adapting literal code modules. *(Exceptions listed below via `REUSE.toml` precedence.)* | Safe to learn algorithms and/or port MIT helpers with provenance notices. |
| **Markdown Docs & Prompts** (`**.md`, `DIRECTOR.md`, `TECHNIQUE.md`, `styles/*/STYLE.md`, `DEMO.md`, `styles/*/demo/prompts/**`) | **CC-BY-NC-4.0** + **Additional Permission (`LICENSE` L42–53)** | **Conditional YES for making films**; **NO for redistributing/selling docs** | Additional Permission lets a studio/contractor team read, follow, and adapt the docs to **produce commercial films**, including keeping adapted guides inside film project deliverables — **but forbids publishing/sharing/selling Lemo `.md` files broadly outside the team or inside a public SaaS/repo.** | Keep Lemo `.md` files strictly inside `D:\studio-references\lemo-opuscar`; **never** copy `.md` text or prompts into our repo docs, skills, or Review ZIPs. Write 100% original documentation here. |
| **Demo Films, Stills, Posters & Subtitles** (`styles/*/poster.jpg`, `styles/*/demo/stills/**`, `docs/**.png/jpg`) | **CC-BY-4.0** (plus third-party credits per `CREDITS`) | **YES (with attribution)** | Must attribute `"Lemo-Opuscar by Lemomo (LemoLab)"` + URL + license if redistributing stills/frames; third-party footage keeps original terms. | Use reference frames strictly for offline engineering study (`flat-space-sheet.webp` kept local); do **not** embed Lemo frames into TomHưng production videos. |
| **Contributed Styles (`memphis-diorama`, `crayon-world`)** | Code **MIT**; Docs **CC-BY-NC-4.0** (+ Additional Permission); Media **CC-BY-4.0** | **Same as above** | Must also credit `"Memphis Diorama by EianLu"` / `"Crayon World 3D by 2nd1st"` if referencing those works. | Not needed for Phase 12 benchmark (`flat-space-explainer` only). |
| **Mascot `Orbi` (`styles/flat-space-explainer/demo/orbi.js`)** | Code MIT, character design specific to Lemo demo | **DO NOT REUSE CHARACTER** | `AGENTS.md` / `DIRECTOR.md` §12 prohibit copying demo characters/designs; brand dilution risk for TomHưng. | **REJECT character.** Always use original candidate `tomhung-cosmic-v1`. |
| **Anthropic `Clawd` & Third-Party Trademarks** (`styles/living-screencast/demo/{clawd.js,ui.js,index.html}`, OPUSCAR 98, Claude/Google/Meta marks) | **EXCLUDED** (`LicenseRef-Clawd`, `LicenseRef-ThirdPartyMarks`) | **NO** | Zero license granted; requires explicit Anthropic / trademark owner permission. | **STRICTLY EXCLUDED.** Never copy or import. |
| **Six Specific Narration Tracks** (`chalkboard`, `circuit-board`, `desktop-flythrough`, `isometric-picture-book`, `scratch-film`, `news-package`) | **EXCLUDED** (Edge-TTS / Volcengine Doubao terms) | **NO** | Not licensed under CC-BY-4.0 or MIT. | **STRICTLY EXCLUDED.** We use 100% local `VieNeu-TTS V3 Turbo`. |
| **Bundled Open Fonts** (`core/fonts/*.woff2`, Jost, Inter, JetBrains Mono, Noto Sans SC, Caveat) | **SIL OFL 1.1** | **YES** | Cannot sell fonts standalone; embedded glyphs inside video/renders require no on-screen credit. | Safe; our Remotion pipeline primarily uses local system `Segoe UI` / OFL fonts. |
| **Bundled Libraries in `vendor/`** (`opentype.min.js`, `topojson-client`, `world-atlas`) | **MIT / ISC** | **YES** | Keep bundled license notices if used. | Not needed in Phase 12. |
| **Poly Haven 3D Assets (`core/assets/polyhaven/*`) & Sample Audio Libs (`VCSL`, `VSCO2 CE`, `FreePats`)** | **CC0-1.0** (`SOURCES.md`, `CREDITS`) | **YES** | Public domain dedication (`CC0`). | Safe; Studio audio relies on our own verified `ORIGINAL-INTERNAL` `assets/audio.registry.json`. |
| **Scientific Datasets in Demos** (NASA Blue Marble/GISTEMP, USGS, Natural Earth, IBTrACS, OSM Shipping Lanes) | Mixed: `LicenseRef-PublicDomain` / `ODbL-1.0` / `LicenseRef-IBTrACS` | Mixed (`IBTrACS` non-commercial restrictions possible; `ODbL` share-alike) | `ODbL` / `IBTrACS` carry conditions if redistributed. | **DO NOT copy.** Our space explainer draws 100% original procedural SVG geometry backed by factual NASA/ESA sources in `source-ledger.json`. |

---

## 2. Phase 12 Compliance Checklist (Enforced Across Versions A, B, C & Review Lite ZIP)

1. **Zero `CC-BY-NC-4.0` leakage:** `phase12-rnd-benchmark-review-lite.zip` contains zero Lemo `.md` files, zero image prompts, and zero copied documentation text.
2. **Zero `Clawd` / `ThirdPartyMarks` / `Orbi` copying:** Version B (`Lemo Native Workflow`) and Version C (`Hybrid`) build 100% original cosmic graphics; Version B is strictly forbidden from importing `orbi.js` or reusing Lemo's 52s story/timeline.
3. **Voice & Audio Sovereignty:** All 3 benchmark versions share TomHưng's local `VieNeu-TTS V3 Turbo` Vietnamese voice (`public/audio/vo/`) and `ORIGINAL-INTERNAL` registered SFX/beds (`assets/audio.registry.json`), avoiding any external Edge-TTS/Doubao/non-verified audio tracks.
4. **Commercial Attribution Readiness:** Published outputs made with original MIT-inspired TypeScript math in `D:\animation-studio` and Version C's Remotion pipeline incur **zero** third-party royalties or share-alike triggers.
