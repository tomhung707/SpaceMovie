# Cinematic Editing Bible — Audio-Driven Smart Editing (Phase 7)

Tài liệu quy chuẩn nhịp dựng, Smart Editing dựa trên VO word-alignment thật và quy trình tái sử dụng cho Tập 02 trở đi.

## 1. Nguyên Tắc Cốt Lõi
- **Audio thật là nguồn thời lượng chính:** Thời lượng shot có thoại đi theo thời gian nói thực tế (đã loại khoảng lặng dư đầu/cuối WAV) + khoảng thở biên tập chủ đích. Không bao giờ đặt `minFrames` lớn hơn câu thoại gây "cảnh chờ chết" (`dead air`).
- **Phân biệt Khoảng Lặng Điện Ảnh vs. Dead Air:**
  - *Khoảng lặng có chủ đích (`intentionalHoldReason`)*: Chờ 3 tiếng gõ đáp lại, khoảng lặng trước khi hạ mũ trùm lộ mặt, khoảnh khắc đồng cảm/quyết tâm. Luôn phải khai báo lý do trong `editing.intentionalHoldReason`.
  - *Dead air*: Nhân vật đứng im hoặc lặp idle > `1.5s` sau khi nói xong mà không có hành động mới hay lý do cảm xúc.
- **Một timebase nguyên nhất quán (`30 fps`):** Mọi cut, prelap, overlap transition đều quy về số khung nguyên (`integer frames`), tổng thời lượng `totalFrames` khớp tuyệt đối `0 ms` drift.

## 2. Mặc Định Biên Tập (Có Thể Cấu Hình Theo Shot)
| Tham số (`shot.editing`) | Mặc định khuyến nghị | Mục đích |
|---|---|---|
| `trimVoSilence` | `true` | Cắt khoảng lặng chết đầu/cuối file WAV dựa trên word-level `captions` mà vẫn giữ TTS cache nguyên vẹn |
| `leadInMs` | `100–400 ms` (`~3–12f`, mặc định `~167ms`) | Nhịp mở hình trước khi nhân vật bắt đầu nói |
| `tailOutMs` | `200–600 ms` (`~6–18f`, mặc định `~333ms`) | Nhịp thở trước khi cắt cảnh (tối đa `400–1200 ms` cho reaction cảm xúc) |
| `audioPrelapFrames` (J-cut) | `6–18f` (`0.2–0.6s`) | Tiếng thoại / SFX cảnh sau vang lên trước ở cuối cảnh trước để nối mượt |
| `voiceCarryToShotIds` (L-cut) | Mảng ID cảnh kế | Nhân vật vẫn đang nói nhưng hình cắt sang **reaction shot**, **insert vật chứng** hoặc **OTS** |
| Cảnh không thoại (`silent: true`) | `<= 3.5s` trừ khi có `intentionalHoldReason` | Bắt buộc có hành động nhìn thấy được, tiết lộ hình ảnh hoặc chuyển cảnh rõ ràng |

## 3. Ngôn Ngữ Máy Quay & Thị Giác
- **Shot / Reverse-Shot (`reverse-shot` + `ots`):** Đối thoại căng thẳng luôn đảo góc trái/phải qua vai hoặc cận phản ứng, tránh hai nhân vật đứng yên quay 1 góc suốt 30 giây.
- **Reaction Shot (`reaction`):** Cắt sang biểu cảm người nghe trong lúc câu nói quan trọng tiếp diễn (`voiceCarryToShotIds`).
- **Insert Shot (`clue-insert`):** Chỉ cắt cận vật chứng (`compass`, `book`, `chest`) đúng giây câu thoại nhắc tới nó.
- **Flashback (`visualGrade: 'flashback-sepia' | 'flashback-cool'`):** Dùng lại asset hiện có kết hợp xử lý màu + narrator dẫn truyện để minh họa sự kiện quá khứ trong `8–18s`.
- **Match Cut (`match-cut`):** Nối hành động mở cửa / giơ đèn từ không gian này sang không gian kế tiếp.
- **Chống lặp góc máy:** Không bao giờ để `>= 3` shot liên tiếp dùng cùng `camera` + `background` + `motion`.

## 4. Hướng Dẫn Dùng Cho Tập 02 Trở Đi (Episode 02+ Workflow)
1. **Soạn Story & Film JSON theo `STORYTELLING_BIBLE.md`:** Gắn `editing.trimVoSilence: true`, khai báo `leadInMs`, `tailOutMs`, `audioPrelapFrames`, `voiceCarryToShotIds`, `visualGrade`, `cameraMotif` và `intentionalHoldReason` cho các khoảng lặng.
2. **Pre-prod & Blind Audience QA:**
   - Chạy `scripts/qa/compile-preprod.ts` rồi `scripts/qa/story-critic.ts`.
   - Chạy review mù với `skills/audience-comprehension/SKILL.md` (chỉ đưa kịch bản/radio-play, bắt buộc trả lời 8 câu hỏi).
3. **Audio & Smart Editing:**
   - Chạy `scripts/audio/ep01.ts` (hoặc script tập tương ứng) + `scripts/audio/radio-play.ts` để nghe thử **Radio Play** (`m4a`) kiểm tra mạch truyện khi không cần hình.
   - Compile timeline thật và chạy `node scripts/qa/pacing-audit.ts <film.json> <timeline.json> <vo.manifest.json> --out-json=... --out-md=...`. Mục tiêu: `unexplainedPostSpeechHoldsOver1_5s === 0` và tỷ lệ `deadAirRatioPct < 5%`.
4. **Canary 30–45s trước khi render full:** Render lát mở đầu `--max-seconds=40`, kiểm tra subtitle không treo chữ (`CaptionLayer`), nhịp cắt, contact events rồi mới render toàn bộ animatic từng chapter -> cuối cùng mới duyệt render Master 1080p.
