# Kiểm tra nguồn Lemo Native

Bản ghim là `439b98af08b04400f8fd8a8dd19cd773c0c96532`, package 2.0.0, Node tối thiểu 20. Benchmark gốc và được thử với Playwright Core 1.63.0, Chrome local và FFmpeg. Truy vấn Git từ repo gốc trong Phase 17A xác nhận HEAD upstream cùng SHA. Bản tích hợp kiểm SHA của renderer, helper, dependency lock và các hồ sơ giấy phép. [Commit Lemo](https://github.com/lemomo-ai/lemo-opuscar/commit/439b98af08b04400f8fd8a8dd19cd773c0c96532) · [LICENSE bản ghim](https://github.com/lemomo-ai/lemo-opuscar/blob/439b98af08b04400f8fd8a8dd19cd773c0c96532/LICENSE) · [REUSE bản ghim](https://github.com/lemomo-ai/lemo-opuscar/blob/439b98af08b04400f8fd8a8dd19cd773c0c96532/REUSE.toml)

| Hạng mục | Quyền và cách dùng trong Phase 17A |
|---|---|
| Runtime Native và helper | Phần mã upstream được cấp MIT theo LICENSE, ngoại trừ các phần được nêu riêng. Studio gọi trực tiếp từ checkout giữ nguyên bản quyền và giấy phép. Cầu nối, code SVG và bản port mascot là code gốc của Studio. |
| Tài liệu phong cách | CC BY-NC 4.0 với quyền bổ sung nêu trong LICENSE để đọc và dùng làm phim riêng hoặc phim khách hàng, kể cả thương mại trong phạm vi quyền bổ sung. Repo Studio dùng link tham chiếu, giữ tài liệu tại upstream. |
| Phim mới do Studio dựng | Điều khoản upstream cho phép sử dụng thương mại với phim tự làm, subject to quyền của tài nguyên bên thứ ba nếu có. Mẫu C và hai tập mới có SVG và đạo cụ gốc của Studio. |
| Demo/ảnh/sprite/footage | Phần đóng góp được chủ sở hữu cấp CC BY 4.0 trong các bản demo đã xuất. Bản demo và ảnh có thể chứa quyền bên thứ ba. Demo, hình ảnh, logo, nhân vật ngoại và media của demo nằm ngoài các phim mới. |
| Font và phụ thuộc | Browser dùng font hệ thống hoặc fallback. Cầu nối không đóng gói file font hoặc dependency. Thư viện bên thứ ba giữ giấy phép riêng theo lock nguồn. |
| Audio và quyền phát hành | Dùng voice, score, signature và SFX của TomHưng theo registry và gate hiện hành. Báo cáo Music License Gate bám SHA của từng MP4 có nhạc. Human review và phạm vi audit voice hiện hữu vẫn áp dụng. |

Tham chiếu phong cách [Scale Zoom Explainer của Lemo-Opuscar](https://lemomo-ai.github.io/lemo-opuscar/styles/flat-space-explainer/). Lemo-Opuscar by Lemomo (LemoLab), copyright của SecondFirst Pty Ltd theo LICENSE bản ghim. Phase 17A giữ upstream riêng, không phân phối lại runtime, tài liệu, bản demo hay media upstream từ nhánh Studio.
