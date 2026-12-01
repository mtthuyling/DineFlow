# DineFlow · Điều kiện phát hành

Bản nghiệm thu ngày 21/11/2026 chạy trên máy phát triển. API, ảnh, giỏ, KDS, hàng đợi và thanh toán dùng dữ liệu Laravel. Tài khoản ngân hàng demo phục vụ thử giao diện. Chỉ số kiểm thử và trạng thái từng nền tảng có trong [biên bản QA](../testing/UI_UX_ACCEPTANCE.md).

## Chạy và kiểm tra cục bộ

Mở thư mục DineFlow trong VS Code và khởi động MySQL XAMPP hiện có. Terminal thứ nhất chạy Laravel với cấu hình ADC, APP_KEY và database phát triển đã thiết lập.

```powershell
cd backend
php -d extension=sodium -S localhost:8000 -t public public/index.php
```

Terminal thứ hai chạy Flutter từ thư mục gốc. Cấu hình Web riêng của máy dùng Firebase project hiện hữu và API localhost. Git bỏ qua file này.

```powershell
cd mobile
flutter run -d chrome --web-hostname localhost --web-port 7357 --dart-define-from-file=web-config.local.json
```

Nếu hai cổng đã được dùng bởi bản vừa kiểm thử, mở [DineFlow cục bộ](http://localhost:7357) để xem bản build. Muốn hot reload, dừng đúng tiến trình đang phục vụ **cổng 7357** của lần chạy trước, rồi dùng lệnh Flutter trên. Hướng dẫn ánh xạ tạm đường dẫn Windows có dấu có trong [README Flutter](../../mobile/README.md).

Đăng nhập bằng tài khoản quản trị thử hiện hữu. Chọn workspace, chọn chi nhánh **DineFlow Demo — Quận 1**, vào **Bàn**, mở mã QR cố định và bấm **In QR của bàn** để mở hộp thoại in trên Web. Nhân viên mở phiên trước khi duyệt khách. Mở đường dẫn QR trong cửa sổ Chrome khác để thử tài khoản khách. Vào **Đơn của bàn** sau khi gọi món. Nhận đơn trong **Staff → Đơn hàng** để cấp số thứ tự. Chỉ dùng tiền và giao dịch giả lập với cấu hình demo.

## APK trên Windows

Cache đầu ra Gradle có thể chứa đường dẫn tuyệt đối từ ổ ánh xạ trước đó. Với workspace này, build thành công khi thư mục được ánh xạ lại thành `X:` trước khi chạy Flutter. Chạy từ root DineFlow khi `X:` đang trống.

```powershell
if (Test-Path 'X:\') { throw 'X: đang được sử dụng. Kiểm tra lệnh subst trước.' }
subst X: (Get-Location).Path
if ($LASTEXITCODE -ne 0) { throw 'Không ánh xạ được X:' }
Push-Location X:\mobile
try {
    flutter build apk --debug --no-pub --dart-define=DINEFLOW_API_URL=http://10.0.2.2:8000/api/v1
    if ($LASTEXITCODE -ne 0) { throw 'APK build thất bại' }
} finally {
    Pop-Location
    subst X: /D
}
```

APK debug dùng địa chỉ máy chủ dành cho Android emulator. Nghiệm thu bằng thiết bị từ xa cần build với URL staging HTTPS.

## Phân tách triển khai

- Mỗi nhà hàng có database, DB user, khóa app và hostname riêng. Reverse proxy chỉ chuyển đúng hostname vào đúng backend. Dùng HTTPS và giới hạn CORS theo frontend của từng môi trường. Giữ `APP_DEBUG=false` ở staging và production.
- Sao lưu database và APP_KEY theo quy trình bí mật trước mỗi nâng cấp. APP_KEY dùng cho chữ ký QR và mã hóa dữ liệu Laravel. Thay khóa cần kế hoạch phát lại QR và xử lý token đã mã hóa.
- Local đã tạo bản sao SQL trong vùng private bị Git bỏ qua trước khi thêm quyền phiên bàn và thanh toán. Đã so đối các bảng người dùng và đơn. Cần diễn tập phục hồi trên database độc lập, kiểm tra hóa đơn, lịch sử và chữ ký QR sau restore.
- Đưa backend và client mới lên staging cùng nhau, giữ bản phát hành trước. Nếu có lỗi khi ngừng nhận đơn, bảo toàn dữ liệu phát sinh, giữ bảng mới và triển khai bản vá tương thích. Không chạy `migrate:fresh` hoặc rollback xóa bảng giao dịch. Việc quay về xác thực QR ẩn danh cũ cần khóa đường gọi món đó.
- Mở worker Laravel Scheduler ở môi trường đã cấu hình push. Lịch lấy sự kiện mỗi 10 giây. Kiểm tra bản ghi gửi chưa rõ kết quả trước khi xử lý lại. Google Play/App Store, chứng thư iOS, APK ký phát hành và hostname thật cần chủ hệ thống cấu hình.

## Các điều kiện còn mở

| Trạng thái | Điều kiện và bằng chứng cần thu |
|---|---|
| BLOCKED | Đăng nhập Firebase bằng khách và nhân viên thử đã xác minh qua Chrome đến HTTP 200 trên /auth/me. Cần đăng nhập tương tác, kiểm tra UID ở Laravel mà không đưa token vào tài liệu. |
| BLOCKED | Push đến thiết bị thật, Google Sign-In native và E2E Android cần thiết bị từ xa truy cập staging HTTPS. Chưa khởi chạy Firebase Test Lab. iOS cần máy macOS, chứng thư, APNs. |
| BLOCKED | Thanh toán tiền thật cần nhà hàng cung cấp tài khoản nhận tiền, quy trình đối soát và môi trường thử của ngân hàng. Bản này hỗ trợ xác minh thủ công, chưa tích hợp webhook và chưa thử chuyển tiền. |
| NOT TESTED | Tải giờ cao điểm trên MySQL, nhiều thiết bị dùng cùng địa chỉ IP, mất mạng dài, độ trễ push, cảnh báo khi API hoặc Scheduler ngừng, truy vết và phục hồi sau sự cố. Kiểm tra giới hạn request theo Wi-Fi nhà hàng trước khi mở rộng. |
| NOT TESTED | Hai nhà hàng chạy trên hai deployment staging, cấu hình domain, thiết bị quét QR in thật, hỗ trợ trình đọc màn hình và thử với người sử dụng mới. |
| Cần chủ vận hành | Chốt đầu mối hỗ trợ, chính sách quyền riêng tư, điều khoản khách hàng, thời hạn giữ và xóa dữ liệu, thủ tục khóa tài khoản, ngân sách và báo động vận hành. Các chính sách chưa được công bố. |

## Firebase

Dùng project `dineflow-676d8`. Trong Firebase Console chọn **Authentication → Sign-in method** để kiểm tra Email/Password và Google. Với tài khoản Email/Password, gửi thư xác minh trong app và mở liên kết từ hộp thư thử. Đăng ký Staff/Kitchen trong app và duyệt đúng chi nhánh bằng Admin cục bộ.

Để nghiệm thu push Web, mở **Project settings → Cloud Messaging → Web Push certificates**, dùng public VAPID key của project trong cấu hình local, tạo service worker bằng `mobile/tool/configure_web_push.ps1`, build lại Web, cho phép thông báo từ Chrome, bật cờ push tại client và backend ở môi trường thử. Theo dõi cùng một đơn từ gần đến lượt tới sẵn sàng. Kiểm tra số lần hiển thị và trạng thái delivery. [Hướng dẫn FCM Flutter](https://firebase.google.com/docs/cloud-messaging/flutter/get-started)

App Check cần đăng ký đúng từng app trong Console, dùng ID allowlist cho Laravel và chạy monitor trước enforcement. Với Analytics, Performance, Crashlytics và Remote Config, đối chiếu từng sự kiện hoặc trace trên đúng nền tảng trước khi bật thu thập. Xem [kiểm toán dịch vụ và hạn mức](../firebase-integration-audit.md) và [quy trình Firebase Test Lab](../rebuild/07-android-test-lab.md).

Trên Spark, Test Lab có tối đa 10 lượt thiết bị ảo và 5 lượt thiết bị vật lý mỗi ngày cho project. Chủ dự án cần mở **Project settings → Usage and billing** kiểm tra gói hiện tại và quota còn lại trước khi tạo lần chạy. Đợt nghiệm thu này chưa gửi APK tới Test Lab. [Hạn mức Test Lab](https://firebase.google.com/docs/test-lab/usage-quotas-pricing) · [Bảng giá Firebase](https://firebase.google.com/pricing)
