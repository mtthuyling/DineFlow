# DineFlow giai đoạn 2 · Tích hợp Flutter

Ngày 15/11/2026. Bắt đầu từ working tree sạch trên `feature/dineflow-flutter-mobile`, commit `9350244` chứa phần Backend giai đoạn 1. Commit này và bản sao cục bộ `.rebuild-check/backend-api-before` là mốc khôi phục. Đợt này thay đổi Flutter và tài liệu trong workspace.

## Màn hình và API

Mọi đường dẫn tương đối với `/api/v1`. Payload và quyền theo [hợp đồng API](DINEFLOW_FLUTTER_API_CONTRACT.md).

| Màn hình | API được dùng | Đối chiếu thiết kế React |
| --- | --- | --- |
| Đăng nhập và phiên | Firebase Auth và `GET /auth/me` | Giữ bố cục xanh/kem, minh họa đĩa và lựa chọn lối vào. Giữ chuyển cột theo viewport, email, Google, đặt lại mật khẩu và xác minh. |
| Customer | `GET /branches`, `GET /menu-categories`, `GET /menu-items`, `GET /menu-items/{item}`, `POST /order-quotes`, `POST /orders`, `GET /orders/{order}` | Logo, thanh chi nhánh, danh mục cuộn ngang, thẻ ảnh và nút cam, giỏ bám đáy. Bottom sheet chi tiết chứa size, topping, bỏ nguyên liệu, ghi chú và số lượng. Giá giỏ tạm tính theo danh mục. Tổng xác nhận lấy từ Laravel. |
| Staff và bàn Admin/Manager/Cashier | `GET/POST …/tables`, `PATCH …/tables/{table}`, `POST …/sessions`, `POST …/sessions/{session}/close` | Nền kem, thẻ bàn, pill trạng thái và tab Sơ đồ bàn/Đơn. Chạm cả thẻ để mở sheet thao tác. Mã phiên chỉ xuất hiện trong hộp thoại ngay sau khi mở, với thao tác sao chép có chủ đích. |
| Đơn Staff | `GET …/orders`, `POST …/orders/{order}/{receive,dispatch,serve,cancel}` | Danh sách đơn và lọc tiến độ, thẻ món, nhãn trạng thái, các nút phục vụ theo từng trạng thái. |
| Kitchen | `GET …/kitchen/orders`, `PATCH …/kitchen/orders/{order}/items/{item}` | Nền xanh đậm, phiếu slate, nhóm chờ nấu/đang nấu/đã xong, tab lịch sử. Xếp dọc ở chiều rộng nhỏ. |
| Admin | `GET/POST /admin/{resource}`, `GET /admin/menu-items/{id}`, `PATCH /admin/{resource}/{id}`, API tùy chọn món, menu chi nhánh, nhân sự, review đơn và doanh thu | Sidebar xanh, mục chọn gradient cam, thẻ số liệu từ API. Dùng bộ chọn mục trên mobile, biểu mẫu cuộn cho CRUD và quyền chi nhánh. |
| Tiền mặt | `POST …/orders/{order}/payment` | Admin xác nhận từ đơn đã phục vụ. Cashier xác nhận bằng mã đơn vì API danh sách đơn hiện dành cho Staff/Admin. |

Admin chuyển Admin/Staff/Kitchen trong cùng phiên Firebase. Chi nhánh được giữ trong bộ nhớ theo phiên và kiểm tra lại với danh sách hợp lệ. Deep link vận hành đi qua GoRouter và hồ sơ Laravel; mỗi request vận hành vẫn cần Bearer token và phạm vi chi nhánh. Mã bàn dùng riêng trong header `X-Table-Session`; bộ theo dõi giữ mã trong bộ nhớ của màn thực đơn. Retry tạo đơn giữ payload, giá phiên bản và key đến khi nhận phản hồi xác định.

## Tệp thay đổi

- `mobile/lib/core/`: theme, thành phần DineFlow, client Bearer và ánh xạ lỗi API.
- `mobile/lib/features/auth/presentation/`: màn phiên/điều hướng workspace và form đăng nhập.
- `mobile/lib/features/menu/`: API và thẻ món, chi tiết, giỏ, báo giá, gửi lại đơn và theo dõi.
- `mobile/lib/features/tables/`: client dùng chung và lưới bàn với sheet thao tác.
- `mobile/lib/features/operations/`: client và mô hình đơn, bộ chọn chi nhánh, Staff, Cashier và KDS.
- `mobile/lib/features/admin/`: client danh mục/nhân sự/doanh thu, dashboard, sidebar và biểu mẫu.
- `mobile/lib/l10n/`: tiếng Việt và tiếng Anh.
- `mobile/test/`: mock cart/HTTP, điều hướng vai trò, luồng khách ở 360px và Chrome smoke.
- `mobile/README.md`, tài liệu này, hợp đồng API, `STATUS.md` và `UI-COMPARISON.md`.

## Kiểm thử

- `flutter pub get --offline` và `flutter gen-l10n` PASS với SDK và cache phụ thuộc trên máy.
- `dart analyze` PASS, không có lỗi hoặc cảnh báo.
- `flutter test --no-pub` PASS 13 ca. Bao phủ HTTP/Firebase mô phỏng, tùy chọn và theo dõi đơn ở 360px, retry giữ key, loading/lỗi/quyền Kitchen, chặn Staff mở URL Admin, giữ chi nhánh khi Admin chuyển workspace và cập nhật nhân sự ở 390px. Ca Firebase Web có cấu hình live dùng browser riêng, ngoài lệnh test Dart VM.
- `flutter build web` PASS bản JavaScript. Wasm dry run cảnh báo từ thư viện Google Sign-In Web gián tiếp.
- Chrome headless PASS ở 1440×900 và 390×844. Flutter Web mở lối khách, đọc danh mục và chi tiết món cùng giá từ Laravel cục bộ. Database SQLite riêng dùng menu demo. Các ca này chỉ kiểm tra duyệt khách và đọc API.
- Laravel regression PASS 36 ca, 408 assertions trên SQLite trong RAM với Firebase mock.
- Android debug APK PASS qua Gradle `:app:assembleDebug` với JBR của Android Studio, ổ ánh xạ và giới hạn Gradle 2 GB/2 worker. Lệnh Flutter ban đầu lỗi đọc đường dẫn trong bước Gradle. Lần chạy Gradle trực tiếp đã biên dịch và tạo `mobile/build/app/outputs/flutter-apk/app-debug.apk` với URL loopback dành cho kiểm thử. Có cảnh báo Kotlin/plugin; thiết bị, E2E và Google Sign-In native vẫn chưa nghiệm thu.

## Phạm vi còn lại

- Laravel chưa có các API riêng cho gọi phục vụ, chuyển/gộp bàn, khu vực bàn, voucher, hội viên, đánh giá và biểu đồ nâng cao. Màn Flutter dùng dữ liệu và trạng thái đã có trong hợp đồng. API menu chưa hỗ trợ lọc giá xuyên các trang từ máy chủ.
- Danh mục Admin dùng ngừng hoạt động để giữ lịch sử. Lựa chọn thiết bị nhỏ dùng bottom sheet hoặc bộ chọn gọn. KDS đọc lại dữ liệu khi thao tác hoặc làm mới. Theo dõi khách dùng làm mới thủ công và hết hiệu lực khi mã phiên hết hạn hoặc đóng phiên.
- Realtime, push, VietQR và đối soát nằm ngoài giai đoạn này.

## Nghiệm thu thủ công còn cần

1. Dùng Firebase test có email đã xác minh, ánh xạ Laravel theo từng vai trò và ít nhất hai chi nhánh. Kiểm tra Staff/Kitchen chỉ thấy chi nhánh được cấp và Admin đổi khu làm việc giữ chi nhánh.
2. Trên dữ liệu phát triển, chạy đặt món → Staff nhận → Kitchen hoàn thành → Staff phục vụ → Cashier/Admin xác nhận đã thu tiền mặt → đóng bàn. So sánh dashboard với dữ liệu phát sinh. Xem [quy trình tài khoản thử](rebuild/05-firebase-checklist.md).
3. Khi có thiết bị phù hợp, lặp lại trên Android và kiểm tra bàn phím, cỡ chữ hệ thống, Google Sign-In native. Xem [hướng dẫn chạy Web và Android](../mobile/README.md).
