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
- `showScaleDisclaimerWhenRequired: true`

Do **not** write `"Nguồn NASA"`, `"NOAA"`, `"ESA"`, `"NSIDC"`, `"LIGO"`, `"Claim CL-..."`, `"Technical evidence"`, or `"DEBUG"` inside on-screen `textCues` or `notToScaleLabel`! Those belong strictly in:
- `source-ledger.json`
- `claim-ledger.json`
- `publish-package/description.txt`
- `publish-package/source-credits.md`

Only set `licenseAttributionRequired: true` on a `KineticTextCue` if an external creative asset's license explicitly mandates on-screen credit (prefer `ORIGINAL-INTERNAL` assets so frames stay clean).

## 2. Three-Level Typography Hierarchy
1. **Level 1 — Primary (`role: 'title' | 'data-value' | 'metric' | 'educational-callout'`):** Curiosity hook question, single crucial number/metric, or visual discovery headline (`fontSize >= 44`).
2. **Level 2 — Supporting (`role: 'scientific-label' | 'scale-disclaimer' | 'scale-note'`):** Essential planet/feature names, measurement units, and concise viewer-needed scale disclaimers (`"Không theo tỉ lệ thật"`).
3. **Level 3 — Subtitle:** Forced-aligned Vietnamese karaoke captions rendered cleanly in the safe bottom band via `@remotion/captions`.

Do not repeat the exact narration word-for-word inside large screen titles, and keep safe distance between Level 1/2/3 text and TomHưng (`y` within `160..1365` for overlays, captions below `y = 1420`, right rail `x < 920` clear).
