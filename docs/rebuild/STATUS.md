> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Tiến độ DineFlow 2.0

## Bản thương mại ngày 21/11/2026

Nhánh `codex/qr-restaurant-flow`. Commit `4072935` đưa vào QR theo phiên, hàng đợi và thanh toán đã xác minh. Commit `d526d09` nối các workspace Flutter, bản nháp giỏ và theo dõi. Commit `43ec8e1` bổ sung nhật ký quyền và báo cáo tuần. Commit `06a8e69` đưa vào in QR Web, chi tiết hóa đơn và KPI chi nhánh. Các mục phía dưới ghi lại kết quả tại những mốc trước.

| Phạm vi | Trạng thái hiện tại |
|---|---|
| Khách gọi món | Thực đơn 11 món với 11 ảnh. Quét QR, giữ đúng bàn qua đăng nhập, Staff duyệt từng người, nhiều khách gọi chung phiên, giỏ phục hồi và gửi lại theo cùng khóa khi mất phản hồi. |
| Hàng đợi | Tab **Đơn của bàn** có mã đơn, số phiếu, tiến độ, số đơn phía trước và thời gian cập nhật. ETA hiển thị khi chi nhánh có đủ lịch sử. Hàng đợi và KDS cập nhật định kỳ qua Laravel. |
| Vận hành | Staff nhận đơn, theo dõi bàn, duyệt khách, xử lý yêu cầu và xác nhận thu tiền. Kitchen cập nhật món theo chi nhánh. Admin chọn workspace trong một lần đăng nhập. |
| Admin | Hồ sơ nhà hàng, chi nhánh, bàn, menu, nhân sự, phân quyền và báo cáo. Có bản in QR bàn trên Web, KPI hôm nay, trạng thái chi nhánh và dãy doanh thu thuần bảy ngày từ SQL. |
| Thanh toán | Chi tiết hóa đơn ghi số lượng, đơn giá và thành tiền từ Laravel. Tiền mặt và VietQR chốt phía server. Mã QR tại localhost dùng tài khoản demo. Staff xác minh tiền trước khi cập nhật paid. Giao dịch chống ghi trùng. Hoàn tiền đối soát thủ công qua API Admin. |
| Kiểm toán | Laravel ghi nhận tác nhân, tài khoản được sửa, quyền theo chi nhánh và thay đổi trạng thái tài khoản. Quyết định duyệt ghi cùng giao dịch cấp quyền. Biên lai và hoàn tiền có nhật ký nghiệp vụ. |
| Test đã chạy | Laravel 61 test, 883 assertions. Flutter analyze sạch và 29 test. Build Web JavaScript và APK debug PASS. Chrome đọc catalog MySQL ở 390 và 1440 px, đồng thời dựng thành công trang in QR qua fixture riêng. APK dùng ánh xạ tạm X: để Gradle đọc đúng cache. |
| Điều kiện còn mở | E2E Chrome từ đăng nhập Firebase thật đến thu tiền, FCM đến thiết bị thật, Google native, E2E Android và iOS, quét QR in thật, dữ liệu tải giờ cao điểm và diễn tập phục hồi. Chưa công bố production. |

Mở **Admin → Vận hành → Bàn** để xem hoặc in QR bàn. Với khách, chọn **Đơn của bàn** sau khi gọi món và chờ Staff nhận đơn để có số phiếu. Báo cáo đầy đủ và cách chạy lại nằm ở cuối mỗi tài liệu. [Nghiệm thu](../testing/UI_UX_ACCEPTANCE.md) · [Cách chạy và chuẩn bị phát hành](../release/PRODUCTION_READINESS.md) · [Kiến trúc và API](../architecture/TECHNICAL_ARCHITECTURE.md)

Ngày 14/11/2026. Nhánh `feature/dineflow-v2-mobile-rebuild`, tạo từ `main` (`77ef2ae`) sau khi xác nhận `work` trùng với remote `personal`. Commit nền tảng `a4538c4`. Hai chỉnh sửa React có sẵn được giữ nguyên. Workspace duy nhất `D:\Các Môn Học\LT thiết bị di động\DineFlow`.

Cập nhật 15/11/2026. Giai đoạn tích hợp Flutter chạy trên `feature/dineflow-flutter-mobile`, mốc Backend `9350244`, working tree ban đầu sạch.

## Kế hoạch hiện tại

Máy 8 GB dùng Flutter Web trên Chrome và Laravel/SQLite cục bộ cho vòng lặp hằng ngày. Chạy Flutter build/test tuần tự. Android APK là kiểm tra build riêng; Android E2E và Google Sign-In native chờ Test Lab hoặc Device Streaming, độc lập với tiến độ Web. MySQL vẫn là database mục tiêu.

| Milestone | Trạng thái | Phần đã làm và việc còn lại |
| --- | --- | --- |
| 0 | DONE | Audit code thật, đối chiếu Git và 17 bảng SQL, kiểm tra công cụ và React baseline. |
| 1 | DONE | Flutter Android, Web và iOS scaffold, Material 3 sáng/tối, tiếng Việt/Anh, Riverpod, GoRouter, Dio. |
| 2 | Flutter đã nối API | E‑Menu có tùy chọn món, báo giá, đặt và theo dõi đơn. Staff có bàn, phiên, nhận đơn và phục vụ. Ca `staff` với Firebase thật còn chờ nghiệm thu. |
| 3 | Flutter KDS đã nối REST | Hàng đợi và tiến độ món theo role/chi nhánh. Reverb và thông báo còn ở kế hoạch. |
| 4–7 | Triển khai từng phần | Flutter Admin có quản trị chi nhánh, bàn, danh mục, món, nhân sự, đơn và báo cáo tiền mặt. QR, VietQR, kho, CRM, báo cáo nâng cao, cache offline và App Check còn ở backlog. |

## Kiểm thử

- Giai đoạn 2 đã kiểm tra Chrome headless tại 1440px/390px với Laravel và SQLite demo riêng. Luồng khách → thực đơn → chi tiết món trả giá thật từ API và qua CORS. Đây là smoke khách, còn vòng đời đơn qua workspace có Firebase thật chờ nghiệm thu.
- PASS giai đoạn 2 `flutter pub get --offline`, `flutter gen-l10n`, `dart analyze` và 13 ca `flutter test --no-pub`. Ca 360px kiểm tra chọn tùy chọn, báo giá, đặt món và theo dõi qua HTTP mock.
- PASS giai đoạn 2 Flutter Web build JavaScript và Laravel regression 36 ca, 408 assertions. Wasm dry run có cảnh báo từ thư viện Google Sign-In Web gián tiếp.
- PASS giai đoạn 2 Android debug APK qua Gradle với ổ ánh xạ, giới hạn Gradle 2 GB và 2 worker. Android E2E và Google Sign-In native vẫn BLOCKED.
- Đợt Backend API có 34 route. Bộ test Laravel mới chạy trên SQLite trong RAM với Firebase mock; xem số liệu cuối đợt trong [audit API](../DINEFLOW_API_AUDIT.md). Migration mới đã chạy, rollback và chạy lại trên MariaDB 10.11.16 riêng. Database `dineflow_v2` chưa nhận migration.
- Các kết quả sau đây là lịch sử kiểm thử trước giai đoạn 2.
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

- [Đối chiếu giao diện React và Flutter](UI-COMPARISON.md) và [báo cáo tích hợp giai đoạn 2](../REACT_CAPACITOR_MIGRATION.md).
- [Audit API](../DINEFLOW_API_AUDIT.md) và [hợp đồng API Flutter](../../backend/README.md)
- [Flutter Web trên Chrome và build Android](../../mobile/README.md)
- [Laravel và CORS](../../backend/README.md)
- [Firebase checklist](05-firebase-checklist.md)
- [Firebase Test Lab Spark](07-android-test-lab.md)
- [API và luồng E‑Menu, bàn, báo giá](08-table-order-flow.md)
- [Kế hoạch KDS, realtime và thông báo](09-kds-realtime-plan.md)

Khi có email thử đã xác minh, chạy `dineflow:check-firebase-staff` để kiểm tra token và quyền trên SQLite trong RAM. Sau đó gán UID thử vào database phát triển và kiểm tra màn hình Phục vụ trên Chrome theo checklist. Các tài liệu và mã đang ở local.

Kiểm tra qua ADC đối với UID staff được cung cấp trong đợt đối chiếu giao diện. Firebase tìm thấy tài khoản đang bật, email chưa xác minh. SQLite demo chưa có chi nhánh `b-q1` và chưa có ánh xạ cho UID. Chưa đủ điều kiện kiểm thử `/api/v1/auth/me` trả 200 cho tài khoản này.
## Cập nhật trải nghiệm bàn và QR · 15/11/2026

- 37 route Laravel. Staff/Admin mở QR cho phiên hiện tại, khách mở E‑Menu đúng bàn bằng QR, Cashier xem đơn đã phục vụ và xác nhận tiền mặt. Đóng bàn kiểm tra các đơn đã hoàn tất thanh toán hoặc hủy.
- Kiểm thử SQLite riêng đã đi qua Chrome đặt đơn từ QR và HTTP Staff → Kitchen → Staff → Cashier → Staff đóng bàn. Firebase là test double với năm role. MySQL phát triển được kiểm tra chỉ đọc cho ca Staff.
- PASS bản cuối `dart analyze`, 14 test Flutter, 37 test Laravel / 437 assertions, Web JavaScript build và APK debug. Chrome đối chiếu đăng nhập/E‑Menu của cả hai app ở 390×844 và 1440×900. Android E2E và Google Sign-In native chưa được nghiệm thu.
- Firebase UID Staff đã xác minh email. Profile Laravel active ở `demo-q1`, `b-q1` chưa tồn tại. Đăng nhập và thao tác bằng Firebase thật theo vai trò vẫn chờ nghiệm thu.
- MySQL loopback `dineflow_v2` đã nhận migration `000004` tồn đọng sau khi sao lưu cục bộ. Đối chiếu số dòng trước/sau pass, gồm đơn và phiên đang mở.
- [Báo cáo UX và kiểm thử](../DINEFLOW_UX_REDESIGN_REPORT.md) · [Chạy trong VS Code](../../mobile/README.md#chạy-trong-vs-code)

## Điều hướng đăng nhập đa vai trò · 16/11/2026

- Flutter dùng lựa chọn trên màn đăng nhập email hoặc Google sau khi đối chiếu quyền trong Laravel. Khi thiếu quyền hoặc chi nhánh cho workspace đã chọn, ứng dụng hiện thông báo và các lựa chọn hợp lệ. React đối chiếu hồ sơ Firestore cho cả hai cách đăng nhập và khôi phục workspace đã chọn theo UID.
- Tài khoản review có vai trò chính Admin trên MySQL cục bộ đã được bổ sung năm vai trò còn lại và gán `demo-q1`. Laravel trả `200` trên `/api/v1/auth/me` cho cả sáu vai trò với Firebase mô phỏng và trả `403` khi Kitchen gọi API Admin. Chưa nghiệm thu việc đăng nhập bằng email này trên Firebase thật.
- `dart analyze --fatal-infos` sạch. PASS 19 test Flutter, 40 test Laravel với 507 assertions và 7 test React. Flutter Web JavaScript và React build thành công.
- [Báo cáo điều hướng và kiểm thử đa vai trò](../DINEFLOW_MULTI_ROLE_REPORT.md).

## Firebase và LIVE ORDER QUEUE · 20/11/2026

- Nhánh `codex/firebase-approval-ux`. LIVE ORDER QUEUE là P0, dùng orders và table sessions hiện có. Staff/Admin nhận đơn sẽ cấp số theo chi nhánh/ngày Việt Nam trong transaction. Hẹn giờ chế biến giữ số theo ngày phục vụ và chỉ xuất hiện trong queue/KDS khi đến giờ.
- Customer thấy số, vị trí thực tế, ETA theo lịch sử chi nhánh và giờ cập nhật. Màn hình poll 10 giây. Staff có tab queue, Kitchen thấy số phiếu. Counter và unique index giữ số không trùng và không tái dùng khi hủy. Đơn cũ có số null và còn chế biến vẫn được tính trong backlog.
- FCM có đăng ký token theo đúng capability của đơn, token được mã hóa, sự kiện/delivery có khóa chống trùng. Timeout gửi được giữ trạng thái unknown để kiểm tra thủ công. Push tới thiết bị thật chờ VAPID/APNs và cấu hình Console.
- Đăng ký Customer dùng ngay sau xác minh email. Đăng ký nhân sự cần Admin duyệt role/branch. Tài khoản review hiện có vẫn đủ sáu quyền ở `demo-q1`. ADC xác nhận email verified, Firebase đang bật và UID khớp Laravel.
- Hai migration mới đã chạy trên MySQL loopback sau khi sao lưu vào thư mục private được Git ignore. So sánh bản ghi cũ của 13 bảng nghiệp vụ trước/sau trùng khớp.
- PASS Laravel 55 test / 639 assertions, gồm unit ETA, API queue, hẹn giờ, quyền, duyệt và App Check. Test đồng thời dùng 7 tiến trình nhận 6 đơn trên SQLite file riêng, có request nhận lặp, cấp đúng sáu số. Ca mất phản hồi nhận đơn khi bếp đã bắt đầu trả trạng thái hiện hành và giữ nguyên số. MySQL concurrency chưa chạy.
- PASS `flutter analyze --no-pub`, 21 test Flutter, Web JavaScript build và Android debug APK ở lượt cuối. Có test lưu và khôi phục tham chiếu đơn theo identity, cập nhật liên tiếp và chống lưu trùng. Android E2E/Google Sign-In native vẫn BLOCKED, iOS cần macOS và app config.
- SDK Analytics/Crashlytics/Performance/Remote Config/App Check đã nối vào Flutter với cờ bật riêng. App Check backend mặc định off, có monitor và enforce để nghiệm thu. Các Dashboard/attestation thật còn chờ Console. In-App Messaging chờ use case, App Distribution/A/B Testing ở bước chuẩn bị.
- Phần menu điện thoại dùng list card gọn, role chooser có mô tả và menu đổi workspace rõ hơn trên desktop. Đợt dọn React/JavaScript được thực hiện sau theo yêu cầu.
- [Báo cáo Firebase và hướng dẫn Console](../firebase-integration-audit.md).
