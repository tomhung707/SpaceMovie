# Voice Performance · Phase 20D

**VOICE_AND_STORYTELLING_READY_FOR_AUDITION**

Chọn C cho một pilot riêng theo tiêu chí tốc độ trung bình, biến thiên theo vai trò và biên độ âm thanh. Mặc định v3.1 vẫn phục vụ các tập hiện có. Một số lựa chọn về nhịp diễn cần người nghe tiếng Việt quyết định.

| Bản | Thời lượng tổng | Âm tiết ước tính/giây | Thay đổi tốc độ | Thời lượng giảm | Tỷ lệ lặng | Median / P95 lặng | LUFS / dBTP |
|---|---:|---:|---:|---:|---:|---:|---:|
| A · Original | 44,55 s | 4,15 | — | — | 27,16% | 490 / 613 ms | −18,61 / −1,50 |
| B · Fast Natural | 40,46 s | 4,57 | +10,09% | 9,18% | 26,79% | 445 / 553 ms | −18,63 / −1,50 |
| C · Dynamic Storyteller | 39,29 s | 4,71 | +13,39% | 11,81% | 26,50% | 430 / 538 ms | −18,66 / −1,50 |
| D · High Energy | 37,44 s | 4,94 | +18,97% | 15,96% | 26,71% | 410 / 532 ms | −18,72 / −1,50 |

A dùng PCM lời đọc hiện có, ghép clip và cân âm. B ưu tiên tốc độ đều. C và D thay đổi tốc độ từng câu theo vai trò và giữ thêm chỗ trống ở câu hồi hộp. Không hạ pitch hoặc tăng gain vào các từ khóa. F0 median xấp xỉ 109–111 Hz trên phần hữu thanh đo được. Tất cả WAV audition có 0 mẫu clipping. Số liệu này chưa xác nhận thanh điệu hoặc phụ âm cuối bằng tai.

Khoảng nghỉ chỉ được cắt trong vùng RMS thấp, gần ranh giới câu đã căn và giữ mép bảo vệ. Pilot synth lại sáu câu mới bằng SDK hiện hành, dùng nhịp theo từng cảnh và punctuation pause ngắn. Điều chỉnh rate chạy bằng time-stretch giữ cao độ đã có trong sản xuất. `emotionIntent` và `emphasisWords` là chỉ dẫn biên tập. Điểm nhấn dựa trên câu chữ, tốc độ, phản ứng và hình ảnh, chưa có điều khiển prosody hoặc gain theo từng từ. Khoảng nghỉ trước câu và trong câu không được coi là phần trăm retention.

Các đoạn audition được forced-align lại. Một mẫu B giải thích số liệu chưa có alignment đầy đủ. Confidence thấp ở các mẫu còn lại, nhất là số và câu ngắn. Máy báo CPS trên câu verbatim để phát hiện rủi ro, giá trị cao có thể phản ánh span confidence thấp. Reel dùng nhãn tĩnh và mốc nghe, còn pilot dùng phụ đề cụm và giữ bản SRT đầy đủ. Thời lượng pilot đi theo lời đọc và kết ở phản ứng, nên ngắn hơn vùng mục tiêu 35–45 giây. Không kéo dài cảnh bằng lời thừa.

Nghe `voice-abcd-comparison.mp4` để so nhịp trên cùng lời. `rewritten-storytelling-comparison.m4a` gồm hai cảnh đầu bản gốc, một giây nghỉ, rồi hai cảnh đầu bản mới. `full-mix-comparison.m4a` gồm 12 giây đầu mỗi bản, giữ bản phối từ preview. Reel Bennu A/B chơi hai bản tuần tự. Trong reel Bennu, **B là video mới dùng giọng C** của audition.

Nên nghe lại câu chứa số trong mẫu Sao Kim, cú “Ủa?” ở pilot, khoảng nghỉ trước phần hé lộ và chữ cuối câu kết. Báo cáo máy tách khỏi đánh giá tự nhiên, độ rõ, hào hứng và comedy timing. Usage token không có dữ liệu quy thuộc Phase 20D.

Pilot Native dài 32,433 giây, 540×960 ở 30 fps. Bản mới đạt −13,97 LUFS và −1,96 dBTP, phụ đề hiển thị cao nhất 22,17 CPS, Music License Gate đạt. Semantic giữ cảnh báo nhẹ vì hai cú bật trong cảnh so sánh diễn ra lần lượt. Căn ngữ âm có 69 mục dưới 0,55, nên báo cáo giữ `AUDIO_QA_INCOMPLETE`. Chặn master ở `HUMAN_REVIEW_PENDING`.

Voice mới mất 74,528 giây cho bước synth và alignment chung, 21,362 giây cho donor mix. Synthesis và alignment lần đầu không trúng cache do đổi thoại và nhịp. Mỗi lần chỉnh chữ giữ lại toàn bộ donor voice. Lần sửa tương phản cuối dùng lại 5/6 cảnh và mất 9,013 giây render Native. Chạy lại audition dùng 24/24 đoạn PCM đã xử lý trong cache. Có một lần preflight phải phục hồi từ tiêu đề thử thiếu từ khóa chủ đề, trước khi tổng hợp lời đọc.
