# CI và deployment checks — 01/12/2026

## Laravel

Run 46689234640, job 142791694157: 12 failed, 58 passed. Bước lỗi php artisan test. Các test QR/order trả 503 hoặc Table QR is unavailable tại TableQr.php:36 vì APP_KEY trống. Workflow copy .env.example nhưng chưa tạo key. Máy developer có key cục bộ nên kết quả khác CI.

Sửa workflow: sau khi tạo .env riêng của runner, chạy php artisan key:generate --force trước tests. Khóa ngẫu nhiên chỉ ở runner tạm; không commit key, không thay .env hoặc key production. Kiểm thử cục bộ bằng khóa tạm từ key:generate --show: 70 tests / 1.021 assertions đạt. Không xóa test, không tắt bảo vệ QR.

## Vercel

Thông báo Git author must have access to the project là lỗi quyền triển khai, độc lập với Laravel CI và merge conflict. Không đổi Git identity để giả tác giả khác. Không sửa required checks, branch protection hoặc Vercel settings để né lỗi.

Owner cần kiểm tra loại repo (public/private), plan, GitHub Login Connections, quyền project/team và quy trình approve/deploy đang được phép. Tài liệu chính thức: https://vercel.com/docs/deployments/troubleshoot-project-collaboration

Hobby không hỗ trợ cộng tác private repositories; không thể hứa chỉ mời collaborator là giải quyết được. Với plan hỗ trợ cộng tác, owner cấp/duyệt quyền phù hợp rồi triển khai lại. Không yêu cầu mua gói hoặc đổi repo public. Nếu nhóm giữ cấu hình hiện tại, owner cần review PR và thực hiện triển khai theo phương thức Vercel cho phép; không tự merge PR khi checks còn lỗi.

Tin nhắn bàn giao gợi ý: “Laravel CI thiếu APP_KEY đã có bản sửa trên feature branch. Vercel đang chặn tác giả commit của mình vì chưa có quyền deployment. Nhờ bạn kiểm tra plan/project permissions và cách approve/deploy hợp lệ cho PR này. Mình giữ nguyên tác giả commit, không đổi main hoặc cấu hình production.”

## Cập nhật React + Capacitor 02/12/2026

CI hiện kiểm tra React/TypeScript/browser, Laravel/MySQL và Android JDK 21; job Flutter đã bỏ sau parity. Build frontend production preflight API JSON, không tự coi HTTPS frontend là Laravel. Render URL bổ sung trả lỗi Vite preview.allowedHosts; bản sửa source allowlist chính xác host đã thử local 200, host khác 403. Cần owner deploy Web và xác định Laravel API riêng. Toàn bộ code được đẩy Hoang-Lam; không sửa main hoặc project/domain.
