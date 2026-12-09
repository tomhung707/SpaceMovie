# Phase 5 — HD-2D Artistic Quality Upgrade: A/B Comparison & Benchmark Report

> **Trạng thái nghiệm thu:** Automated Technical QA & Audio/Video Master QC **PASS**. **Human Artistic & Audio Approval (`humanApproval.status`) = `pending`** — bàn giao để người dùng duyệt trước khi bước vào Gate C (phim dài 5–8 phút).

---

## 1. Tóm tắt nâng cấp từ Gate B sang Phase 5

Phase 5 nâng cấp toàn diện chất lượng nghệ thuật cho family `cinematic-pixel-v1` và bộ phim pilot `Ngôi làng không được thắp đèn sau nửa đêm` (`projects/lantern-village-pilot/`) mà không phá vỡ contracts hay pipeline âm thanh/render cache đã khóa ở Phase 4.

### Các lỗi nghệ thuật ở Gate B đã khắc phục
1. **Pixel Sprites & Tương tác đạo cụ:** Chuyển từ nhân vật khối 48px/tay voxel đơn giản sang chuẩn **64x96 pixel sprites (`v2.0.0`)** có viền sắc nét (`THREE.NearestFilter`), đổ bóng hai lớp, tóc/mũ trùm/khăn choàng rõ khối và cánh tay pixel nối khớp vai vươn đúng điểm neo đạo cụ (`0` tay voxel tách rời).
2. **Logic ánh sáng giới nghiêm ngôi làng:** Ở Gate B, nhà trong `ancient-village` vẫn sáng đèn vàng dù lời thoại nói cả làng đã tắt đèn (`s03`, `s04`, `s06`, `s07`). Ở Phase 5:
   - `s03`: cảnh `insert` biển cảnh báo biểu tượng cấm thắp đèn.
   - `s04`: đèn cổng làng tắt (`state: 'dark'`) và toàn bộ cửa sổ làng tối đen dưới màn đêm giới nghiêm.
   - `s05`–`s07`, `s11`: giữ bối cảnh đêm (`lighting: 'night'`) để cửa sổ nhà đóng tối, nổi bật ánh sáng điểm ấm của đèn dầu cầm tay trên nền đá cuội.
   - `s12`–`s13`: trạng thái `village-reawakening` mở sáng đồng loạt cửa sổ ấm khi lời cấm được hóa giải; sửa khoảng cách nhân vật/giếng đá/biển báo ở `s12` để không chồng lấn sprite.
3. **Insert shots & Đạo cụ kể chuyện:** Bổ sung texture mặt biển cảnh báo (`warning`), cuốn sổ mở có ký tự rune + nến đồng (`s09`), rương mở kèm chìa khóa vàng (`s10`), mái ngói đá/đất nung, cây thông nhiều tầng, giếng đá cổ và nội thất quán trọ có thảm dệt, lò sưởi đá phát sáng, kệ đồ.
4. **Sương mù & Contact shadow:** Giảm dải sương ngang sáng gắt cắt ngang thân nhân vật ở Gate B thành lớp sương thấp bám mặt đất, tăng bóng tiếp xúc và phân tách 9 góc máy (`wide`, `tracking`, `insert`, `medium`, `close-up`, `push`, `ots`, `reveal`, `pull`).
5. **Âm thanh & Nhịp kể (`v2.0.0`):** Tinh chỉnh tốc độ từng nhân vật (`narrator-vi-cinematic` `0.90x`, `voice-traveler` `0.98x`, `voice-gatekeeper` `0.91x`, `voice-villager` `1.00x`), thêm khoảng lặng `speech-settings.json` (`pauseAfterMs` ở `s02`, `s04`, `s06`, `s10`, `s12`), tái sinh 3 stereo ambience beds (46–52s) và 3 bản nhạc 3 hồi (40–45s) đạt **0 LSB seam wrap jump** và ducking Foley êm hơn (`0.86 * sqrt(ducking)`).

---

## 2. Danh mục Artifacts bàn giao (Đã kiểm tra trực quan)

### Phim Pilot 16:9 (`out/lantern-village-pilot/`)
- Final 1080p MP4: `out/lantern-village-pilot/final-1920x1080.mp4` (**95,249,914 bytes**, 1920x1080, 30 fps, `bt709`, 1,997 frames / 66.57s, H.264 High + AAC 48kHz)
- Preview 540p MP4: `out/lantern-village-pilot/preview-960x540.mp4` (**17,882,522 bytes**, 960x540, 30 fps)
- Storyboard Contact Sheet: `out/lantern-village-pilot/storyboard-contact-sheet.png` (**2,365,188 bytes**)
- Phụ đề rời: `out/lantern-village-pilot/subtitles.srt` (**1,607 bytes**), `out/lantern-village-pilot/subtitles.vtt` (**1,570 bytes**)
- Báo cáo QA & Telemetry: `out/lantern-village-pilot/qa-report.json` (**6,863 bytes**), `out/lantern-village-pilot/telemetry.json` (**1,803 bytes**)

### Bảng so sánh A/B Before Gate B vs Phase 5 (`out/phase5-ab/`)
- Pilot 13-shot Before/After Contact Sheet: `out/phase5-ab/ab-pilot-contact-sheet.png` (**4,173,925 bytes**, so sánh `out/phase5-ab/before-gate-b/storyboard-contact-sheet.png` với contact sheet Phase 5)
- Hero Scenes Before/After: `out/phase5-ab/ab-hero-comparison.png` (**2,968,554 bytes**)
- Insert Shots (`s03` biển cấm & `s10` rương mở) Before/After: `out/phase5-ab/ab-inserts-comparison.png` (**2,018,088 bytes**)
- Khung hình kiểm tra từ Final 1080p: `out/phase5-ab/final-check-s06.png` (**1,836,471 bytes**), `out/phase5-ab/final-check-s12.png` (**1,898,845 bytes**)

### Hero Scenes & Motion Benchmark (`out/phase5-hero/`)
- Làng cổ về đêm: `out/phase5-hero/hero-night-village.png` (**1,954,201 bytes**)
- Rừng bí ẩn: `out/phase5-hero/hero-mystery-forest.png` (**1,813,636 bytes**)
- Nội thất quán trọ: `out/phase5-hero/hero-inn-interior.png` (**1,801,349 bytes**)
- Làng bừng sáng kết thúc: `out/phase5-hero/village-reawakening.png` (**2,176,449 bytes**)
- Insert hero renders: `insert-curfew.png` (**1,396,028 bytes**), `insert-open-book.png` (**1,573,821 bytes**), `insert-open-chest.png` (**1,436,064 bytes**)
- Clip chuyển động 18 giây (540 frames): `out/phase5-hero/hero-motion-18s.mp4` (**10,222,002 bytes**)

---

## 3. Số liệu Benchmark & Audio/Video QC thực đo

| Hạng mục | Kết quả đo thực tế |
| --- | --- |
| **Visual Worker Phase 5 (`138c5ad`)** | Wall time `1,901,904 ms`; chuẩn sprite `64x96` (`0.601s` vs `0.567s` bảng `48x64`); `hero-motion-18s.mp4` (540 frames) render trong `52.889s` (`10.21 fps`); độ trượt chân tối đa (planted-foot drift) `4.44e-16` trên 118 cặp bước; determinstic RGBA hash khớp 100% |
| **Audio Worker Phase 5 (`3af7fed`)** | Wall time `793,168 ms`; 6 bed/score `v2.0.0` đạt `0/0 LSB` jump ở điểm lặp; Foley onsets bám contact event `<= 6.25 ms` |
| **Pilot Build (`build-pilot.ts`)** | `13,116 ms` tổng (`404 ms` tổng hợp/cache hit 10/10 câu thoại VieNeu-TTS + alignment; `12,635 ms` mix 6 track); 30 SFX cues; 42 asset tái sử dụng (`0` asset tạo mới ở pha build pilot) |
| **Preview Incremental Render (`960x540`)** | Cache hit `5/6` segment (**83.3%**), chỉ render lại `ch3-seg-005` (`37,443 ms`) sau khi sửa vị trí `s12`; `0` lỗi WebGL |
| **Final Render (`1920x1080`)** | Render toàn bộ `6/6` segment dưới engine `hd2d-render-2.0` (`renderWallMs` cộng dồn `170,653 ms`, concurrency `2`); không có lỗi WebGL (`webglIssues: []`) |
| **Master Audio/Video QC (`verify-master-qc.ts --require-video`)** | **PASS**: PCM `-16.01 LUFS / -1.65 dBTP`; AAC `-16.01 LUFS / -1.61 dBTP`; lệch đồng bộ hình/tiếng `startDelta = 0 s`, `endDelta = 0 s`; cả 6 loop seam `PASS` (`0 LSB`) |

---

## 4. Telemetry Điều phối Multi-Agent (`Codex CLI`)

- **Codex Visual (`visual-1796795540963`, reasoning `high`):** `8,111,677` input tokens (`7,922,560` cached), `66,763` output tokens, wall time `1,901,904 ms`, trạng thái `completed` (`runner review` PASS).
- **Codex Audio (`audio-1796795542914`, reasoning `high`):** `3,222,538` input tokens (`3,121,152` cached), `25,867` output tokens, wall time `793,168 ms`, trạng thái `completed` (`runner review` PASS).
- **Tổng hợp 2 worker CLI:** `11,334,215` input tokens (`11,043,712` cached), `92,630` output tokens, `0` retries. Phần trăm quota 5 giờ không được suy diễn từ số token.

---

## 5. Giới hạn & Bước tiếp theo

- **Chưa tự công bố Artistic QA PASS hoàn toàn:** `humanApproval.status` trong `out/lantern-village-pilot/qa-report.json` được giữ ở `"pending"`. Cần bạn xem `final-1920x1080.mp4`, `hero-motion-18s.mp4` và các ảnh so sánh A/B để duyệt chất lượng nghệ thuật/nhịp đọc trước khi mở khóa Gate C (phim dài 5–8 phút).
- Sau khi bạn duyệt Phase 5, bước tiếp theo là Gate C theo lộ trình trong `docs/ROADMAP.md`.
