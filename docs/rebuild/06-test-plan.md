# Kế hoạch kiểm thử

| Bề mặt | Kiểm thử cần chạy |
| --- | --- |
| React legacy | `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run build`. Kiểm tra khách, đăng nhập đúng/sai role, reload, logout trên dự án Firebase đã cấu hình. |
| Flutter | `flutter analyze`, `flutter test`, `flutter build apk --debug`. Widget: chưa có cấu hình, form validation, guest, không mạng, API lỗi/rỗng. Unit: parse role, branch scope và trạng thái khóa. |
| Auth Android thật | Email/password đúng/sai, Google, đăng ký, xác minh email, khôi phục mật khẩu, đóng/mở app, logout, tài khoản disabled, token hết hạn/thu hồi. |
| Laravel | `php artisan test`. Kiểm tra 401, 403, 422, menu công khai, phân trang/tìm kiếm, danh tính không có quyền, chi nhánh khác. Chạy SQLite cho phản hồi API và MySQL riêng cho migration/transaction/concurrency. |
| Order/KDS | QR hết hạn/khác bàn, giá sửa từ client, trùng key, request đồng thời, chuyển trạng thái sai role, từng món và dị ứng, chuyển/gộp bàn. |
| Payment/Inventory | QR không đổi trạng thái đã trả, đối soát đúng tiền, confirmation trùng và khác payload, hoàn tiền, nhập/xuất/đảo kho đúng một lần. |
| Offline/realtime | Mất mạng trước/sau POST, API timeout/5xx, restart, reconnect/cursor, stale event, cache menu theo chi nhánh. |
| Firebase mở rộng | Permission denied, rotation FCM, logout cleanup, foreground/background, deep link, payload không có dữ liệu nhạy cảm, App Check ở môi trường thử. |

Ghi PASS khi lệnh/ca kiểm thử thực sự đạt. Test widget/API cô lập dùng test double được ghi riêng với E2E Android và Firebase thật. iOS cần macOS/Xcode và thiết bị hoặc simulator.
