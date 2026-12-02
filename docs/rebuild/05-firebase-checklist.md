> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Firebase checklist

## Mốc 21/11/2026

Project hiện hành là `dineflow-676d8`. Trên Flutter, khách đăng nhập bằng Firebase, xác minh email rồi xin tham gia đúng bàn. Tài khoản thử đã có grant Admin có thể chuyển Admin, Staff và Kitchen trong một lần đăng nhập. Quyền Staff/Kitchen phụ thuộc chi nhánh. Trình duyệt gửi workspace đang chọn và Laravel kiểm tra lại quyền.

Bản hiện hành đã kiểm thử khóa tài khoản, truy cập sai chi nhánh, email chưa xác minh và chống tự cấp Admin trong Laravel. Ca dùng ID token mới của người thật có `email_verified=true` rồi vào `/auth/me` trên bản này còn **BLOCKED**. Dùng luồng tương tác hoặc lệnh nhập mật khẩu ẩn bên dưới. App Check enforcement ở production vẫn tắt. [Báo cáo Firebase](../firebase-integration-audit.md) · [Hướng dẫn nghiệm thu từ thiết bị](../release/PRODUCTION_READINESS.md)

Dự án hiện có `dineflow-676d8`. Ứng dụng Android `DineFlow Mobile`, package `com.dineflow.mobile`. Cấu hình chỉ tải bằng CLI vào `mobile/android/app/google-services.json` và tệp này được Git ignore.

| Trạng thái | Dịch vụ | Kiểm tra hoặc bước tiếp theo |
| --- | --- | --- |
| DONE | Đăng ký Android | Firebase CLI đã tạo Android app trong project hiện có. |
| DONE | Chứng chỉ debug | Firebase CLI đã thêm SHA-1 và SHA-256. Cấu hình tải lại sau khi xác nhận provider trùng với cấu hình đã build, khớp package và có cả OAuth client Android lẫn web. |
| DONE | Authentication Email/Password và Google | Người dùng xác nhận cả hai provider đã Enabled. Đăng nhập email/mật khẩu và làm mới ID token đã PASS qua API Firebase thật. |
| BLOCKED | Xác minh email tài khoản thử | Firebase báo tài khoản chưa xác minh email. Kiểm thử mở workspace cần tài khoản đã xác minh và ánh xạ quyền phù hợp trong MySQL. |
| DONE | Firebase Web App | Tái sử dụng **DineFlow-Web**, App ID `1:216209410925:web:1c041b40a9b6e8eecfe864`. Đã tải cấu hình và xác nhận Firebase cho phép `localhost`. |
| BLOCKED | Android E2E và Google Sign-In native | Chờ môi trường Test Lab/Device Streaming phù hợp. [Hướng dẫn Test Lab Spark](07-android-test-lab.md) |
| PENDING | Hồ sơ Firestore cũ | Đối chiếu role/status/branchId với MySQL và nhập UID bằng quyền máy chủ. Rules triển khai cần được đối chiếu riêng. |
| DONE | Backend Firebase Admin | Laravel dùng ADC trên Windows để tra cứu tài khoản thật trong dineflow-676d8. Chữ ký, project và subject của ID token thật đã được xác minh. |
| BLOCKED | auth/me với các role Firebase thật | Tài khoản thử hiện có chưa xác minh email. Ma trận 5 role và trạng thái locked đã PASS với dữ liệu test cục bộ. |
| PENDING | Firebase iOS | Đăng ký đúng bundle ID sau khi sẵn sàng kiểm thử trên macOS. |
| PENDING | FCM, Cloud Storage, Crashlytics, Analytics, Performance | Triển khai và xác nhận theo milestone. |
| PENDING | App Check | Cấu hình môi trường thử; xin chấp thuận trước khi enforcement. |

## Kiểm thử Firebase trên Chrome

**Xác minh email cho kiểm thử E2E**

1. Xem **Project settings → General → Your apps → DineFlow-Web → SDK setup and configuration** nếu cần lấy lại cấu hình. Dùng các trường `apiKey`, `appId`, `projectId`, `messagingSenderId` và `authDomain` trong mẫu [web-config.example.json](../../mobile/web-config.example.json).
2. Trong Flutter Web trên Chrome, đăng nhập với tài khoản thử. Để kiểm tra email verification, dùng địa chỉ có hộp thư truy cập được, chọn **Gửi lại email xác minh**, mở liên kết và bấm **Tôi đã xác minh**.
3. Google Sign-In trên Web dùng popup và tài khoản Google thử tương tác. Nếu sau này đổi hostname và thấy `auth/unauthorized-domain`, mở [Authentication → Settings → Authorized domains](https://console.firebase.google.com/project/dineflow-676d8/authentication/settings), chọn **Add domain** và nhập hostname. `localhost` đã được xác nhận, nên máy này có thể dùng cấu hình hiện tại.

Khi cần làm mới cấu hình, tải vào tệp tạm từ root. Sau khi đối chiếu đúng project và package, thay tệp `mobile/android/app/google-services.json` nếu nội dung thay đổi rồi build lại APK.

```powershell
firebase.cmd apps:sdkconfig ANDROID 1:216209410925:android:7593eb6e72ff25c1cfe864 --project dineflow-676d8 --out mobile/android/app/google-services.refresh.json.local
```

Tài liệu SDK [Thiết lập Firebase cho Flutter](https://firebase.google.com/docs/flutter/setup), [Google Sign-In Android](https://firebase.google.com/docs/auth/android/google-signin). Việc deploy Rules, bật billing, tạo tài nguyên tính phí và bật App Check enforcement cần được chấp thuận trước.

## ADC cho kiểm thử API

Đã xác minh Laravel dùng ADC trên Windows. Khi cấu hình lại, tài khoản Google Cloud của nhóm cần quyền `firebaseauth.users.get`.

```powershell
gcloud auth application-default login
gcloud auth application-default set-quota-project dineflow-676d8
```

Đặt `FIREBASE_PROJECT_ID=dineflow-676d8` trong `backend/.env` và khởi động Laravel từ tài khoản Windows đã thiết lập ADC. [Google Cloud IAM](https://console.cloud.google.com/iam-admin/iam?project=dineflow-676d8) · [Application Default Credentials](https://cloud.google.com/docs/authentication/set-up-adc-local-dev-environment)

## CẦN NGƯỜI DÙNG THỰC HIỆN TRÊN FIREBASE CONSOLE

**Firebase Authentication · tài khoản thử cho phân quyền**

1. Trong [Firebase Authentication → Users](https://console.firebase.google.com/project/dineflow-676d8/authentication/users), chọn **Add user**, nhập email thử có hộp thư truy cập được và mật khẩu thử riêng, rồi chọn **Add user**. Nếu đã có tài khoản thử phù hợp, dùng dòng tài khoản đó.
2. Đăng nhập trên [Flutter Web cục bộ](http://localhost:7357), bấm **Gửi lại email xác minh**, mở liên kết trong hộp thư rồi chọn **Tôi đã xác minh**. Đăng xuất rồi đăng nhập lại để lấy ID token mới có `email_verified=true`.
3. Quay lại **Authentication → Users**, tìm email thử và sao chép **User UID** từ dòng tài khoản. Gán quyền theo quy trình Laravel bên dưới. Báo `Email thử đã xác minh` khi xong. Mật khẩu được nhập ở terminal cục bộ hoặc trong app.

### Kiểm tra token thật trên database trong RAM

Từ thư mục `backend`, chạy lệnh sau trong PowerShell tương tác. Nhập email và mật khẩu tài khoản thử ở prompt ẩn.

```powershell
php -d extension=sodium artisan dineflow:check-firebase-staff
```

Lệnh dùng Firebase Web config và ADC hiện có. Sau khi kiểm chữ ký, UID và xác minh email, lệnh tự tạo các bảng thử trong RAM, gán UID đó vào `staff` tại `b-q1`, gọi `/auth/me` và API bàn qua Laravel HTTP kernel. Kỳ vọng đọc và mở phiên ở `b-q1` thành công, nhánh khác bị từ chối và cùng token trả 403 sau khi bản ghi thử chuyển sang locked. Database trong RAM kết thúc cùng lệnh.

### Gán UID vào database phát triển để thử trên Chrome

1. Xác nhận terminal Laravel trỏ vào database phát triển đã migrate và có chi nhánh `b-q1`. Nếu database demo hiện chỉ có `demo-q1`, tạo chi nhánh thử `b-q1` và một bàn thử trong database phát triển trước khi nhập. Giữ `DINEFLOW_CUSTOMER_PROVISIONING=false`.
2. Tạo `backend/storage/app/private/staff-smoke.local.json` theo mẫu sau. Tệp nằm trong thư mục Git ignore.

```json
[
  {
    "uid": "<User UID từ Firebase>",
    "name": "Nhân viên kiểm thử Q1",
    "email": "<email thử đã xác minh>",
    "role": "staff",
    "status": "active",
    "branchId": "b-q1"
  }
]
```

3. Từ terminal `backend`, kiểm tra trước khi ghi. Lệnh từ chối UID đã có. Chỉ chạy dòng thứ hai khi preview thành công và database là database thử.

```powershell
php artisan dineflow:import-firebase-profiles storage/app/private/staff-smoke.local.json
php artisan dineflow:import-firebase-profiles storage/app/private/staff-smoke.local.json --apply
```

4. Đăng nhập Chrome. Kỳ vọng màn hình Phục vụ chỉ hiển thị `b-q1`. Dùng lệnh trong RAM để kiểm thử locked. Firebase Console chỉ dùng để chuẩn bị danh tính thử trong quy trình này.

Đã quan sát với Firebase thật. Thiếu token hoặc token bị sửa trả `401`. Token thật của tài khoản chưa xác minh trả `403` từ kiểm tra email của Laravel.
## Ca thử vai trò sau khi bổ sung QR

- Kiểm tra chỉ đọc ngày 15/11/2026. UID Staff đã xác minh email và đang bật trên Firebase. MySQL `dineflow_v2` có role `staff`, trạng thái `active`, gán `demo-q1` đang mở. Chi nhánh `b-q1` chưa tồn tại trong schema này. Dùng `demo-q1` cho ca thử hiện có. Nếu cần nghiệm thu riêng `b-q1`, người quản trị xác nhận và tạo đúng chi nhánh rồi gán lại qua **Admin → Nhân sự**.
- Với Kitchen và Cashier, dùng tài khoản Firebase thử riêng có hộp thư đã xác minh. Trong Flutter, Admin đã có quyền chọn chi nhánh → **Nhân sự → Thêm mới**, điền UID, tên và vai trò tương ứng. Với hồ sơ vận hành đã tồn tại, chọn dòng để cập nhật vai trò/trạng thái/chi nhánh. Đăng nhập lại để kiểm tra workspace cần nghiệm thu.
- Admin mới cần quy trình cấp quyền của quản trị viên DineFlow. API Nhân sự chặn cấp Admin, và đăng ký khách vẫn theo luồng Customer hiện có. Đừng đưa mật khẩu, ID token hay ADC vào terminal output của ca thử.
