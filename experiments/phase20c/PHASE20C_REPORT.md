# Phase 20C · Cache-aware production optimization

Prototype C dùng stable core, task context và dữ liệu tập đặt cuối. Đã đo usage thực tế qua Codex CLI với đăng nhập ChatGPT. A/B/C cân bằng vị trí trong 18 lượt nhỏ. Một cặp A/C mới cùng nghiên cứu, kịch bản, Xuân Vĩnh, thời lượng và phụ đề về cân trên Sao Hỏa. Tất cả preview là Lemo Native 540×960, 30 fps và chờ duyệt.

| Công đoạn | A uncached | B uncached | C uncached |
|---|---:|---:|---:|
| Authoring nhỏ, median | 16.999 | 13.548 | 13.636 |
| Review nhỏ, median | 19.836 | 4.660 | 1.042 |
| Authoring cặp video Sao Hỏa | 6.203 | — | 14.940 |

Cơ chế review C cho tín hiệu tốt trên cùng ảnh mục tiêu. Cặp video cho thấy thứ tự và cache provider có thể đảo kết quả uncached. Tổng input của A/C ở cặp mới là 30.651/28.892, output 4.582/3.753. Không có đo quota riêng theo tập. Reasoning chỉ tính một lần trong output.

Bennu C sửa một cảnh và tái sử dụng năm cảnh có SHA tương ứng, voice, SFX và nhạc giống B. Đã kiểm tra bằng frame giải mã và tọa độ đường nối. Mỗi nhánh Sao Hỏa có storyboard độc lập. Cả hai cần chỉnh layout nhãn sau Native inspection. Các lượt dựng lại cục bộ không gọi model. Cảnh báo audio hiện hữu giữ nguyên.

Có thể áp dụng cách review có máy kiểm số liệu rồi xem cảnh mục tiêu ngay với pipeline hiện tại. Giữ lựa chọn context theo công đoạn và đo thêm trong công việc sản xuất thật trước khi thay mặc định. Production main, tag v3.1 và 15 preview/master/thumbnail/approval được kiểm bằng SHA, cùng 45 tệp thư viện. Benchmark và báo cáo nằm ở nhánh thử nghiệm riêng.
