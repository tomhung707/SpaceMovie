# Phase 7 — Before/After A/B Comparison Report (`ep01-last-guest`)

So sánh định lượng và định tính giữa **Episode 01 V1** (`3d3866a`) và **Episode 01 V2** (Smart Editing + Storytelling Director + Radio Play + `36.53s` Opening Canary) — thực hiện trước khi mở render toàn tập V2 hoặc 1080p Master.

---

## 1. Bảng So Sánh Nhịp Dựng & Thời Lượng (Đo Từ VO Word-Level Alignment)

*Nguồn đo: `scripts/qa/pacing-audit.ts` sử dụng timestamp word-level trong `vo.manifest.json` và `VoSpan` (`vo-stem-word-alignment-only`), KHÔNG dùng RMS của audio master.*

| Chỉ số | V1 (`3d3866a`) | V2 (`Smart Edited`) | Thay đổi |
|---|---:|---:|---|
| Tổng số shots | `44` | `29` | `-34.1%` (loại bỏ cảnh thừa/lặp) |
| Tổng thời lượng | `300.43s` (`9,013f`) | `168.93s` (`5,068f`) | `-131.50s` (`-43.8%`, không ép phút) |
| Thời lượng trung bình / shot | `6.83s` | `5.83s` | Nhịp cắt gọn & linh hoạt hơn |
| Thời lượng thoại thực tế (`Active Speech`) | `146.22s` (`48.67%`) | `155.14s` (`91.84%`) | Kể chuyện cô đọng, giàu thông tin |
| Thời lượng khoảng trống/chủ đích | `57.98s` (`19.30%`) | `10.45s` (`6.19%`) | Giữ đúng khoảng lặng `s03` & `s20` |
| **Tổng thời lượng Dead Air** | **`96.23s` (`32.03%`)** | **`3.34s` (`1.98%`)** | **Giảm `-92.89s` (`-96.5%` lượng dead air)** |
| Số shots có thoại chờ quá `1.5s` vô cớ | `29` | **`0`** | **Xóa sạch cảnh đứng đợi sau thoại** |
| Thời gian chờ tối đa sau thoại (`Max Wait`) | `5.02s` | **`0.63s`** | Nhịp cắt tự nhiên `0.2–0.6s` |
| Thời gian chờ trung bình sau thoại (`Mean`) | `2.79s` | **`0.21s`** | Không còn ngắt nhịp đột ngột |
| Cảnh báo continuity / lặp góc | `1` | **`0`** | Không có chuỗi góc máy lặp vô nghĩa |
| J-cut / L-cut / Flashback | `0` J-cut, `0` L-cut, `0` Flashback | `4` J-cut, `3` L-cut, `2` Flashback (`sepia`/`cool`) | Chuyển cảnh điện ảnh mượt mà |
| Phụ đề treo khi dứt lời (`CaptionLayer`) | Treo chữ cuối suốt `2–5s` | Tự ẩn sau `180ms` dứt chữ | Kiểm chứng tại frame `15.0s` (`s03`) |

---

## 2. Kết Quả Kiểm Định 4 Trục & Blind Audience QA

- **4-Axis QA (`scripts/qa/run-phase7-qa.ts`):**
  - `technicalQa`: **PASS** (`5,068` frames = `168,933 ms`, `0` lỗi schema, `0` asset thiếu / bản quyền).
  - `narrativeQa`: **PASS** (`9.11 / 10`, `9/9` tiêu chí cấu trúc & nhân quả).
  - `editingQa`: **PASS** (`1.98%` dead air, `0` cảnh giữ `> 1.5s` vô cớ, `0` lặp góc tĩnh `>= 3` shot).
  - `audienceQa`: **PASS** (`8/8` câu hỏi đạt chính xác ở cả **Blind Script QA R2** và **Blind Radio-Play Audio-Only QA R2**, `0` lỗ hổng logic).
- **Những lỗi cốt truyện của V1/V2 nháp đã được sửa triệt để qua Blind QA:**
  - *V1:* Thiếu giới thiệu TomHưng từ đầu; nhồi nhiều chi tiết phụ (`Lê Khắc Tín`, `bấc đèn khô`, `tro bếp`, `lò rèn`, `khóa từ lực`); phô diễn 3 cảnh đứng kể dài liên tiếp (`s35`–`s37`).
  - *V2 sau 2 vòng Blind QA:* Giữ một bí ẩn trung tâm duy nhất (*vị khách biến mất 12 năm trước và bóng người viết sổ đêm nay*); chuyển ký ức 12 năm thành **2 Flashback trực quan (`flashback-sepia` & `flashback-cool`)**; sửa logic `s03`–`s13`–`s14`–`s23` (Anh Thư lén qua cửa sổ sau đúng ngày kỷ niệm chứ không phải mỗi đêm trong 12 năm, và khép sập chốt cửa sổ tạo tiếng động trước khi nép ngoài mái hiên); loại bỏ "chiếc chìa đồng" và "người thợ rèn" rơi từ trên trời xuống; bổ sung câu dẫn âm thanh `s13`–`s21` để bản **Radio Play** tự hiểu trọn vẹn không cần hình.

---

## 3. Kiểm Chứng Radio Play V2 & Preview A/B `36.53s`

- **Radio Play V2 (`out/tomhung-ep01-last-guest/radio-play-v2.m4a` & `radio-play-transcript.md`):**
  - `22` câu thoại thật **VieNeu-TTS V3 Turbo local** + `106` SFX cues (`58` takes Phase 6B) + `3` BGM crossfades + khoảng lặng `s03`/`s20`.
  - **Audio Master QC:** PCM `-16.01 LUFS / -1.65 dBTP`, AAC `-16.01 LUFS / -1.64 dBTP`, `0` mẫu bị clip, **`0 / 0 ms`** sai lệch PCM/AAC, `7/7` loop seam `pass: true`.
- **Opening Preview Canary `960x540` (`v2-opening-preview.mp4` vs `v1-opening-40s.mp4`):**
  - `v2-opening-preview.mp4` (`s01`–`s07`): `1,096` frames (`36.533333s`, `960x540`, `30 fps`, `bt709`, `6,475,881 bytes`, **`webglIssues: []`**).
  - **A/V QC trên clip preview:** PCM `-16.17 LUFS / -1.65 dBTP`, AAC `-16.18 LUFS / -1.64 dBTP`, **`startDeltaSeconds: 0`**, **`endDeltaSeconds: 0`**, **`syncPass: true`**.
  - **Kiểm tra bảng ảnh [v1-vs-v2-opening-sheet.png](file:///d:/animation-studio/out/tomhung-ep01-last-guest/ab-phase7/v1-vs-v2-opening-sheet.png):**
    - Hàng V1 (`35s`): Chữ `"không?"` bị treo mồ côi trên màn hình sau khi dứt thoại.
    - Hàng V2 (`4s`, `15s`, `21s`, `35s`): `4s` mở hình giới thiệu TomHưng; `15s` (giữa cảnh lặng gõ cửa `s03`) sạch bóng phụ đề treo; `21s` cắt OTS cửa ra vào đúng J-cut Ông Tám; `35s` L-cut chuyển mượt sang bàn góc có sổ trọ + đèn dầu khi Ông Tám nói nốt câu.
  - **Kiểm tra bảng ảnh Visual V2 ([visual-v2-opening-sheet.png](file:///d:/animation-studio/out/tomhung-ep01-last-guest/ab-phase7/visual-v2-opening-sheet.png)):** Xác nhận rõ gam màu **Flashback 1 (`flashback-sepia`, `s10`)**, **Flashback 2 (`flashback-cool`, `s22`)**, `s19` mở rương bằng la bàn, `s21` cận Anh Thư lộ diện, và `s28` bản đồ hướng Bắc.

---

## 4. Telemetry Cache & Worker Tokens

- **TTS & Alignment Cache trên `main`:** Lần build cuối sau khi chỉnh 3 câu dẫn `s13`/`s14`/`s21` đạt `19/22` `hit/hit` cache; riêng trên worker Audio đạt `22/22` (`100%` cache hit trong `1.249s`).
- **Codex Workers (`task-1722` chạy song song):**
  - **Codex Visual (`worker/visual`, commit `6292281`, `16m 41s`):** `7,117,019` input (`6,971,776` cached) / `31,961` output (`10,503` reasoning tokens), `0` file trái ownership.
  - **Codex Audio (`worker/audio`, commit `b5e82e3`, `21m 23s`):** `6,825,144` input (`6,691,200` cached) / `39,081` output (`12,431` reasoning tokens), `0` file trái ownership.
  - *(Không suy diễn phần trăm quota 5 giờ từ số token).*

---

## 5. Hướng Dẫn Áp Dụng Cho Các Tập Tiếp Theo (Episode 02+)

1. Viết kịch bản theo [STORYTELLING_BIBLE.md](file:///d:/animation-studio/docs/STORYTELLING_BIBLE.md) và `skills/storytelling-director` (1 bí ẩn trung tâm, narrator dẫn + flashback + dialogue, không ép thời lượng).
2. Cấu hình `shot.editing` theo [CINEMATIC_EDITING_BIBLE.md](file:///d:/animation-studio/docs/CINEMATIC_EDITING_BIBLE.md) (`trimVoSilence: true`, `leadInMs`, `tailOutMs`, J/L-cut, `visualGrade`, `cameraMotif`).
3. Chạy **Blind Audience QA** (`skills/audience-comprehension`) trên `screenplay.md` trước khi render.
4. Xuất & kiểm tra **Radio Play** (`scripts/audio/radio-play.ts`) + **Audio-only Blind QA** trên `radio-play-transcript.md` + `scripts/qa/pacing-audit.ts` + `scripts/qa/run-phase7-qa.ts`.
5. Render canary mở đầu `30–45s` bằng `--end-shot=<shotId>` rồi mới render toàn tập và cuối cùng mới render Master `1920x1080`.
