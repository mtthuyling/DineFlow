# Tiến độ DineFlow 2.0

Ngày 14/11/2026. Nhánh `feature/dineflow-v2-mobile-rebuild`, tạo từ `main` (`77ef2ae`) sau khi xác nhận `work` trùng với remote `personal`. Commit nền tảng `a4538c4`. Hai chỉnh sửa React có sẵn được giữ nguyên. Workspace duy nhất `D:\Các Môn Học\LT thiết bị di động\DineFlow`.

## Kế hoạch hiện tại

Máy 8 GB dùng Flutter Web trên Chrome và Laravel/SQLite cục bộ cho vòng lặp hằng ngày. Chạy Flutter build/test tuần tự. Android APK là kiểm tra build riêng; Android E2E và Google Sign-In native chờ Test Lab hoặc Device Streaming, độc lập với tiến độ Web. MySQL vẫn là database mục tiêu.

| Milestone | Trạng thái | Phần đã làm và việc còn lại |
| --- | --- | --- |
| 0 | DONE | Audit code thật, đối chiếu Git và 17 bảng SQL, kiểm tra công cụ và React baseline. |
| 1 | DONE | Flutter Android, Web và iOS scaffold, Material 3 sáng/tối, tiếng Việt/Anh, Riverpod, GoRouter, Dio. |
| 2 | Backend đã triển khai | E‑Menu có tùy chọn món, quản lý phiên bàn, báo giá, đặt đơn, theo dõi, tiếp nhận và phục vụ. Ca `staff` với Firebase thật còn chờ email đã xác minh. |
| 3 | REST KDS đã triển khai | Hàng đợi và tiến độ món theo role/chi nhánh. KDS Flutter, Reverb, đồng bộ lại và thông báo còn ở kế hoạch. |
| 4–7 | Triển khai từng phần | Backend có quản trị chi nhánh, danh mục, nhân sự và doanh thu tiền mặt. QR, POS/VietQR, kho, CRM, báo cáo nâng cao, cache offline và App Check còn ở backlog. |

## Kiểm thử

- Đợt Backend API có 34 route. Bộ test Laravel mới chạy trên SQLite trong RAM với Firebase mock; xem số liệu cuối đợt trong [audit API](../DINEFLOW_API_AUDIT.md). Migration mới đã chạy, rollback và chạy lại trên MariaDB 10.11.16 riêng. Database `dineflow_v2` chưa nhận migration.
- Các kết quả Flutter và Chrome dưới đây thuộc đợt trước. Đợt API tạm dừng chỉnh giao diện và giữ các thay đổi giao diện đang dở đã có trong working tree.
- PASS `flutter analyze --no-pub` và `flutter test --no-pub`, 6 unit/widget test. Ca đặt món giả lập mất phản hồi và xác nhận lần thử lại giữ nguyên key cùng payload.
- PASS Laravel, 24 feature test và 175 assertion trên SQLite. Ma trận 5 role và lệnh smoke mới dùng test double tại biên xác thực. Ca `staff` tại `b-q1` xem đúng dữ liệu, mở/đóng phiên, nhận 403 khi truy cập chi nhánh khác và 404 khi dùng ID bàn ngoại chi nhánh trên URL `b-q1`. Khi locked, đọc và ghi trả 403; phiên đang mở giữ nguyên.
- PASS HTTP Laravel cục bộ. Danh mục, lọc món và CORS preflight đã trả dữ liệu demo qua API thật. Migration bàn/phiên đã chạy, rollback và chạy lại trên MariaDB 10.11.16 riêng.
- PASS Firebase REST ở lượt trước. Đăng nhập email/mật khẩu và làm mới ID token qua Firebase thật. Tài khoản thử có `emailVerified=false`.
- PASS ADC và xác minh token thật trong Laravel. Đã tra cứu tài khoản bằng ADC, kiểm chữ ký/project/subject và gọi `/api/v1/auth/me` qua Laravel HTTP kernel. Thiếu token hoặc token bị sửa trả 401, token thật của tài khoản chưa xác minh trả 403 tại bước kiểm tra email.
- PASS kiểm tra lại qua HTTP trên Laravel cục bộ. Request thiếu token trả 401 và token Firebase thật của tài khoản thử hiện tại vẫn trả 403 tại bước xác minh email.
- PASS migrations đơn và 3 ca nghiệp vụ đặt món trên MariaDB 10.11.16 riêng. Hai request HTTP đồng thời trên hai tiến trình Laravel trả 201 và 200 với cùng mã đơn. Database lưu đúng một đơn và một dòng món. Migration cũng đã áp dụng lên SQLite demo cục bộ.
- PASS Flutter Web build JavaScript với cấu hình Firebase thật. HTTP cục bộ trả HTML và bundle. Dùng `subst` để xử lý lỗi font subsetting do đường dẫn Windows có dấu. Wasm dry run cảnh báo thư viện Google Sign-In Web gián tiếp.
- PASS Chrome headless trên Flutter Web đã build. `node mobile/test/chrome_smoke.mjs` tải trang, gọi Laravel từ origin Web, bấm lối vào khách và kiểm tra món demo hiển thị.
- BLOCKED Chrome E2E đăng nhập staff, popup Google và thao tác đặt món toàn tuyến. Chưa có danh tính Firebase thử đã xác minh và phiên bàn thử đã chuẩn bị cho ca này.
- PASS `flutter build apk --debug --no-pub`. APK mới ở `mobile/build/app/outputs/flutter-apk/app-debug.apk`; dùng API loopback cho môi trường phát triển. Flutter cảnh báo Firebase Auth/Core vẫn dùng Kotlin Gradle Plugin cũ.
- BLOCKED Android E2E và Google Sign-In native. Test Lab Spark mới ở bước nghiên cứu; chưa chạy test hoặc upload APK. iOS cần macOS.
- BLOCKED kết quả 200 và kiểm thử quyền theo vai trò với Firebase thật. Chưa có UID thử đã xác minh được gán quyền trên database phát triển.
- PASS React chạy lại: 5 test, lint 6 cảnh báo, build có cảnh báo kích thước bundle. Workflow GitHub Actions chưa chạy từ xa.

## Hướng dẫn và bước tiếp theo

- [Đối chiếu giao diện React và phương án Flutter](UI-COMPARISON.md). Phương án đã duyệt theo từng đợt. Tạm dừng chỉnh giao diện theo yêu cầu ưu tiên backend.
- [Audit API](../DINEFLOW_API_AUDIT.md) và [hợp đồng API Flutter](../DINEFLOW_FLUTTER_API_CONTRACT.md)
- [Flutter Web trên Chrome và build Android](../../mobile/README.md)
- [Laravel và CORS](../../backend/README.md)
- [Firebase checklist](05-firebase-checklist.md)
- [Firebase Test Lab Spark](07-android-test-lab.md)
- [API và luồng E‑Menu, bàn, báo giá](08-table-order-flow.md)
- [Kế hoạch KDS, realtime và thông báo](09-kds-realtime-plan.md)

Khi có email thử đã xác minh, chạy `dineflow:check-firebase-staff` để kiểm tra token và quyền trên SQLite trong RAM. Sau đó gán UID thử vào database phát triển và kiểm tra màn hình Phục vụ trên Chrome theo checklist. Các tài liệu và mã đang ở local.

Kiểm tra qua ADC đối với UID staff được cung cấp trong đợt đối chiếu giao diện. Firebase tìm thấy tài khoản đang bật, email chưa xác minh. SQLite demo chưa có chi nhánh `b-q1` và chưa có ánh xạ cho UID. Chưa đủ điều kiện kiểm thử `/api/v1/auth/me` trả 200 cho tài khoản này.
