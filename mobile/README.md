# DineFlow Mobile

Flutter Web và Android với scaffold iOS. Giao diện mặc định tiếng Việt, có bản dịch tiếng Anh và theo chế độ sáng/tối của hệ thống.

## Flutter Web trên Chrome

Chạy Laravel ở cổng 8000 theo [hướng dẫn backend](../backend/README.md). Trong terminal Laravel đặt `$env:DINEFLOW_WEB_ORIGINS='http://localhost:7357'` trước khi khởi động. Giữ đúng hostname và port để CORS khớp.

Từ thư mục `mobile`, sao chép `web-config.example.json` sang `web-config.json.local` nếu chưa có tệp. Điền các trường Firebase từ Web App **DineFlow-Web** theo [Firebase checklist](../docs/rebuild/05-firebase-checklist.md). Tệp cục bộ được Git ignore.

```powershell
flutter pub get
flutter run -d chrome --web-hostname=localhost --web-port=7357 --dart-define-from-file=web-config.json.local
flutter build web --dart-define-from-file=web-config.json.local
```

Để mở bản đã build mà không chạy lại compiler, chạy `php -S localhost:7357 -t build/web` từ `mobile`, rồi mở `http://localhost:7357` trên Chrome.

Với Web và Laravel đang chạy, từ root chạy `node mobile/test/chrome_smoke.mjs` để kiểm tra lối vào khách và món demo của `demo-q1` trên Chrome headless. Test tạo profile riêng trong `.rebuild-check`. Có thể đặt `CHROME_EXECUTABLE` nếu Chrome cài ở đường dẫn khác.

Google trên Chrome mở popup Firebase; Android dùng Google Sign-In native. `DINEFLOW_LOCAL_WEB_API=true` cho phép bản Web cục bộ gọi HTTP loopback. Bản phát hành dùng URL HTTPS. Dùng từng lệnh Flutter một trên máy 8 GB. Nếu Windows lỗi font subsetting hoặc analyzer vì đường dẫn có dấu, dùng `subst` như phần Android bên dưới rồi chạy lệnh Web trong ổ ánh xạ.

## Kiểm tra Flutter và build APK

Từ root DineFlow:

```powershell
Set-Location mobile
flutter pub get
flutter gen-l10n
flutter analyze
flutter test
flutter build apk --debug
```

Các nút xác thực phụ thuộc cấu hình Android của project Firebase. Xem [Firebase checklist](../docs/rebuild/05-firebase-checklist.md). Duyệt khách sử dụng API menu thật khi truyền URL. Nếu API thiếu cấu hình hoặc không kết nối được, app hiển thị trạng thái tương ứng.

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
