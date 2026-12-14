# CLI Production v3.0 dành cho agent

Dùng `main` trong workspace đã provision Lemo Native và giọng local. [Hướng dẫn người dùng](../../docs/TOMHUNG_QUICK_START.md) và [cài đặt Native](../phase17a/README.md).

```powershell
npm.cmd run tomhung -- init "Chủ đề A?" "Chủ đề B?"
npm.cmd run tomhung -- voice "Chủ đề A?"
npm.cmd run tomhung -- plan "Chủ đề A?"
npm.cmd run tomhung -- preview "Chủ đề A?" "Chủ đề B?"
npm.cmd run tomhung -- status "Chủ đề A?"
npm.cmd run tomhung -- resume "Chủ đề A?" "Chủ đề B?"
```

Sau `init`, agent tự xác minh nguồn, chọn câu hỏi mở đầu và chuẩn bị `editorial.json` cùng `film.mjs`. Chạy `voice` để có mốc lời nếu cần trước khi viết chuyển động và `displayPhrases`. Cụm `spoken` dùng nguyên ranh giới alignment đã quan sát và `text` là lời hiển thị dễ đọc. Tối ưu 14–19 CPS, rà cảnh báo trên 23 CPS và giữ bản SRT đầy đủ. [Film API](../phase17a/authoring.md) · [Skill Production](../../.agents/skills/tomhung-production/SKILL.md)

Bản bàn giao mặc định nằm ở `out/deliveries/cosmic-tomhung-topic-<id>-lemo/`. Review ZIP Lite batch ở `out/deliveries/batches/`. Khi resume, giữ nguyên title, backend và đường dẫn ticket/cache đã sử dụng. Chỉ ghi semantic review sau khi đối chiếu MP4 giải mã với lời đọc và claim.

```powershell
npm.cmd run tomhung -- semantic-review "Chủ đề A?" --evidence "semantic-review.json"
npm.cmd run tomhung -- approve "Chủ đề A?" --sha256 "SHA-256-cua-preview-da-duyet" --thumbnail-sha256 "SHA-256-cua-thumbnail-da-duyet" --by "Nguoi-duyet"
npm.cmd run tomhung -- master-preflight "Chủ đề A?"
npm.cmd run tomhung -- master "Chủ đề A?"
```

Chạy `approve` khi người dùng đã duyệt đúng preview đó. Một SHA mới cần phê duyệt lại. Native dựng master ở viewport 1080×1920 và kiểm Music License Gate trên kết quả. `autoPublishAllowed: false`.

Trên v3.0 dùng `--visual-backend tomhung-v2` trong mỗi lệnh đối với ticket v2. [Tuyến v2](../../docs/TOMHUNG_V2_QUICK_START.md) · [Tuyến Classic](../../docs/TOMHUNG_CLASSIC_QUICK_START.md)
