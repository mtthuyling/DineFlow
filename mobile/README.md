# DineFlow Mobile

Flutter Android với scaffold iOS. Giao diện mặc định tiếng Việt, có bản dịch tiếng Anh và theo chế độ sáng/tối của hệ thống.

## Chạy trên Windows

Từ root DineFlow:

```powershell
Set-Location mobile
flutter pub get
flutter gen-l10n
flutter analyze
flutter test
flutter devices
flutter run --dart-define=DINEFLOW_API_URL=http://10.0.2.2:8000/api/v1
```

`10.0.2.2` là máy Windows nhìn từ Android Emulator. Với điện thoại nối USB, chạy `adb reverse tcp:8000 tcp:8000` và dùng `http://127.0.0.1:8000/api/v1`. Build release cần API HTTPS và cấu hình ký riêng.

Các nút xác thực phụ thuộc cấu hình Android của project Firebase. Xem [Firebase checklist](../docs/rebuild/05-firebase-checklist.md). Duyệt khách sử dụng API menu thật khi truyền URL. Nếu API thiếu cấu hình hoặc không kết nối được, app hiển thị trạng thái tương ứng.

Nếu Flutter hoặc Gradle gặp lỗi đường dẫn có dấu trên Windows, mở PowerShell tại root DineFlow và dùng ổ trống tạm. Ví dụ:

```powershell
subst R: (Get-Location).Path
Push-Location R:\mobile
try {
    flutter analyze
    flutter build apk --debug --dart-define=DINEFLOW_API_URL=http://127.0.0.1:8000/api/v1
} finally {
    Pop-Location
    subst R: /d
}
```

SDK Android cần Platform 36, Platform 34 và NDK 28.2.13676358 cho bản Flutter và plugin đã kiểm tra. [Cài NDK trong Android Studio](https://developer.android.com/studio/projects/install-ndk)

Sau khi bật USB debugging và khởi động Laravel ở cổng 8000, cài APK đã build từ thư mục `mobile`:

```powershell
adb reverse tcp:8000 tcp:8000
adb install -r build/app/outputs/flutter-apk/app-debug.apk
```
