# Tiến độ DineFlow 2.0

Ngày 14/11/2026. Nhánh `feature/dineflow-v2-mobile-rebuild`, tạo từ `main` (`77ef2ae`) sau khi xác nhận `work` cục bộ trùng với remote `personal`. Giữ hai thay đổi React đang có tại thời điểm audit. Không push hoặc triển khai production.

| Milestone | Trạng thái | Phần đã làm và việc còn lại |
| --- | --- | --- |
| 0 | DONE | Audit code thật, đối chiếu Git và 17 bảng SQL, kiểm tra bộ công cụ, React baseline và tài liệu. |
| 1 | DONE | Android/iOS scaffold, Material 3 sáng/tối, tiếng Việt/Anh, Riverpod, GoRouter, Dio, auth UI, navigation theo API và guest menu có trạng thái tải/lỗi/rỗng/offline. APK debug build thành công. |
| 2 | BLOCKED ở E2E | Android app, SHA debug và cấu hình đã sẵn sàng. Code Firebase email/password, Google, đăng ký, xác minh, quên mật khẩu, phiên và logout đã có. Cần xác nhận provider, thiết bị Android, ADC cho Laravel và dữ liệu UID legacy đã được duyệt. |
| 3 | PARTIAL | Laravel `/api/v1/branches`, `/menu-items` và `/auth/me` có rate limit. Migrations account/catalog, seed demo tường minh và công cụ nhập role/branch legacy. MariaDB thử nghiệm đã chạy. Cần xác nhận trên MySQL 8.4 và kết nối auth thật với Firebase. |
| 4–7 | PENDING | Phiên bàn/QR, giỏ và đơn, KDS, Reverb, POS/VietQR, kho, CRM, báo cáo, thông báo, cache offline, App Check, E2E và triển khai. |

## Kiểm thử đã chạy

- PASS React: 5 test, lint 6 cảnh báo, build có cảnh báo dung lượng bundle.
- PASS Flutter: `flutter analyze --no-pub`, 5 unit/widget test. Ánh xạ tạm workspace qua `subst` để chạy analyzer trên đường dẫn Windows có dấu.
- PASS Laravel: 10 feature test, 41 assertion với SQLite in-memory. Xác minh token/thu hồi/disabled dùng test double ở điểm gọi SDK. Kiểm tra HTTP công khai với Laravel và MariaDB 10.11.16 thật. Migration, seeder, rollback và migrate lại trên schema MariaDB riêng đều thành công.
- PASS APK debug: `mobile/build/app/outputs/flutter-apk/app-debug.apk`, trỏ API debug về `http://127.0.0.1:8000/api/v1` qua ADB reverse. Build thành công với Platform 34, Platform 36, NDK 28.2.13676358, ánh xạ ổ tạm và Kotlin incremental tắt do cache ở ổ khác.
- BLOCKED Firebase E2E: ADB chưa thấy điện thoại, backend chưa có ADC. iOS cần macOS. Workflow CI đã thêm, chưa chạy trên GitHub.

## Đường dẫn chạy và bước tiếp theo

- [Flutter trên Windows](../../mobile/README.md)
- [Laravel trên Windows](../../backend/README.md)
- [Firebase Console và trạng thái provider](05-firebase-checklist.md)

Khi có cấu hình và điện thoại, kiểm thử email/Google, đăng ký, xác minh email, khôi phục phiên, logout và token bị thu hồi. Dùng lệnh import ở chế độ kiểm tra trước khi ghi tài khoản. Sau khi xác nhận dữ liệu MySQL và quyền theo chi nhánh, triển khai phiên bàn/QR và luồng đặt món ở milestone 4.
