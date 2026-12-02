> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Kiểm toán Firebase và LIVE ORDER QUEUE

## Phạm vi ngày 21/11/2026

Flutter có **7 dịch vụ Firebase ở mức mã nguồn**, ngoài SDK Core. Authentication xác minh danh tính. FCM, Analytics, Crashlytics, Performance, Remote Config và App Check dùng cờ cấu hình theo môi trường.

Laravel kiểm tra trạng thái người dùng, bốn vai trò nội bộ Staff/Kitchen/Manager/Admin và grant theo chi nhánh. Manager được tách riêng ngày 27/11/2026; xem [kết quả kiểm thử hiện hành](DINEFLOW_WEB_PARITY_2026-11-27.md). Customer dùng quyền thành viên ở từng phiên bàn. Bảng sáu vai trò trong phần ghi nhận ngày trước chỉ mô tả dữ liệu cũ. Outbox FCM đã thử qua biên giả lập. Việc xác nhận nhận push thật, dữ liệu telemetry trên Console, ID token đã xác minh email trả 200 trên bản hiện hành và Google Sign-In native đang chờ nghiệm thu. Lịch sử đã kiểm tra ADC và ID token thật của tài khoản chưa xác minh email có trong [checklist](rebuild/05-firebase-checklist.md).

Chưa chạy đợt phân phối bản thử, thử nghiệm A/B hoặc chiến dịch In-App Messaging. Điều kiện sử dụng thực tế và trạng thái từng nền tảng có trong [biên bản nghiệm thu](testing/UI_UX_ACCEPTANCE.md).

Ngày 20/11/2026. Nhánh `codex/firebase-approval-ux`, kế thừa working tree đang phát triển. Project đã xác minh qua Firebase Management API là `dineflow-676d8`, Web App `DineFlow-Web`. API kiểm tra billing trả 403 với ADC hiện có, cần kiểm tra gói thực tế trong Console.

## Phạm vi và nguồn dữ liệu

Đã quét dependency, cấu hình nền tảng, các module Flutter, Laravel, migrations, routes, kiểm thử và tài liệu. Các điểm tích hợp chính đã đối chiếu gồm Firebase Auth, ADC/Kreait, các lớp API Dio, activeRole, table sessions, báo giá, idempotency, chuyển trạng thái đơn, KDS và trang quản trị. Code React cũ còn dùng Firestore cho quyền và localStorage/BroadcastChannel cho dữ liệu demo. Việc dọn React/JavaScript được đưa vào đợt sau theo yêu cầu.

Firebase xác minh danh tính. Laravel giữ quyền, chi nhánh, nghiệp vụ, đơn và hàng đợi. Số thứ tự được bổ sung vào đơn hiện có. Tài khoản review cục bộ có vai trò chính Admin và các workspace Staff, Kitchen tại chi nhánh `demo-q1`.

## Đánh giá thành phần

| Thành phần hiện tại | Chức năng | Firebase tương ứng | Quyết định | Lý do và rủi ro | Miễn phí và billing |
| --- | --- | --- | --- | --- | --- |
| Firebase Auth + Kreait | Email/Google, xác minh token, refresh/revocation | Authentication | Giữ | Một nguồn danh tính, Laravel kiểm tra UID và email đã xác minh | Email/Google có trên Spark, SMS có phí |
| SQL users/user_roles/user_branches | Quyền và phạm vi workspace | Custom claims | Giữ SQL | Thay bằng claims sẽ thêm đồng bộ và độ trễ thu hồi quyền | Quyền SQL dùng backend hiện có |
| Laravel quotes/orders/table sessions | Giá, QR bàn, chống đơn trùng, phục vụ, thanh toán | Firestore/Functions | Giữ | Giao dịch và lịch sử đang hoạt động | Functions cần Blaze, database Firebase thêm quota |
| Các request REST và thao tác làm mới | Cập nhật trạng thái đơn | FCM | Giữ REST, bổ sung FCM | Push chỉ báo hiệu, kết quả chuẩn đọc lại từ Laravel | FCM miễn phí, backend có chi phí vận hành riêng |
| Chưa có analytics Flutter | Đo lượt mở menu, workspace và đặt đơn | Analytics | Thêm có cờ bật | Event chỉ chứa nghiệp vụ, vai trò, biến thể layout | Miễn phí, export BigQuery có quota riêng |
| Flutter framework error handler | Báo lỗi ứng dụng native | Crashlytics | Bổ sung | Chỉ gửi tên loại lỗi và stack, logging Laravel vẫn có chức năng riêng | Mobile miễn phí, Web Crashlytics có cơ chế billing riêng và không dùng trong đợt này |
| Dio REST | Đo thời gian API | Performance Monitoring | Bổ sung | Trace gồm method/status, tránh URL và body chứa dữ liệu | Miễn phí |
| Layout menu cố định | Đổi list/grid trên điện thoại | Remote Config | Bổ sung | Giá, quyền và nghiệp vụ vẫn ở Laravel | Spark tối đa 100.000 fetch/ngày/project, Blaze có giá vượt quota |
| Chưa có app attestation | Kiểm tra client gọi REST API | App Check | Bổ sung, mặc định off | Backend có off/monitor/enforce và danh sách app ID hợp lệ | Dịch vụ miễn phí, provider có hạn mức |
| Chưa có chiến dịch quảng bá trong app | Thông điệp chiến dịch | In-App Messaging | Chờ | Chưa có use case cần popup chiến dịch, Web không được Flutter SDK hỗ trợ | Miễn phí |
| APK cục bộ | Phân phối bản thử | App Distribution | Hướng dẫn Console | Dịch vụ phân phối, không cần SDK runtime | Miễn phí, Automated Tester là tính năng riêng cần rà soát billing |
| Chưa có thí nghiệm | Đánh giá list/grid | A/B Testing + Remote Config | Chuẩn bị parameter và event | Cần dữ liệu đo trước khi chạy thử nghiệm | A/B Testing miễn phí, Remote Config có quota |
| React demo và quyền Firestore | Bản tham chiếu cũ | Laravel API | Dọn sau | Chưa chuyển hoặc xóa dữ liệu cũ | React hiện còn luồng quyền riêng |

Các điều kiện về gói và quota được đối chiếu ngày kiểm toán. [Firebase Pricing](https://firebase.google.com/pricing).

App Check dùng Play Integrity trên Android, App Attest/DeviceCheck trên iOS, reCAPTCHA Enterprise trên Web. Play Integrity có hạn mức chuẩn 10.000 lần/ngày, reCAPTCHA Enterprise có 10.000 assessment miễn phí/tháng và mức phí vượt hạn mức. [App Check](https://firebase.google.com/docs/app-check).

## Nền tảng và trạng thái tích hợp

| Dịch vụ | Android | iOS | Web | Kết quả trong đợt này |
| --- | --- | --- | --- | --- |
| Authentication | Có cấu hình | Scaffold, thiếu plist | Có cấu hình | Giữ xác minh Laravel và các test phiên/quyền |
| FCM | SDK và permission | Cần APNs/capabilities | Cần VAPID và service worker | Có đăng ký theo từng đơn, outbox và sender, chưa nhận push thật |
| Analytics | SDK | SDK | SDK | Event `workspace_open`, `menu_open`, `order_placed`, chờ DebugView |
| Crashlytics | SDK/Gradle plugin | SDK, còn thiết lập Xcode | Không gọi SDK native | Chờ thiết bị native và báo cáo crash thật |
| Performance | SDK/custom trace | SDK/custom trace | SDK/custom trace | Trace `rest_api` nối Dio, chờ kiểm tra Console |
| Remote Config | SDK | SDK | SDK | Default `menu_layout=list`, fetch interval 12 giờ, chờ publish parameter |
| App Check | Play Integrity | App Attest fallback | reCAPTCHA Enterprise | Client header + backend kiểm tra, test monitor/enforce qua double |
| In-App Messaging | SDK có hỗ trợ | SDK có hỗ trợ | Flutter SDK không hỗ trợ | Chưa cài |
| App Distribution | Phân phối APK | Cần build/signing trên macOS | Không phân phối Flutter Web | Có hướng dẫn, chưa upload |
| A/B Testing | Hỗ trợ | Hỗ trợ | Không có A/B Testing SDK tương ứng | Có layout/event cho thí nghiệm native sau này |

Ma trận nền tảng được đối chiếu với tài liệu FlutterFire và package của Firebase. [Flutter setup](https://firebase.google.com/docs/flutter/setup), [A/B Testing](https://firebase.google.com/docs/ab-testing).

Các SDK mới được cài qua pub, giữ `firebase_core 5.1.0` và `firebase_auth 7.0.1`. Messaging khóa `17.0.1`. Laravel HTTP v1 dùng registration token, hai lời gọi SDK bị deprecated có chú thích tương thích riêng theo luồng token được Firebase hướng dẫn. [Flutter FCM](https://firebase.google.com/docs/cloud-messaging/flutter/get-started).

Các dịch vụ bổ trợ mặc định chưa bật thu thập. Dùng các cờ trong `mobile/web-config.example.json` khi đã hoàn tất Console và muốn nghiệm thu dịch vụ tương ứng. Android/iOS có default collection false, cờ Dart bật lại từng dịch vụ. Cấu hình cục bộ hiện có được tái sử dụng.

## LIVE ORDER QUEUE — P0

### Cấp số và thứ tự

- Staff/Admin chấp nhận đơn qua endpoint receive hiện có. Transaction khóa chi nhánh trước đơn, tăng counter khóa chính `branch_id, business_day`. Unique index trên `orders(branch_id, queue_day, queue_number)` là lớp bảo vệ cuối.
- Ngày kinh doanh dùng `Asia/Ho_Chi_Minh`, mặc định ranh giới 00:00. Chưa có cấu hình ngày kinh doanh lệch giờ trong source. Một counter mới cho mỗi ngày, số đã cấp giữ nguyên khi hủy. ULID của đơn giữ nguyên.
- Đơn đặt trước dùng `scheduled_for` trên thao tác receive. Số được giữ theo ngày dự kiến phục vụ, trường `queue_available_at` quyết định khi nào xuất hiện trong hàng đợi/bếp. Staff có thao tác hẹn giờ bằng date/time picker, nhập giờ Việt Nam.
- Hàng đợi gồm `received/preparing` đã đến giờ, sắp theo thời điểm bắt đầu phục vụ, rồi ngày/số/ID khi trùng thời điểm. Đơn canceled, ready, serving, served, paid và đơn chưa nhận được loại khỏi số đơn phía trước. Nguồn hiện tại chưa có ưu tiên VIP hoặc trọng số chế biến.
- Đơn cũ có metadata queue null vẫn đọc được. Đơn cũ còn chế biến được tính trong backlog theo thời điểm tạo. Migration để trống số của đơn cũ vì chưa có lịch sử nhận đơn đáng tin cậy.
- Đơn đã vào queue và còn chờ/chế biến/sẵn sàng được tiếp tục đọc bằng capability của phiên bàn cũ nếu phiên hết hạn trước giờ hẹn. Request tạo đơn/báo giá và truy cập receipt cũ đã thanh toán vẫn chịu kiểm tra phiên hiện hành.

### ETA và màn hình

`orders_ahead` được Laravel tìm từ tập đơn còn chờ thực tế trong cùng chi nhánh, kể cả tồn từ hôm trước. ETA lấy tối đa 50 mẫu hoàn thành trong 7 ngày, lọc thời lượng không hợp lệ và quá 4 giờ. Dùng median thời gian từ lúc vào phục vụ đến ready cùng median khoảng cách giữa các lần hoàn thành. Khoảng nghỉ quá 1 giờ được bỏ khỏi mẫu throughput. Từ 3 mẫu hợp lệ mới có ETA. Đây là ước tính theo chi nhánh, chưa phân loại độ khó từng món hoặc số line bếp.

Customer xem mã đơn, số/ngày, trạng thái, số đơn phía trước, ETA, giờ cập nhật Việt Nam và thông báo gần lượt/ready trong màn hình theo dõi. Poll mỗi 10 giây khi mở màn hình. Staff có tab hàng đợi riêng cùng các thao tác đơn hiện có. Kitchen và Staff đều thấy số trên phiếu.

### Push và chống trùng

`order_queue_events` lưu sự kiện duy nhất theo order/type cho `near_turn` khi còn tối đa 2 đơn phía trước và `ready` khi mọi món hoàn thành. Khách đăng ký token cho đơn bằng đúng capability phiên bàn, token được mã hóa trong database.

`order_push_deliveries` có unique event/subscription. Worker claim trước khi gọi FCM, kiểm tra lại sự kiện còn phù hợp và dùng notification tag/collapse key. Kết quả không xác định do timeout được giữ `unknown`, không tự gửi lại. Cách này ưu tiên tránh push trùng, cần kiểm tra thủ công các lần gửi không xác định. FCM chưa cung cấp bằng chứng exactly-once đến thiết bị qua luồng này.

Lệnh `php artisan schedule:work` chạy sender mỗi 10 giây khi đã bật `DINEFLOW_PUSH_ENABLED` trong backend. Có thể chạy một lượt bằng `php artisan dineflow:deliver-queue-notifications`. Nếu FCM tắt, sự kiện vẫn được lưu. Laravel và REST tiếp tục phục vụ theo dõi.

## Đăng ký và duyệt nhân sự

Đăng ký Firebase xong cần xác minh email. Trong màn hình tài khoản chọn Đăng ký workspace. Customer kích hoạt ngay qua `POST /auth/register`. Staff/Kitchen gửi yêu cầu kèm chi nhánh và chờ Admin duyệt. Manager do Admin gán trong quản lý nhân sự. Admin xem mục Duyệt nhân sự và duyệt/từ chối có xác nhận. Mỗi user chỉ có một yêu cầu pending, gửi lại cùng nội dung dùng lại yêu cầu. Các lần gửi sau khi bị từ chối giữ lịch sử riêng.

Backend khóa user/request khi xét duyệt, lưu người và thời gian duyệt, chỉ thêm role/branch đã yêu cầu. Endpoint đăng ký không nhận Admin. Theo contract hiện tại, danh sách branch dùng chung giữa các role đã cấp của user. Chuyển workspace vẫn dùng `X-DineFlow-Role` và kiểm tra lại quyền trên từng request.

## Thành phần thay thế và file

Chưa có chức năng cũ nào bị xóa do migration Firebase. Hàng đợi bổ sung vào orders, FCM bổ sung báo hiệu cho REST, các metric bổ sung đo lường. Logging backend và nghiệp vụ Laravel tiếp tục là các thành phần đang sử dụng.

- Backend mới gồm hai migration ngày 20/11, `LiveOrderQueue`, `PreparationEstimate`, `QueuePushDelivery`, `LiveQueueController`, `RegistrationController`, middleware xác minh identity/App Check, API device và hai command thử/gửi push.
- Backend cập nhật `TableOrder`, `BranchOrderController`, routes, provider, cấu hình CORS/Firebase/SQLite, scheduler và test suites.
- Flutter thêm khởi tạo dịch vụ Firebase, interceptor, push helper, đăng ký workspace và duyệt nhân sự. Cập nhật theo dõi đơn, model queue, tab Staff, phiếu bếp, role chooser, menu điện thoại, bản dịch và dependency lock.
- Android thêm plugin Crashlytics, quyền thông báo và default collection false. Gradle giới hạn heap 2 GB và hai worker cho máy 8 GB. iOS thêm default collection false.
- Web có script `mobile/tool/configure_web_push.ps1` tạo service worker từ các trường cấu hình Firebase công khai. File sinh ra được Git ignore.
- File xóa trong đợt này là 0. Cleanup React/JavaScript chờ đợt sau.

## Database và kiểm thử

Hai migration mới đã áp dụng lên MySQL loopback `dineflow_v2` sau khi sao lưu trong `backend/storage/app/private/firebase-queue-before-20261120-123334.json` được Git ignore. Đối chiếu toàn bộ trường cũ của 13 bảng nghiệp vụ trước/sau trùng khớp.

| Kiểm tra cuối đợt | Kết quả |
| --- | --- |
| `php artisan test` | 55 PASS, 639 assertions |
| `flutter analyze --no-pub` | No issues found |
| `flutter test --no-pub` | 21 PASS |
| Flutter Web JavaScript build | PASS |
| Android debug APK build | PASS, native E2E còn BLOCKED |
| Đối chiếu dữ liệu MySQL trước/sau migration | PASS, 13 bảng |
| ADC kiểm tra tài khoản review | Email verified, enabled, UID khớp Laravel |

- Laravel kiểm tra unit ETA, API theo branch/role, cấp/reset số, hủy và backlog, hẹn giờ, trạng thái, đăng ký push, chống gửi trùng, đăng ký/duyệt và App Check. Kết quả tổng cuối đợt ghi trong STATUS.
- Test concurrency khởi động 7 tiến trình HTTP kernel cùng nhận 6 đơn trên SQLite file riêng, trong đó một đơn bị nhận lặp. Số cấp đủ 1–6. SQLite dùng write lock trước read trên PHP cũ để tránh deadlock nâng cấp read lock. Chưa thử concurrency trên MySQL.
- Flutter có widget test 360px kiểm tra vị trí/ETA từ API, poll tới ready, giờ Việt Nam và Staff gửi header đúng khi mở queue. Bộ regression giữ luồng Firebase giả lập, đặt món, idempotency và các workspace.
- Có test lưu, cập nhật liên tiếp, chống trùng tham chiếu đơn, khôi phục sau khi tạo lại container và tách storage theo identity.
- Web JavaScript build và smoke trình duyệt với Laravel/MySQL thật đã tải được thực đơn. Kiểm tra layout 390px cho thấy scroll width khớp viewport. Luồng queue qua widget/API dùng Firebase double.
- Chưa nghiệm thu đăng nhập thật bằng tài khoản review trong đợt này, push tới thiết bị, Analytics DebugView, Remote Config Console, App Check token thật hoặc Crashlytics native. Android E2E/Google Sign-In native vẫn BLOCKED. iOS cần macOS và cấu hình app.

Web build còn cảnh báo Wasm dry run của Google Identity Services, bản JavaScript thành công. APK có cảnh báo KGP từ Firebase Auth/Core và SDK XML, build debug thành công. API URL trong cấu hình build hiện tại là loopback phát triển, kiểm thử thiết bị từ xa cần backend HTTPS truy cập được. SDK Platform 35 được Gradle cài bổ sung trong lượt build có shared_preferences.

## Các bước Firebase Console

1. Mở project `dineflow-676d8`. Trong Usage and billing kiểm tra plan thực tế. Các cờ dịch vụ được bật riêng sau bước cấu hình.
2. Authentication → Sign-in method kiểm tra Email/Password và Google. Settings → Authorized domains có `localhost`. Đăng nhập tài khoản review hiện có.
3. Project settings → Cloud Messaging → Web configuration → Web Push certificates. Dùng public key hiện có hoặc tạo key theo Console. Đặt public key vào `DINEFLOW_FIREBASE_VAPID_KEY` trong cấu hình cục bộ và bật cờ push. Không đưa private key vào Flutter. [Flutter FCM](https://firebase.google.com/docs/cloud-messaging/flutter/get-started).
4. Từ `mobile/` chạy `./tool/configure_web_push.ps1`, rồi build/run lại Web với cấu hình cục bộ. Backend đặt `DINEFLOW_PUSH_ENABLED=true`, khởi động lại server và chạy scheduler. Trong màn hình tracking bấm Nhận thông báo về đơn hàng và cho phép browser permission. Staff nhận/chế biến đơn để kiểm tra gần lượt và ready.
5. Với iOS, đăng ký app đúng bundle ID, đặt plist trong Runner, tải APNs key vào Cloud Messaging, bật Push Notifications và Background Modes/Remote notifications trong Xcode. Android kiểm tra app ID/package và thiết bị có Google Play services.
6. Analytics → Dashboard/DebugView kiểm tra property. Lấy measurement ID từ cấu hình Web App nếu có. Bật `DINEFLOW_ANALYTICS_ENABLED` rồi kiểm tra ba event nêu trên bằng chế độ debug phù hợp nền tảng. [DebugView](https://firebase.google.com/docs/analytics/debugview).
7. Remote Config → tạo parameter String `menu_layout`, default `list`, publish khi muốn áp dụng. Bật cờ Remote Config và kiểm tra layout điện thoại. Fetch được cache 12 giờ, fallback list khi lỗi. [Remote Config Flutter](https://firebase.google.com/docs/remote-config/flutter/get-started).
8. App Check → đăng ký từng app/provider. Đặt site key công khai cho Web và allowlist app IDs trong backend. Bắt đầu với `DINEFLOW_APP_CHECK_MODE=monitor`, xem header `X-DineFlow-AppCheck=valid`. Chỉ cân nhắc enforce khi các client đã nghiệm thu. [Flutter providers](https://firebase.google.com/docs/app-check/flutter/default-providers), [Custom backend verification](https://firebase.google.com/docs/app-check/custom-resource-backend).
9. Crashlytics → hoàn tất thiết lập native và Xcode symbol upload trên macOS khi cần. Bật cờ collection cho bản thử và dùng một crash có kiểm soát trên thiết bị, kiểm tra báo cáo Console. Performance cũng cần bật cờ và xác nhận trace `rest_api`. [Crashlytics Flutter](https://firebase.google.com/docs/crashlytics/get-started?platform=flutter), [Performance Flutter](https://firebase.google.com/docs/perf-mon/flutter/get-started).
10. App Distribution → chọn Android app và APK debug đã build khi được phép phân phối, thêm nhóm tester và release notes trước khi phát hành. Đợt này chỉ chuẩn bị build. [App Distribution](https://firebase.google.com/docs/app-distribution/android/distribute-console).

## Billing và việc còn lại

Chưa xác minh được billing của project qua ADC vì thiếu quyền đọc billing. Hạn mức Firebase và hạn mức nhà cung cấp attestation cần được xem riêng. Việc fetch Remote Config có thể vượt quota khi tăng số cài đặt, trong khi cache 12 giờ giảm các lần fetch lặp. Các dịch vụ Functions/Storage/App Hosting và export dữ liệu cần đánh giá billing trước khi dùng.

SDK của In-App Messaging chờ use case thực tế. A/B Testing chờ Analytics có dữ liệu và nghiệm thu native. Tài liệu React cũ còn được giữ để đối chiếu trong đợt dọn sau.

Tham chiếu các đơn đã theo dõi được lưu trên thiết bị theo UID hoặc phiên khách, để mở lại sau khi tải trang/khởi động ứng dụng. Đây là danh sách trên thiết bị đang sử dụng. Capability phiên bàn được lưu cục bộ cùng mã đơn để Laravel kiểm tra đúng đơn, và không đưa vào log/analytics. Nếu browser chặn hoặc xóa storage thì danh sách cục bộ không được khôi phục. Đơn đã vào queue còn phục vụ được theo dõi khi phiên bàn hết hạn, còn receipt kết thúc vẫn áp dụng contract phiên bàn hiện hành.

Đối chiếu UX dùng danh sách món có ảnh và thao tác thêm gọn trên điện thoại, phiếu đơn có số và trạng thái rõ ràng, chuyển workspace nhìn thấy trên desktop và mục duyệt nhân sự riêng. Đây là thay đổi triển khai theo ưu tiên P0, các màn còn lại tiếp tục trong đợt UX sau. [ShopeeFood](https://shopeefood.vn/), [Uber Eats Orders](https://merchants.ubereats.com/ca/en/academy/orders/), [Danh sách phần mềm FPT](https://fpt.vn/tin-tuc/top-9-phan-mem-quan-ly-nha-hang-mien-phi-hieu-qua-nhat-2025-13298.html).
