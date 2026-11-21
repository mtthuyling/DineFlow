# DineFlow · Nghiệm thu ngày 21/11/2026

Môi trường gồm Windows, Laravel, MySQL XAMPP cục bộ, SQLite cho test tự động, Flutter Web và Chrome. Firebase thật dùng ADC trên máy. Test double chỉ thay thế dịch vụ ngoài ở những bài nêu bên dưới. Các commit triển khai là `4072935`, `d526d09`, `43ec8e1` và `06a8e69`.

| Kết quả | Phạm vi | Bằng chứng |
|---|---|---|
| PASS | Laravel | `php artisan test --compact` chạy **61 test, 883 assertions**. Gồm hai database nhà hàng độc lập với cùng UID và cùng mã chi nhánh, cấp quyền theo từng role/branch, doanh thu theo ngày và trạng thái chi nhánh, tài khoản locked, khách bị chặn ở API nội bộ và nhật ký duyệt/khóa được ghi một lần. |
| PASS | QR đến thanh toán qua API | Test Laravel chạy middleware, controller và SQL với biên xác minh Firebase được thay thế. Bao phủ tạo bàn, QR hợp lệ/sai, khách thứ hai cùng bàn, gọi thêm, nhận phiếu, cập nhật món, phục vụ, hóa đơn, xác nhận tiền, đóng phiên và báo cáo. |
| PASS | LIVE ORDER QUEUE | Cấp số cùng lúc bằng nhiều process PHP trên SQLite file, reset ngày theo chi nhánh, hủy, đặt trước, ETA đủ/thiếu mẫu, sự kiện sắp tới lượt và sẵn sàng, chống trùng delivery. Ba lần xác nhận tiền song song chỉ có một giao dịch. |
| PASS | Tiền mặt và VietQR demo | Mở QR giữ hóa đơn pending. Sai số tiền bị từ chối. Cùng mã chuyển khoản gửi lại trả cùng kết quả. Gửi mã mới cho hóa đơn đã thu trả 409. Có kiểm tra hoàn tiền một phần và chống ghi lần hai. |
| PASS | Nhiều máy chung Wi-Fi | Test Laravel cho hai tài khoản cùng IP gửi mỗi tài khoản 60 lần đọc bàn và chặn lượt 61 riêng từng tài khoản. Đây là bài kiểm giới hạn request, chưa phải benchmark tải. |
| PASS | Flutter | `flutter analyze --no-pub` báo **No issues found**. `flutter test --no-pub --concurrency=1` chạy **29 test**. Có ca chuyển workspace, thu hồi role, từ chối URL Admin, retry 401, báo giá và thử lại cùng key. |
| PASS | Điều hướng và khôi phục | Test đi từ QR chưa đăng nhập tới đúng bàn sau khi nhận danh tính thử. Khách chọn tùy chọn, gọi món và theo dõi. Khôi phục bản nháp có ghi chú và khóa retry qua lần mở lại, phân tách người và bàn. Phục vụ xác nhận tiền mặt qua giao diện. |
| PASS | Responsive khu vực khách | Widget test ở 360, 390, 430, 768, 1024 và 1440 px. Tại 430 px tăng chữ 1,4 lần. Cả sáu kích thước đều hiển thị phiếu #008, ETA 9 phút và chuyển một lần chạm đến thanh toán đang chờ. Mở chi tiết hóa đơn hiển thị đúng tên món và các dòng từ API trong bộ dữ liệu thử. |
| PASS | MySQL tại máy phát triển | Migration hồ sơ nhà hàng và nhật ký quyền đã áp dụng. Sau đợt nâng cấp còn 2 users, 2 orders, 2 order_items và 3 table_sessions, khớp số đếm trước nâng cấp. user_roles từ 10 lên 11 do bổ sung grant Staff tương thích cho quyền cũ. Có 11 món với 11 ảnh. Kiểm tra trực tiếp trên MySQL trả bảy ngày và trạng thái chi nhánh đúng. Chưa có kết quả diễn tập restore. |
| PASS | ADC và tài khoản review | Lookup trực tiếp bằng Firebase Admin SDK trả đúng UID, enabled và emailVerified. Laravel local có các workspace Admin, Staff, Kitchen và scope vận hành demo-q1. HTTP thật trả 401 cho request thiếu token và token thử không hợp lệ. |
| PASS | Flutter Web build | `flutter build web --no-pub --dart-define-from-file=web-config.local.json` hoàn tất. Wasm dry run cảnh báo dependency google_identity_services_web. Bản Web đang thử dùng JavaScript. |
| PASS | Chrome chạy bản Web và API cục bộ | Smoke 390 × 844 và 1440 × 900 đọc danh mục Laravel, giải mã ảnh JPEG, mở đúng chi tiết món và giữ địa chỉ QR tại màn đăng nhập. |
| PASS | Bản in QR trên Chrome | Fixture Web gọi hàm dựng bản in thực tế và xác nhận tên bàn, ảnh PNG 900 × 900 cùng viền trắng. Chưa quét QR từ giấy in hay xác nhận hộp thoại máy in trên thiết bị của quán. |
| PASS | Android debug APK | `flutter build apk --debug --no-pub` hoàn thành khi ánh xạ đúng ổ X: đang dùng trong cache build. Đã mở APK bằng ZIP, xác nhận AndroidManifest.xml và classes.dex. |
| BLOCKED | E2E dùng hai tài khoản Firebase thật | Cần thao tác đăng nhập khách và người duyệt bằng tài khoản thử ở hai cửa sổ. ADC lookup và widget test chưa chứng minh luồng token verified → /auth/me 200 → thanh toán trong Chrome. |
| BLOCKED | FCM, Android native và iOS thực tế | Push cần trình nhận đã đăng ký, VAPID/APNs và worker được bật. Android E2E/Google Sign-In native cần thiết bị từ xa truy cập API. iOS chưa build trên macOS. |
| NOT TESTED | Trải nghiệm tại quán | Cần khách và nhân viên thử quét QR in thật, đo thời gian gọi món/nhận đơn, tỷ lệ thao tác nhầm, đọc bằng trình đọc màn hình và tải MySQL giờ cao điểm. |

## Kiểm thử bản in QR

Trình chạy `flutter test --platform chrome` trên Windows trả 404 khi phục vụ tài nguyên CanvasKit và định danh đường dẫn test bằng dấu gạch chéo ngược. Kiểm tra thay thế dùng bản Web của fixture và Chrome headless để gọi cùng hàm dựng bản in đang dùng trong app.

1. Trong `mobile`, chạy `flutter build web --no-pub --no-web-resources-cdn --target=test/browser/table_qr_print.dart --output=build/qr-print-smoke`.
2. Chạy `php -S localhost:7358 -t build/qr-print-smoke` từ `mobile`.
3. Từ root, đặt `$env:DINEFLOW_SMOKE_QR_PRINT='1'` rồi chạy `node mobile/test/chrome_smoke.mjs`. Fixture dùng link giả lập để xác nhận tên bàn, ảnh PNG QR và khoảng trắng in.

## Đo hiệu năng tại máy

Đã đo chín request HTTP tuần tự đến API menu của `demo-q1` qua máy chủ PHP phát triển. Kết quả trả 11 món, trung vị **343 ms**, lớn nhất **618 ms**. Đây là thời gian trên localhost trong lúc chạy công cụ phát triển. Chrome headless đo từ thao tác vào thực đơn đến khi hiện món là 6.355 ms ở 390 × 844 và 4.690 ms ở 1440 × 900 trong lượt chạy đồng thời với build Android. Dữ liệu người dùng thật, p95 từ mạng di động và tỷ lệ lỗi tại quán chưa được thu thập.

APK local có SHA-256 `D6769F7796AF1FE0570521C199CF34BB83C596A478ECF101822E8DE436AD2CFF`. Các cảnh báo SDK XML và Kotlin Gradle Plugin không chặn build debug. Việc cài và chạy trên thiết bị vẫn chờ môi trường Android.

Xem [trạng thái hiện tại](../rebuild/STATUS.md) và [điều kiện chạy staging](../release/PRODUCTION_READINESS.md).
