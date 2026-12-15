# Quay về TomHưng Production v3.1

Mốc rollback trước Phase 21 là `rollback/tomhung-production-v3.1-phase21` tại `2e10ad3`. Tag Production v3.1 chính thức vẫn là `tomhung-production-v3.1`. Mốc trước Phase 21 bao gồm đường export master đã có sau tag. Các chỉnh sửa preview chưa commit lúc bắt đầu được sao lưu ở `out/tomhung-v3.2-release/local-rollback`.

Dùng worktree riêng để mở một phiên bản cũ, giữ nguyên workspace đang sản xuất. Mở bằng backend ghi trong ticket, giữ approval đúng SHA, catalogue và các cache audio gốc. Với thay đổi GitHub, dùng merge revert phù hợp với lịch sử và branch protection. Không force push. Nếu cần phục hồi file báo cáo, dùng SHA-256 manifest rồi copy đúng bản.

Voice C và typography mới được gắn vào hồ sơ ticket. Khi quay về v3.1, dùng ticket/preview cũ đã xác minh. Video có hồ sơ v3.2 giữ khả năng mở ở nhánh release có bộ đọc v3.2.
