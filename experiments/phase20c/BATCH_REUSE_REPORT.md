# Tái sử dụng giữa các tập

| Dùng chung | Kiểm tra và phạm vi |
|---|---|
| Brand, hợp đồng Native, camera, motion | Stable core cố định. C dùng dữ kiện động ở cuối. Hai phiên Sao Hỏa dựng riêng từ cùng hợp đồng và sở hữu storyboard riêng. |
| Asset registry và typography | A có index rộng. B/C dùng lookup giới hạn. Film vẫn qua resolver và các font v3.1 cục bộ. |
| Nhạc, sound accents và QA | Cùng thư viện nhạc và bộ kiểm tra giấy phép. Cảnh có event riêng điều khiển SFX. QA vẫn xác nhận MP4 hiện hành. |
| Voice và thông số | Một audio donor Sao Hỏa được tổng hợp và căn theo câu. Hai arm giữ nguyên lời đọc và manifest. Final mix có thể khác theo event của mỗi arm. Bennu C khớp cả audio mix, timeline và phụ đề với B. |
| Topic isolation | Mỗi profile render giữ thư mục delivery và cache scene riêng. Chỉ nhập cache cảnh có kiểm SHA vào bản sửa Bennu. Chặn receipt trùng ở cấp episode và batch. |

Thử nghiệm TTS cục bộ dùng VieNeu ONNX và preset Xuân Vĩnh theo hồ sơ hiện hành. Cùng hai câu, cùng thông số. Ở lượt tải riêng, khởi tạo 6,164 s và 3,937 s. Synth 4,651 s và 1,499 s. Lượt dùng chung model khởi tạo 3,182 s một lần. Synth 1,534 s và 1,229 s. SHA-256 audio khớp cả hai câu. Đây là một mẫu có thứ tự tải riêng trước, nên cache đĩa và điều kiện CPU có thể giải thích một phần chênh lệch. Không ngoại suy thành tốc độ batch.

Runtime đã giữ ONNX worker giữa nhiều câu trong một manifest. Worker đóng khi manifest kết thúc. Với nhiều tập, chỉ cân nhắc chia sẻ worker theo một tiến trình sở hữu có cách ly câu và cache key giữ preset, revision, backend, text, pronunciation, tốc độ và pause. Giữ workflow hiện tại cho đến khi đo trên batch thực.
