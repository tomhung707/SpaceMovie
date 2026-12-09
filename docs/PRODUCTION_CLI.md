# Production CLI & Offline Workflow Guide (`studio-cli`)

`npm.cmd run produce -- <command> [args] [flags]` orchestrates local, zero-paid-API YouTube Shorts production using Remotion, offline VieNeu-TTS V3 Turbo ONNX, faster-base Vietnamese forced alignment, FFmpeg audio mastering (`-16 LUFS` / `<= -1 dBTP`), Space Explainer QA v3, and SHA-256 Review Bundle packaging.

---

## 1. Tạo video từ một chủ đề mới (`init`)

```powershell
npm.cmd run produce -- init projects/cosmic-ep05-topic --topic="Câu hỏi khoa học trung tâm" --title="Tiêu đề ngắn tiếng Việt"
```

Lệnh này tạo bộ khung offline gồm `script.md`, `source-ledger.json`, `claim-ledger.json`, `brief.json`, và `production-state.json` (không cần LLM API key). Điền nguồn NASA/ESA/NOAA/NSIDC (HTTP 200), claim ledger, và `brief.json` trước khi chạy `run`.

---

## 2. Chạy pipeline offline từ `brief.json` (`run`)

```powershell
npm.cmd run produce -- run projects/cosmic-ep05-topic
```

Pipeline tuần tự thực hiện và lưu checkpoint sau từng bước:
1. `validate`: kiểm tra `brief.json`, `source-ledger.json`, `claim-ledger.json`, asset licenses.
2. `asset-plan`: lập `asset-plan.json` và `asset-resolution.json`.
3. `speech`: tổng hợp giọng đọc local `VieNeu-TTS V3 Turbo` (`HF_HUB_OFFLINE=1`) + forced alignment -> `vo.manifest.json`.
4. `compile` + `mix`: dựng `storyboard.json`, `timeline.json`, trộn master WAV/M4A và xuất `subtitles.srt` / `subtitles.vtt`.
5. `qa`: chạy `runSpaceExplainerQa` (`space-explainer-v3`), ghi `qa-report.json` & `pacing-report.json` (`humanApproval.status = "pending"`).
6. `preview` + `contact-sheet`: render `540×960` (`--scale=0.5`, 30 FPS) MP4 và xuất ảnh WebP contact sheet.
7. `publish-package`: tạo `projects/<id>/publish-package/` (`metadata.json`, `description.txt`, `credits-and-licenses.md`, `subtitles.srt`, `autoUpload: false`).

Có thể chạy riêng từng bước nếu cần: `validate`, `asset-plan`, `speech`, `compile`, `qa`, `preview`, `publish-package`.

---

## 3. Duyệt preview và render master 1080×1920 (`approve` & `master`)

Bản Full HD `1080×1920` (H.264 + AAC, 30 FPS) bị khóa cứng cho tới khi preview được người dùng duyệt:

```powershell
# 1. Sau khi xem preview MP4 và contact sheet:
npm.cmd run produce -- approve projects/cosmic-ep05-topic --by="ten-nguoi-duyet" --notes="Preview dat yeu cau"

# 2. Chỉ sau khi approve khớp SHA-256 của preview hiện tại mới render được master:
npm.cmd run produce -- master projects/cosmic-ep05-topic
```

Nếu `brief.json` hoặc preview bị chỉnh sửa sau khi duyệt, `previewHash` sẽ thay đổi và lệnh `master` tự động từ chối cho tới khi preview mới được `approve` lại.

---

## 4. Sửa riêng một cảnh và chạy lại (`resume`)

Khi chỉnh sửa lời dẫn hoặc `cosmicScene` của một shot trong `projects/<id>/brief.json`:

```powershell
npm.cmd run produce -- resume projects/cosmic-ep05-topic
```

- Các bước không đổi (`inputHash` khớp và file output tồn tại) được skip qua checkpoint (`cacheStatus: "hit"`).
- VieNeu-TTS và forced alignment chỉ tổng hợp/align lại những câu thoại có content hash thay đổi; các câu giữ nguyên đạt cache hit.
- Segment render cache (`src/render/segment-renderer.ts`) tính hash gồm cả `cosmicScene`, nên thay đổi nội dung một shot sẽ tự động làm mới đúng segment chứa shot đó.

---

## 5. Hàng đợi batch nhiều video (`queue`)

```powershell
# Thêm nhiều project vào hàng đợi (mặc định projects/batch-queue.json hoặc chỉ định --queue=...)
npm.cmd run produce -- queue add projects/cosmic-ep02-black-hole --queue=out/my-queue.json
npm.cmd run produce -- queue add projects/cosmic-ep03-saturn-rings --queue=out/my-queue.json

# Kiểm tra trạng thái (draft, researched, script-ready, rendering, qa-failed, awaiting-approval, approved, master-rendered, failed)
npm.cmd run produce -- queue status --queue=out/my-queue.json

# Chạy tuần tự an toàn GPU (maxGpuConcurrency = 1, không auto-upload YouTube)
npm.cmd run produce -- queue run --queue=out/my-queue.json
```

Nếu một video bị lỗi (`failed` hoặc `qa-failed`), lỗi được ghi lại vào item đó và các video độc lập phía sau vẫn tiếp tục chạy.

---

## 6. Resume tác vụ bị gián đoạn

- Với một project đơn lẻ: `npm.cmd run produce -- resume projects/<id>`.
- Với batch queue bị ngắt hoặc có item `failed` / `qa-failed` sau khi bạn đã sửa lỗi:

```powershell
npm.cmd run produce -- queue resume --queue=out/my-queue.json
```

---

## 7. Kiểm tra token telemetry của Codex Workers

Runner lưu JSONL từ `codex exec` tại `.cache/runner/logs/*.jsonl`. Dùng helper `buildTokenUsageReport` (`src/telemetry/token-report.ts`) để đọc:

- `inputTokens`, `cachedInputTokens`, `uncachedInputTokens = inputTokens - cachedInputTokens`
- `outputTokens` và `reasoningOutputTokens` (`reasoningIncludedInOutputTokens: true`, **không** cộng trùng vào `outputTokens`)
- `wallClockMs` và danh sách run sản xuất không gọi Codex (`zeroCodexProductionRuns`).
- Hệ thống không tự quy đổi token ra tiền hoặc hạn mức tài khoản.

---

## 8. Đăng ký template visual mới

1. Thêm tên template và `visualParams` tái sử dụng vào `CosmicSceneSpecSchema` trong `contracts/brief.schema.ts`.
2. Cài đặt component SVG (cả landscape và `NativePortrait` `800×800`, thuần hàm theo `frame` và `seed`) trong `src/visual/cosmic/` rồi đăng ký vào `CosmicExplainerStage.tsx` và `scene.ts` (`portraitDefaults`).
3. Thêm nhãn tiếng Việt và mẫu preview vào `src/explorer/cosmicSamples.ts`.
4. Bổ sung rule semantic (nếu có) vào `src/qa/space-explainer-qa.ts` và unit test trong `tests/visual/`.
5. Chạy `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run explorer:build` trước khi khóa runtime.

---

## 9. Đóng gói Review Bundle ZIP

- Cho 1 project:

```powershell
npm.cmd run produce -- bundle projects/cosmic-ep02-black-hole --out=out/review-bundles/ep02-review.zip --phase=ep02-review
```

- Cho milestone review nhiều tập: chạy script đóng gói phase (ví dụ `node scripts/qa/build-phase10-bundle.ts`), tự động tạo `README.md` + SHA-256 `manifest.json`, chạy `zipfile.testzip()` và chặn `node_modules`, `.git`, `.venv*`, `.cache`, secret.
