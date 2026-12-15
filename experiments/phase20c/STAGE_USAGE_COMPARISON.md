# Usage theo công đoạn

18 lượt nhỏ đã hoàn thành, đều cùng model yêu cầu `gpt-6.2-sol`, effort `medium`. Sáu block theo thứ tự ABC, BCA, CAB cho từng công đoạn. Cùng nhiệm vụ trong mỗi block, ba biến thể focus giữa các block. Review nhận cùng một ảnh từ MP4 B, và ô `evidence` nêu rõ vị trí vấn đề. Tất cả lượt nhỏ trả đúng cấu trúc, không gọi tool và không retry. Nội dung dùng ba trường quan sát xấp xỉ nhau, không có bằng chứng để quy riêng usage cho ảnh.

| Công đoạn | Điều kiện | Tổng input | Cached input | Uncached median | Uncached range | Output | Cache hit median |
|---|---|---:|---:|---:|---:|---:|---:|
| Authoring nhỏ | A | 30.951 | 13.952 | 16.999 | 14.301–17.001 | 395 | 45,08% |
| Authoring nhỏ | B | 27.500 | 13.952 | 13.548 | 13.546–13.548 | 405 | 50,73% |
| Authoring nhỏ | C | 27.588 | 13.952 | 13.636 | 13.634–13.636 | 433 | 50,57% |
| Visual review nhỏ | A | 33.788 | 13.952 | 19.836 | 19.835–19.839 | 217 | 41,29% |
| Visual review nhỏ | B | 29.108 | 24.448 | 4.660 | 1.847–15.155 | 205 | 83,99% |
| Visual review nhỏ | C | 28.303 | 27.264 | 1.042 | 1.038–14.351 | 223 | 96,32% |

Mỗi giá trị trong bảng là median theo trường, ngoại trừ range. Median thời gian authoring A/B/C lần lượt 14,993 / 14,485 / 16,164 giây. Median review 11,259 / 10,565 / 10,786 giây. Toàn bộ reasoning token là 0 trong các lượt nhỏ.

Cặp Sao Hỏa A/C là một phép đo bổ sung trên quy trình thật. Sáng tạo độc lập theo brief và VO chung. Lượt C trước A, A có 24.448 cached và C có 13.952 cached. A dùng 30.651 input, 6.203 uncached và 4.582 output gồm 1.411 reasoning. C dùng 28.892 input, 14.940 uncached và 3.753 output gồm 720 reasoning. C giảm 5,7% tổng input và 18,1% output. A có uncached input thấp hơn ở cặp này. Các lượt dựng lại nhãn và review đầu ra do coordinator thực hiện, usage coordinator chưa quan sát được.

Tổng có 20 lượt CLI đo được, số call nội bộ của provider và model hiệu lực không được CLI xác nhận riêng. Giá trị reasoning nằm trong output. Tỷ lệ cache hit là cached chia input, không dùng để suy ra giá tiền hoặc quota subscription.

Lượt authoring Sao Hỏa A mất 97,216 s và C mất 80,919 s. Voice chung mất 126,616 s, dùng một lần cho cả hai. Lượt preview cuối A mất 86,983 s trong đó Native render 58,909 s. C mất 127,846 s trong đó Native render 73,285 s. Hai lượt render có thời gian chồng nhau trên cùng máy, số đo này là thời gian quan sát của từng lượt, không dùng để xếp hạng hiệu năng ổn định. Hai bản có cùng phụ đề đọc tối đa 17,31 CPS và semantic đạt. Bản A và C giữ `AUDIO_QA_INCOMPLETE`.
