# Bảo trì Animation Studio

[Quick Start](TOMHUNG_QUICK_START.md) mô tả quy trình hiện hành trên `main`. Phiên bản và tag nằm trong [productionRelease](../memory/production-defaults.json). [Inventory gốc](../PROJECT_INVENTORY.md) chụp lại workspace thời Phase 17C. Xem [đường gọi runtime](RUNTIME_DEPENDENCY_MAP.md) trước khi đánh giá consumer và kế hoạch bảo trì.

## Trước khi dọn máy

1. Kiểm tra `git status --short` và `git worktree list --porcelain`. Giữ nguyên thay đổi chưa commit, worktree đang dùng và các checkout phục vụ rollback.
2. Giữ các ticket, checkpoint, hồ sơ duyệt, cache phục vụ resume, thư viện asset và hai thư mục bàn giao trên ổ D. CLI hiện chạy từ `experiments/phase16/topic.py`. Kiểm tra các import động trước khi di chuyển bất kỳ thư mục phase nào.
3. Để rà nhanh, chạy `cleanup --dry-run`. Chỉ chạy `audit` khi cần tìm tệp trùng theo nội dung. Dùng thư mục báo cáo mới cho mỗi lần rà và truyền đúng đường dẫn kế hoạch vừa tạo khi kiểm lại.

## Lệnh kiểm kê trên Windows

Chạy từ checkout có script maintenance. Khi đang ở worktree bảo trì, chỉ định root đã kiểm kê qua `--workspace`.

```powershell
npm.cmd run maintenance -- audit --workspace D:/animation-studio --report-dir out/storage-audit
npm.cmd run maintenance -- cleanup --dry-run --workspace D:/animation-studio --report-dir out/storage-dry-run
npm.cmd run maintenance -- cleanup --dry-run --workspace D:/animation-studio --report-dir out/storage-recheck --verify-plan out/storage-audit/SAFE_CLEANUP_PLAN.json
```

`audit` đo tệp theo metadata và khoanh nhóm media/gói trùng bằng SHA-256. Cả hai chế độ ghi manifest và danh sách worktree dry-run. Tính tệp theo danh tính volume/file để tránh tính hardlink hai lần. Reparse point và checkout ngoài workspace nằm ngoài phạm vi duyệt thư mục của công cụ. Thống kê media trùng giữ số byte riêng vì mỗi bản có thể còn consumer.

Dùng `--check-remote` để đối chiếu worktree với refs từ origin. Danh sách đánh dấu hoạt động theo thư mục làm việc và các đường dẫn tuyệt đối xuất hiện trong đối số tiến trình. Job có bằng chứng thuộc worktree cụ thể chỉ đánh dấu checkout tương ứng. Trạng thái UNKNOWN cần kiểm tra lại, còn thiếu tín hiệu tiến trình không chứng minh toàn bộ Windows file handle đã đóng. Manifest tìm trùng ghi đường dẫn tương đối cho các tệp lỗi hash để lần audit sau có thể kiểm tra riêng.

Kế hoạch tự động chỉ đề xuất Python bytecode tái tạo được từ nguồn cùng thư mục. Nó giữ mô tả, checksum cả cache và nguồn, danh tính tệp và byte logic. Process hoặc trạng thái kiểm tra chưa rõ giữ kế hoạch ở HOLD. Kiểm tra lại đường dẫn, nguồn, checksum, trạng thái Git và tiến trình trước một lượt áp dụng đã được chủ dự án duyệt.

Các nhánh và worktree giữ nguyên trong Phase 18. Dữ liệu hồi phục, release, QA, cache và benchmark còn liên đới được giữ theo hồ sơ. Kết quả của một lần chạy dry-run là bằng chứng để người quản lý xem xét, và công cụ hiện không có chế độ thực thi xóa.
