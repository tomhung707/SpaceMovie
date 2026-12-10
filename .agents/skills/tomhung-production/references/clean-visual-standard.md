# Clean Visual Standard & 3-Level Typography Hierarchy

> "Video TomHưng phải có hình ảnh sạch, chuyên nghiệp. Không hiển thị nguồn tham khảo, chú thích kỹ thuật hoặc debug text trực tiếp trên video theo mặc định. Nguồn khoa học được lưu trong metadata và publishing package."

## 1. Default Visibility Policy (`contracts/visibility.ts`)
All `brief.json` files must keep or omit (defaulting to):
- `showSourceAttribution: false`
- `showTechnicalAnnotations: false`
- `showDebugOverlay: false`
- `showSubtitles: true`
- `showScientificLabels: true`
- `showEducationalCallouts: true`
- `showScaleDisclaimerWhenRequired: false`

Do **not** display `"Nguồn NASA"`, `"NOAA"`, `"ESA"`, `"NSIDC"`, `"LIGO"`, `"Claim CL-..."`, `"Technical evidence"`, `"DEBUG"`, `"Sơ đồ không theo tỉ lệ"`, `"Không theo tỉ lệ thật"`, or `"Minh họa không theo tỉ lệ"` on production video frames! Source citations and scale caveats belong in:
- `source-ledger.json`
- `claim-ledger.json`
- Spoken `script.md` narration & clear visual illustration
- `publish-package/description.txt`
- `publish-package/source-credits.md`

Only set `licenseAttributionRequired: true` on a `KineticTextCue` if an external creative asset's license explicitly mandates on-screen credit (prefer `ORIGINAL-INTERNAL` assets so frames stay clean).

## 2. Three-Level Typography Hierarchy
1. **Level 1 — Primary (`role: 'title' | 'data-value' | 'metric' | 'educational-callout'`):** Curiosity hook question, single crucial number/metric, or visual discovery headline (`fontSize >= 44`).
2. **Level 2 — Supporting (`role: 'scientific-label'`):** Essential planet/feature names and measurement units. (Do **not** put `role: 'scale-disclaimer'` / `'scale-note'` / `notToScaleLabel` onto rendered frames.)
3. **Level 3 — Subtitle:** Forced-aligned Vietnamese karaoke captions rendered cleanly in the safe bottom band via `@remotion/captions`.

Do not repeat the exact narration word-for-word inside large screen titles, and keep safe distance between Level 1/2/3 text and TomHưng (`y` within `160..1365` for overlays, captions below `y = 1420`, right rail `x < 920` clear).
