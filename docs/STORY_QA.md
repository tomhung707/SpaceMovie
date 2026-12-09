# Story QA & Story Critic Spec

Tài liệu quy định tiêu chuẩn kiểm duyệt kịch bản cho series `TomHưng` trước khi đưa vào tạo giọng nói (`VieNeu-TTS`) và render HD-2D.

> **Nguyên tắc tiết kiệm quota:** Các kiểm tra cấu trúc, logic liên kết beat, tỷ lệ show/tell, character lock và canon compliance được thực hiện **100% deterministic bằng code** (`src/story/story-critic.ts`, `scripts/qa/story-critic.ts`), không gọi LLM lặp lại. Quyết định thẩm mỹ cuối cùng giữ ở `humanApproval.status = 'pending'`.

---

## 1. 9 Tiêu chí kiểm tra của Story Critic

| ID | Câu hỏi kiểm tra | Điều kiện PASS deterministic |
| --- | --- | --- |
| `hook-strength` | Hook có hấp dẫn không? | Có `openingQuestion`, `firstVisualMystery`, `episodePromise` rõ và `hookWithinSeconds <= 15`. |
| `character-motivation` | Nhân vật có động cơ rõ ràng không? | Có đủ `externalGoal`, `internalNeed`, `stakesIfFailed` cụ thể; không rỗng hoặc chung chung. |
| `escalating-conflict` | Mâu thuẫn có tăng dần không? | `conflictTension` tăng ở nửa sau so với Hồi 1, có đỉnh cao trào ở Hồi 2B/3 (`>= 7`) trước khi hạ ở beat kết. |
| `clue-logic` | Manh mối có hợp lý không? | Mỗi beat có `revealsClue` phải gắn liền hành động kiểm tra trực quan hoặc đạo cụ (`propsUsed`) và xuất hiện trước cao trào kết. |
| `twist-foreshadowing` | Plot twist có được chuẩn bị trước không? | Mọi beat đánh dấu `isTwist: true` phải có ít nhất 1 `SetupPayoffItem` mà `setupBeatId` đứng trước và `payoffBeatId` khớp hoặc sau twist (`foreshadowed: true`). |
| `no-redundancy` | Có tình tiết thừa hoặc lặp lại không? | Không có beat đánh dấu `isRedundantWithBeatId`, không trùng lặp tóm tắt/bối cảnh+hành động liên tiếp gây loãng nhịp. |
| `promise-payoff` | Kết thúc có giải quyết lời hứa ban đầu không? | `resolution.answersInitialPromise === true`, mọi `SetupPayoffItem` kết hợp lệ (`setup` đứng trước `payoff`), và 100% `openLoops` hoặc được đóng trong tập hoặc trỏ đúng ID bí ẩn ở Series Memory. |
| `show-dont-tell` | Hình ảnh có thực sự kể chuyện không? | Đầy đủ `visualAction` cụ thể cho từng beat, tỷ lệ beat hành động/tương tác cao, không dồn beat toàn thoại mà thiếu hành động thị giác (`spokenOrVoiceCount` hợp lý kèm `propsUsed`). |
| `character-lock-canon` | Khóa TomHưng & Series Canon có được tuân thủ? | `protagonistId === 'tomhung-v1'`, `protagonistVoiceId === 'voice-tomhung'`, khác biệt với `narratorVoiceId`, mọi `locationId` đều tồn tại trong `approved-canon` của `SeriesMemory` (không dùng dữ kiện `draft-idea` chưa duyệt). |

---

## 2. Quy trình chạy kiểm tra

```powershell
npx.cmd tsx scripts/qa/story-critic.ts projects/tomhung-series/sample-outline-ep01.json projects/tomhung-series/series-memory.json
```

- Thoát với `exit code 0` khi `deterministicStatus === 'PASS'`.
- Thoát với `exit code 1` nếu bất kỳ tiêu chí bắt buộc nào `FAIL`.
- Trạng thái `humanApproval.status` luôn mặc định là `'pending'` để con người duyệt nội dung cảm xúc và tính mới mẻ trước khi sản xuất.
