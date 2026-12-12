# Authoring nhanh cho film.mjs

Đầu vào bắt buộc là script và các mã beat đã chọn, compact index và tài liệu này. Đọc module đúng nhu cầu của tập. Tìm module qua node experiments/phase17a/lookup.mjs backpack hoặc bằng tag như flight, drop, height, zoom. Các từ khóa hiện tại ở [compact index](asset-index.json).

Film xuất ba tên ES module.

- scenes ánh xạ mã beat trong editorial sang hàm (progress, seconds, duration) trả SVG fragment. progress đi từ 0 tới 1. Lemo gọi window.render(t) trong chính Native Renderer. Bridge cung cấp DUR, READY và timing theo frame; film có thể vẽ hình học, chữ, camera và vật thể riêng.
- assets liệt kê ID module dùng lại từ asset-index.json. Hình riêng một tập có thể viết trực tiếp trong film hoặc import file mjs từ film-modules của ticket qua ./lib/. Khi một module hữu ích cho nhiều tập, chuyển nó vào lib/, thêm ID, file, export, phân loại, tag và license vào index, rồi đưa vào gallery và kiểm tra ở kích thước preview.
- events liệt kê {shot, at, kind, reason}. shot là mã beat; at là tiến độ 0–1 trùng với thời điểm chuyển động thật; kind gồm jump, landing, impact, zoom, reveal, interaction, text, science. Studio ánh xạ mốc này thành frame để dùng SFX đã xác minh, thêm Signature Sound, chọn score và giữ lời đọc ưu tiên. Một cảnh có thể không cần cue.

Khung vẽ 540×960. Dùng label() cho chữ cần QA; tiêu đề mở màn dùng title(). Điều chỉnh captionAnchor trong editorial sang upper khi cần vùng dưới cho cơ chế, hoặc để bottom. Phụ đề được dựng tự động từ căn lời. Giữ nhãn khoa học giữa x=14–526, y=18–897, chữ đủ lớn và không khí sạch. SVG tự vẽ nên có bóng, đường nét, mốc và tỉ lệ phù hợp với lời đọc. Helper /core/lib.js đến trực tiếp từ bản Lemo đã ghim.

TomHưng dùng tomhung(x, y, {scale, action, p, seconds, lift, held}). Reel kiểm chứng 18 hành động, có thể ghép với vật đang cầm. Nhân vật minh họa hình người dùng human() khi giải thích động tác cơ thể; không có lý do thay mọi người trong video bằng mascot. Đặt mascot ở hook, một nhịp giải thích và payoff với ít nhất hai kiểu diễn.

Dùng ảnh giải mã kiểm tra chuyển tiếp, tỷ lệ và tương tác thật. Gallery gồm module đã xuất ảnh WebP; những phân loại chưa có module được bổ sung khi một tập có nhu cầu thực.
