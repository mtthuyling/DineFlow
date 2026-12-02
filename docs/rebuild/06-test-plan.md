> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Kế hoạch kiểm thử

| Bề mặt | Kiểm thử cần chạy |
| --- | --- |
| React legacy | `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run build`. Kiểm tra khách, đăng nhập đúng/sai role, reload, logout trên dự án Firebase đã cấu hình. |
| Flutter | `flutter analyze`, `flutter test`, `flutter build apk --debug`. Widget: chưa có cấu hình, form validation, guest, không mạng, API lỗi/rỗng. Unit: parse role, branch scope và trạng thái khóa. |
| Flutter Web trên Chrome | E‑Menu và CORS với Laravel cục bộ, email/password, xác minh email, popup Google, tải lại trang và logout. Kiểm tra quản lý bàn với tài khoản thử đã được gán chi nhánh. |
| Auth Android từ xa | Email/password, Google, xác minh email, đóng/mở app và logout trên Android phù hợp. Dùng [Test Lab hoặc Device Streaming](07-android-test-lab.md) khi có môi trường. |
| Laravel | `php artisan test`. Kiểm tra 401, 403, 422, menu công khai, phân trang/tìm kiếm, danh tính không có quyền, chi nhánh khác. Chạy SQLite cho phản hồi API và MySQL riêng cho migration/transaction/concurrency. |
| Order/KDS | QR hết hạn/khác bàn, giá sửa từ client, trùng key, request đồng thời, chuyển trạng thái sai role, từng món và dị ứng, chuyển/gộp bàn. |
| Payment/Inventory | QR không đổi trạng thái đã trả, đối soát đúng tiền, confirmation trùng và khác payload, hoàn tiền, nhập/xuất/đảo kho đúng một lần. |
| Offline/realtime | Mất mạng trước/sau POST, API timeout/5xx, restart, reconnect/cursor, stale event, cache menu theo chi nhánh. |
| Firebase mở rộng | Permission denied, rotation FCM, logout cleanup, foreground/background, deep link, payload không có dữ liệu nhạy cảm, App Check ở môi trường thử. |

Ghi PASS khi lệnh/ca kiểm thử thực sự đạt. Test widget/API cô lập dùng test double được ghi riêng với E2E Android và Firebase thật. iOS cần macOS/Xcode và thiết bị hoặc simulator.
