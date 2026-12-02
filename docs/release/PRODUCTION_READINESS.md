# Production readiness — React + Capacitor

Trạng thái: mã ứng dụng và kiểm thử local đang được chốt và bàn giao trên Hoang-Lam. **Chưa nghiệm thu production.**

## Nhóm trưởng cần xác nhận

| Mục | Cấu hình/điều kiện | Trạng thái |
| --- | --- | --- |
| Laravel HTTPS | URL trả JSON thật tại `/api/v1/branches`; Vercel frontend không thay thế API | BLOCKED — link Render bổ sung hiện là Vite preview, chưa phải Laravel API |
| DB | Sao lưu dữ liệu, giữ APP_KEY, chạy migration tiến tới; không migrate:fresh | Migration mới đã thử SQLite và áp dụng DB local, chưa deploy production |
| CORS | Domain Web hiện tại, `https://localhost` Android và `capacitor://localhost` iOS theo môi trường | Cần cấu hình server thật |
| Firebase Auth | Đúng dự án hiện có; UID khớp hồ sơ Laravel, tài khoản không bị khóa/vô hiệu hóa; tài khoản mới cần xác minh email trước khi tạo hồ sơ khách | Deploy frontend và Laravel cùng bản tương thích đăng nhập; không tự đổi emailVerified của tài khoản cũ |
| Google Android | OAuth Web client ID, application ID `com.dineflow.app`, SHA-1/SHA-256 của signing thực tế | Chưa nghiệm thu thiết bị thật |
| Google iOS | Client ID, callback URL scheme, signing trên macOS | BLOCKED môi trường macOS/Xcode |
| FCM | VAPID Web hoặc google-services.json đúng native app; quyền thông báo, worker outbox Laravel | Mã tích hợp đã có; chưa thử gửi nhận trên hệ thống thật |
| Ngân hàng | BIN/tài khoản/tên người nhận thật, `DINEFLOW_PAYMENT_DEMO=false` | Chưa nghiệm thu giao dịch thật |
| Vercel | Root `frontend`, Node 24, biến API/Web HTTPS, Firebase Authorized Domains, SPA fallback | Không thay project/domain/DNS; owner review trước deploy |
| Android release | URL HTTPS, keystore/signing được nhóm quản lý | Chỉ build APK phát triển; chưa có release ký production |

## Phát hành có kiểm soát

1. Review PR feature; kiểm tra backup DB và các quyền Admin thường trực.
2. Triển khai Laravel cùng migration `2026_12_01_000001_extend_dynamic_workspace_access.php` trước khi cho client React mới sử dụng.
3. Giữ ít nhất một Admin thường trực đang hoạt động. Không tự động cấp Staff/Kitchen cho Admin. Chỉ owner thao tác bootstrap/import hồ sơ theo hướng dẫn backend.
4. Cấu hình frontend từ `frontend/.env.example`. Production cần `VITE_API_URL` là Laravel HTTPS thật và `VITE_ORDER_WEB_URL` là domain Web hiện tại. Không điền URL giả để qua build.
5. Chạy `npm run build:production`. Guard sẽ chặn thiếu API, HTTP và loopback. Vercel dùng output `dist` và cấu hình SPA trong `frontend/vercel.json`.
6. Owner deploy bằng phương thức mà GitHub/Vercel cho phép. Không đổi Git author để né check, không tắt branch protection, không mua gói mới.
7. Thử các vai trò với dữ liệu nghiệm thu: cấp/thu hồi/hết hạn, QR đến đóng bàn, idempotency khi mất phản hồi, đối chiếu thanh toán và báo cáo.
8. Chạy `npm run android:release`, cấu hình signing riêng, thử camera/Back/keyboard/offline và đăng nhập Google trên thiết bị thật trước khi phân phối.

Thanh toán ngân hàng được đối chiếu thủ công bằng mã giao dịch và số tiền. Nhấn nút trên điện thoại không tự đánh dấu đã thu tiền. Backend chặn cấu hình demo khi APP_ENV là production.

## Giới hạn kiểm thử

Browser fixtures chỉ thay xác minh danh tính, chạy Laravel thật trên DB riêng. Không chứng minh mật khẩu Firebase thật, xác minh email, Google native, FCM, kết nối production hoặc ngân hàng thật đã đạt. Android build thành công cũng không đồng nghĩa đã kiểm thử đầy đủ trên thiết bị thật. iOS project/asset đã chuẩn bị, chưa build iOS.

Xem [hướng dẫn chạy](../RUN_REACT_CAPACITOR.md), [báo cáo migration](../REACT_CAPACITOR_MIGRATION.md) và [CI/Vercel checks](../CI_DEPLOYMENT_CHECKS.md).

Render đã kiểm tra: root và /api/v1/branches tại https://dineflow-3lmy.onrender.com/ trả 403 của Vite preview.allowedHosts. Bản sửa source thêm đúng host này và dùng PORT của môi trường; cần owner redeploy Web. Không cấu hình URL này làm Laravel API. Preview local xác nhận host Render trả 200, host lạ vẫn 403.
