# DineFlow Mobile

Ngày 28/11/2026 thêm **Admin → Quản lý nhân sự → Phân quyền làm việc**: tích Phục vụ/Bếp theo chi nhánh cho cùng một tài khoản, cuối ca bỏ tích để thu hồi. Nhân viên đổi workspace không cần đăng xuất; app kiểm tra quyền mỗi 15 giây và khi quay lại từ nền. Xem [hướng dẫn và kiểm thử quyền hỗ trợ](../docs/STAFF_SUPPORT_WORKSPACES_2026-11-28.md).

Ngày 27/11/2026 bổ sung **Bếp → biểu tượng thực đơn → Món đang bán / tạm hết**, **Khách → biểu tượng lịch sử → Lịch sử đơn của tôi** và **Manager → tổng quan, bàn, đơn, tình trạng món, yêu cầu khách, báo cáo doanh thu theo chi nhánh**. Chi tiết API, đối chiếu web nhóm và kết quả tài khoản ở [báo cáo tích hợp](../docs/DINEFLOW_WEB_PARITY_2026-11-27.md).

Manager được Admin gán quyền và chi nhánh trong quản lý nhân sự. Chạy `php artisan migrate` trong backend để giữ grant cũ khi nâng cấp. Đăng nhập chọn Quản lý; app chỉ mở các chi nhánh được cấp cho vai trò này.

Flutter Web và Android với scaffold iOS. Giao diện có tiếng Việt và tiếng Anh. E‑Menu dùng nền sáng từ React và KDS có giao diện tối riêng.

LIVE ORDER QUEUE và đăng ký nhân sự đã nối Laravel. Khách mở biểu tượng Theo dõi đơn để xem số, vị trí, ETA và các đơn đã lưu trên thiết bị. Staff xem tab Hàng đợi trực tiếp, Admin xem mục Duyệt nhân sự. [Cấu hình Firebase và nghiệm thu push](../docs/firebase-integration-audit.md).

## Chạy trong VS Code

Mở thư mục gốc `DineFlow` bằng **File → Open Folder**. Bật MySQL trong XAMPP nếu dịch vụ đang dừng. Mở hai terminal PowerShell bằng **Terminal → New Terminal** và giữ cả hai chạy.

Terminal 1 tại thư mục gốc

```powershell
Set-Location backend
$env:DINEFLOW_WEB_ORIGINS='http://localhost:7357'
php -d extension=sodium -S localhost:8000 -t public public/index.php
```

Laravel dùng `backend/.env` của máy. Nếu cần kiểm tra trạng thái schema, chạy `php -d extension=sodium artisan migrate:status` từ `backend`. QR cần `APP_KEY` ổn định. Khi thiết lập một bản development có `APP_KEY` trống, chạy `php -d extension=sodium artisan key:generate` một lần.

Terminal 2 tại thư mục gốc

```powershell
Set-Location mobile
flutter pub get
flutter gen-l10n
flutter run -d chrome --web-hostname=localhost --web-port=7357 --dart-define-from-file=web-config.local.json
```

Tệp cục bộ `mobile/web-config.local.json` dùng cấu hình Firebase Web đã có và `DINEFLOW_API_URL=http://localhost:8000/api/v1`. Mở Chrome tại [Flutter Web](http://localhost:7357). Bấm `r` trong terminal Flutter để hot reload hoặc `q` để dừng. Đăng nhập tài khoản nhiều vai trò để thấy **Chọn vai trò làm việc** rồi đổi vai trò trong biểu tượng lưới trên AppBar. Để so với React, mở terminal thứ ba tại root và chạy `npm.cmd --prefix frontend run dev -- --host localhost`.

Trong Flutter, Staff chọn bàn → Mở bàn → QR phiên bàn. Thử trên cùng máy bằng **Sao chép liên kết bàn** rồi mở tab khác. Để quét từ điện thoại, host Flutter Web và API tại URL HTTPS mà điện thoại truy cập được. Bản native cần `--dart-define=DINEFLOW_ORDER_WEB_URL=…` trỏ đến Flutter Web để tạo link.

## Flutter Web trên Chrome

Chạy Laravel ở cổng 8000 theo [hướng dẫn backend](../backend/README.md). Trong terminal Laravel đặt `$env:DINEFLOW_WEB_ORIGINS='http://localhost:7357'` trước khi khởi động. Giữ đúng hostname và port để CORS khớp.

Từ thư mục `mobile`, dùng `web-config.local.json` hiện có. Nếu thiết lập lần đầu, sao chép `web-config.example.json` sang tên đó và điền các trường Firebase từ Web App **DineFlow-Web** theo [Firebase checklist](../docs/rebuild/05-firebase-checklist.md). Tệp cục bộ được Git ignore.

```powershell
flutter pub get
flutter run -d chrome --web-hostname=localhost --web-port=7357 --dart-define-from-file=web-config.local.json
flutter build web --dart-define-from-file=web-config.local.json
```

Để mở bản đã build mà không chạy lại compiler, chạy `php -S localhost:7357 -t build/web` từ `mobile`, rồi mở `http://localhost:7357` trên Chrome.

Với Web và Laravel đang chạy trên database demo, từ root chạy `node mobile/test/chrome_smoke.mjs` để kiểm tra lối vào khách, danh sách và chi tiết món của `demo-q1` trên Chrome headless. Test tạo profile riêng trong `.rebuild-check`. Có thể đặt `DINEFLOW_SMOKE_WINDOW='390,844'` để kiểm tra viewport nhỏ hoặc `CHROME_EXECUTABLE` nếu Chrome cài ở đường dẫn khác.

Google trên Chrome mở popup Firebase; Android dùng Google Sign-In native. `DINEFLOW_LOCAL_WEB_API=true` cho phép bản Web cục bộ gọi HTTP loopback. Bản phát hành dùng URL HTTPS. Dùng từng lệnh Flutter một trên máy 8 GB. Nếu Windows lỗi font subsetting hoặc analyzer vì đường dẫn có dấu, dùng `subst` như phần Android bên dưới rồi chạy lệnh Web trong ổ ánh xạ.

## Kiểm tra Flutter và build APK

Từ root DineFlow:

```powershell
Set-Location mobile
flutter pub get
flutter gen-l10n
dart analyze
flutter test
flutter build apk --debug "--dart-define=DINEFLOW_API_URL=https://dineflow-dev.example/api/v1"
```

Thay `https://dineflow-dev.example/api/v1` bằng URL HTTPS của backend phát triển. Các nút xác thực phụ thuộc cấu hình Android của project Firebase. Xem [Firebase checklist](../docs/rebuild/05-firebase-checklist.md). Nếu API thiếu cấu hình hoặc không kết nối được, app hiển thị trạng thái tương ứng.

Nếu Flutter hoặc Gradle gặp lỗi đường dẫn có dấu trên Windows, mở PowerShell tại root DineFlow và dùng ổ trống tạm. Ví dụ:

```powershell
subst R: (Get-Location).Path
Push-Location R:\mobile
try {
    flutter analyze
    flutter build apk --debug
} finally {
    Pop-Location
    subst R: /d
}
```

SDK Android cần Platform 36, Platform 34 và NDK 28.2.13676358 cho bản Flutter và plugin đã kiểm tra. [Cài NDK trong Android Studio](https://developer.android.com/studio/projects/install-ndk)

APK nằm trong `build/app/outputs/flutter-apk/`. Khi có môi trường Android từ xa, làm theo [hướng dẫn Firebase Test Lab](../docs/rebuild/07-android-test-lab.md). Luồng nghiệp vụ từ xa cần API thử nghiệm HTTPS có thể truy cập từ thiết bị đó.

Nếu Gradle thiếu bộ nhớ hoặc lỗi đọc đường dẫn sau khi đổi ổ ánh xạ, từ `mobile/android` trên ổ ánh xạ có thể chạy bản debug qua Gradle trực tiếp:

```powershell
$dineflowDefine = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes('DINEFLOW_API_URL=https://dineflow-dev.example/api/v1'))
.\gradlew.bat :app:assembleDebug "-Ptarget=lib/main.dart" "-Pdart-defines=$dineflowDefine" "-Dorg.gradle.jvmargs=-Xmx2g -XX:MaxMetaspaceSize=1g" --max-workers=2
```

Khi gọi Gradle trực tiếp, lấy APK mới tại `build/app/outputs/apk/debug/app-debug.apk` trong thư mục mobile. Thư mục `outputs/flutter-apk` có thể còn bản cũ từ lần chạy Flutter CLI trước.

Màn vận hành dùng role và chi nhánh từ Laravel. Dùng tài khoản Firebase thử có email đã xác minh và hồ sơ Laravel phù hợp theo [checklist](../docs/rebuild/05-firebase-checklist.md). Xem [bàn giao tích hợp Flutter](../docs/DINEFLOW_FLUTTER_INTEGRATION_REPORT.md) để biết màn hình, API và các ca nghiệm thu.
