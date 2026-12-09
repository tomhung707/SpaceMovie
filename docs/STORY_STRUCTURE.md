# Story Structure Guide — Cấu trúc Kể chuyện Phim Dài HD-2D (`5–15 phút`)

> **Original Synthesis:** Tài liệu tổng hợp các nguyên lý kể chuyện kinh điển (Three-Act Structure, Dan Harmon Story Circle, Hero's Journey, Save the Cat, Show Don't Tell, Setup & Payoff, Foreshadowing, Open Loops, Mystery & Reveal, Emotional Arc) theo cách diễn giải nguyên bản, tối ưu hóa cho dòng phim bí ẩn – dân gian HD-2D dài 5–15 phút.

---

## 1. Hợp nhất khung 3 Hồi + 8 Bước Vòng tròn Câu chuyện (3-Act × Story Circle × Save the Cat)

Một tập phim TomHưng dài 5–8 phút (khoảng 36–60 shots, 3–5 chương) bám chặt 8 nhịp vận hành qua 3 hồi:

| Hồi | Story Circle | Hero's Journey & Save the Cat | Nhịp kể & Tỷ lệ thời lượng |
| --- | --- | --- | --- |
| **Hồi 1: Thiết lập & Câu hỏi** (~20%) | `1-you` (Trạng thái quen thuộc)<br>`2-need` (Thiếu hụt / Câu hỏi thôi thúc) | **Opening Hook** (0–15s): Hình ảnh lạ đánh thức tò mò.<br>**Call to Adventure & Catalyst**: TomHưng nhận thấy điều bất thường (đèn tắt, la bàn lệch, lời đồn).<br>**Debate -> Break into 2**: Chọn bước vào hiểm nguy thay vì đi lướt qua. | 2–3 cảnh mở đầu tạo không khí và khóa lời hứa câu chuyện (**Episode Promise**). |
| **Hồi 2A: Thăm dò & Manh mối** (~30%) | `3-go` (Vượt ngưỡng sang thế giới lạ)<br>`4-search` (Tìm kiếm, gặp trở ngại) | **B Story & Fun and Games**: Tương tác nhân vật bản địa, kiểm tra hiện trường bằng đèn dầu, la bàn, sổ tay; rải 2–3 **Foreshadowing** cụ thể.<br>**Midpoint**: Phát hiện làm đảo chiều giả thuyết ban đầu (*false victory* hoặc *false defeat*). | Tăng dần mức độ căng thẳng (`conflictTension` đi lên qua từng beat). |
| **Hồi 2B: Khủng hoảng & Trả giá** (~30%) | `5-find` (Chạm tới manh mối cốt lõi)<br>`6-take` (Trả giá vì sự thật) | **Bad Guys Close In -> All Is Lost**: Bẫy tâm lý, hiểu lầm, mất manh mối tạm thời hoặc hiểm họa ập đến (**Dark Night of the Soul**). | Điểm rơi cảm xúc sâu nhất; cần khoảng lặng thị giác để người xem đồng cảm. |
| **Hồi 3: Giải mã & Biến đổi** (~20%) | `7-return` (Mang sự thật trở lại)<br>`8-change` (Thay đổi nội tâm / Hòa giải) | **Break into 3 -> Finale**: Kết nối các chi tiết **Setup -> Payoff** đã gieo; lật mở sự thật hợp lý.<br>**Final Image**: Hình ảnh đối xứng với Opening Image, giải quyết **Open Loops** cấp tập phim và ghi chú bí ẩn nối series (nếu có). | Trả lời trọn vẹn lời hứa mở đầu, không để khán giả hụt hẫng. |

---

## 2. Năm nguyên tắc vàng cho kịch bản HD-2D

1. **Hook thị giác trong 15 giây đầu (`Hook Within 15s`):**
   - Không mở bằng lời giới thiệu dài dòng "TomHưng là ai". Bắt đầu ngay bằng một hình ảnh hoặc âm thanh lệch chuẩn (ví dụ: một chiếc đèn tự tắt khi kim la bàn quay ngược, hay biển báo kỳ lạ trước quán trọ đóng cửa).
2. **Show, Don't Tell (Hình ảnh kể chuyện thay lời giảng):**
   - Trong HD-2D, khán giả nhìn sprite ở cự ly xa/trung: mọi cảm xúc và thông tin cốt lõi phải đọc được qua **hành động tay với đạo cụ**, **insert shot** (trang sổ, kim la bàn chữ `T`, ổ khóa rương) và **thay đổi ánh sáng/khói/mưa**.
   - Tránh viết quá 2–3 lời thoại dài giải thích nguyên lý khi không có hành động hình ảnh đi kèm.
3. **Setup & Payoff + Foreshadowing trung thực:**
   - Mọi bước ngoặt (*plot twist*) ở Hồi 3 bắt buộc phải có ít nhất **1 Setup / Foreshadowing hữu hình** gieo ở Hồi 1 hoặc Hồi 2A (ví dụ: vết sáp nến trên tay nắm cửa, trang sổ rách góc) để khi lật mở khán giả reo lên *"à, thì ra chi tiết lúc đầu là vì thế!"*.
4. **Open Loops kỷ luật:**
   - Mọi câu hỏi phụ được mở ra trong tập phải thuộc một trong hai loại:
     - **Đóng trong tập** trước cảnh Final Image (`resolvedInEpisode: true`), hoặc
     - **Chuyển có chủ đích vào `unresolvedMysteries` của Series Memory** (`carriedToSeriesMysteryId`) nếu là bí ẩn xuyên suốt nhiều tập. Không bỏ quên chi tiết thừa.
5. **Emotional Arc rõ nét:**
   - Cảm xúc cuối tập của TomHưng và/hoặc nhân vật khách mời phải khác điểm xuất phát (ví dụ: *Tò mò cảnh giác -> Nghi hoặc -> Hoang mang/Thắt nút -> Thấu cảm & Nhẹ nhõm*).

---

## 3. Ánh xạ sang Brief & Storyboard Engine
Mỗi tập được thiết kế qua chuỗi schema chuẩn:
1. `EpisodeOutlineSchema` (`contracts/story-engine.schema.ts`): cấu trúc Hồi/Story Circle, Hook, Motivation, Beats, Setup/Payoff, Open Loops, Emotional Arc -> kiểm tra bằng **Story Critic (`scripts/qa/story-critic.ts`)**.
2. `LongformFilmSchema` + `StoryBibleSchema` -> hạ tầng deterministic qua `lowerLongformToBrief` thành `brief.json` + `storyboard.json` + `timeline.json`.
