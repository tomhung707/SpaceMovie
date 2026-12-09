# Storytelling Bible — TomHưng Cinematic Series

Mục tiêu: Chuyển Animation Studio từ kiểu dựng cutscene rời rạc sang **kể chuyện điện ảnh có nhân quả, dễ hiểu ngay với khán giả mới và giữ nhịp hấp dẫn xuyên suốt tập phim**.

## 1. Chế độ Kể Chuyện Hybrid: Cinematic Narration + Dialogue
- **Narrator (`narrator-vi-cinematic`):** Dùng chủ động để:
  1. Giới thiệu rõ nhân vật chính (`TomHưng`, mục tiêu, hoàn cảnh) ngay đầu tập.
  2. Kết nối chuyển cảnh và dẫn dắt dòng thời gian giữa các địa điểm.
  3. Dẫn chuyện cho **Flashback ngắn** minh họa sự kiện quá khứ thay vì bắt nhân vật đứng yên kể một đoạn thoại dài 10 giây.
  4. Truyền tải suy nghĩ nội tâm hoặc câu hỏi dẫn dắt khán giả.
  - **Không giới hạn máy móc số câu narrator.** Dùng đúng lúc khán giả cần định hướng hoặc chuyển nhịp cảm xúc.
- **Dialogue (`voice-tomhung`, nhân vật phụ):** Tập trung vào **xung đột, nghi vấn, cảm xúc, quyết định hành động và khoảnh khắc tiết lộ**. Không biến thoại thành văn đọc Wikipedia.

## 2. Tám Nguyên Tắc Vàng Bắt Buộc
1. **Thiết lập rõ từ đầu:** Khán giả mới phải biết trong `15–25s` đầu: *TomHưng là ai, đang làm gì, tại sao cậu tới đây và vấn đề trước mắt là gì.*
2. **Một bí ẩn trung tâm mỗi tập:** Mọi cảnh quay phải xoay quanh việc trả lời câu hỏi chính của tập (không đẻ thêm 3–4 bí ẩn phụ chen ngang).
3. **Quan hệ Nhân Quả (Therefore / But):** Mỗi cảnh phải sinh ra do hệ quả của cảnh trước (`Vì A xảy ra -> TomHưng nghi B -> Dẫn tới hành động C`), tuyệt đối tránh liệt kê sự kiện kiểu *"sau đó thì..."*.
4. **Mỗi manh mối đúng một chức năng rõ ràng:** Nếu một đạo cụ (như bấc đèn hay tro bếp) chỉ để giải thích thêm cho rắc rối mà không đẩy mạnh cao trào chính, hãy gộp hoặc bỏ.
5. **Giới hạn tải nhận thức (Cognitive Load):** Không ném liên tiếp nhiều tên riêng, địa điểm hoặc vật chứng mới trước khi khán giả tiêu hóa xong thông tin trước đó.
6. **Cao trào giải quyết bí ẩn trung tâm:** Hành động và lựa chọn của TomHưng trực tiếp mở khóa sự thật chính của tập phim.
7. **Kết thúc thỏa mãn trước khi mở hướng mới:** Khép lại hoàn toàn bí ẩn của tập (hòa giải, trả lời thắc mắc mở đầu) rồi mới hé mở manh mối tập tiếp theo.
8. **Không ép thời lượng:** Tuyệt đối không kéo dài `minFrames` hay chèn cảnh thừa chỉ để chạm mốc 5 hay 8 phút. Một tập 3–4 phút sắc gọn luôn tốt hơn 6 phút lê thê.

## 3. Quy Trình Kiểm Chứng Cốt Truyện 4 Trục
Không dựa vào điểm số cấu trúc đơn lẻ:
1. **Technical QA:** Schema, timebase 30fps, license, asset, sync A/V, LUFS/dBTP.
2. **Narrative QA:** Động cơ, nhân quả, chức năng manh mối, cao trào, giải quyết bí ẩn.
3. **Editing QA (`pacing-audit.ts`):** Thời lượng speech vs gap, dead air, phản ứng có lý do, tránh lặp góc máy tĩnh.
4. **Blind Audience QA (8 câu hỏi bắt buộc):** Reviewer chỉ được đọc kịch bản mới / bản radio-play (không xem Story Bible) và phải trả lời chính xác 8 câu hỏi trọng tâm trước khi duyệt render.
