# Firebase checklist

Dự án hiện có `dineflow-676d8`. Ứng dụng Android `DineFlow Mobile`, package `com.dineflow.mobile`. Cấu hình chỉ tải bằng CLI vào `mobile/android/app/google-services.json` và tệp này được Git ignore.

| Trạng thái | Dịch vụ | Kiểm tra hoặc bước tiếp theo |
| --- | --- | --- |
| DONE | Đăng ký Android | Firebase CLI đã tạo Android app trong project hiện có. |
| DONE | Chứng chỉ debug | Firebase CLI đã thêm SHA-1 và SHA-256. Cấu hình tải về khớp package và có cả OAuth client Android lẫn web. |
| NEEDS_USER | Authentication Email/Password và Google | Xác nhận trạng thái hai provider theo các bước bên dưới. |
| BLOCKED | Kiểm thử Auth trên Android thật | ADB chưa thấy điện thoại. Cắm máy bật USB debugging, chấp thuận hộp thoại và chạy `adb devices -l`. Trạng thái phải là `device`. |
| PENDING | Hồ sơ Firestore cũ | Đối chiếu role/status/branchId với MySQL và nhập UID bằng quyền máy chủ. Rules triển khai cần được đối chiếu riêng. |
| BLOCKED | Backend Firebase Admin | Windows chưa có ADC. Cần một danh tính Google Cloud của nhóm có quyền tra cứu người dùng Firebase trong dự án. Lưu credential cục bộ ngoài Git và ngoài chat. |
| PENDING | Firebase iOS | Đăng ký đúng bundle ID sau khi sẵn sàng kiểm thử trên macOS. |
| PENDING | FCM, Cloud Storage, Crashlytics, Analytics, Performance | Triển khai và xác nhận theo milestone. |
| PENDING | App Check | Cấu hình môi trường thử; xin chấp thuận trước khi enforcement. |

## CẦN NGƯỜI DÙNG THỰC HIỆN TRÊN FIREBASE CONSOLE

**Firebase Authentication**

1. Mở [Authentication → Sign-in method](https://console.firebase.google.com/project/dineflow-676d8/authentication/providers).
2. Chọn **Email/Password**. Nếu đang tắt, bật **Email/Password** rồi **Save**. Phần **Email link** có thể để tắt.
3. Chọn **Google**. Nếu đang tắt, chọn **Add new provider → Google → Enable**. Chọn email hỗ trợ của dự án tại **Project support email** và **Save**.
4. Kiểm tra cả hai provider hiện **Enabled**. Phản hồi `Email/Password và Google đã Enabled`. Khi có điện thoại Android đã kết nối, báo thêm `Android đã kết nối`.
5. Sau khi xác nhận, chạy lại tải cấu hình Android nếu vừa đổi provider, cài debug APK và kiểm tra email, Google, đăng ký, xác minh email, khôi phục phiên và đăng xuất.

Lệnh tải cấu hình về workspace từ root:

```powershell
firebase.cmd apps:sdkconfig ANDROID 1:216209410925:android:7593eb6e72ff25c1cfe864 --project dineflow-676d8 --out mobile/android/app/google-services.json
```

Tài liệu SDK [Thiết lập Firebase cho Flutter](https://firebase.google.com/docs/flutter/setup), [Google Sign-In Android](https://firebase.google.com/docs/auth/android/google-signin). Việc deploy Rules, bật billing, tạo tài nguyên tính phí và bật App Check enforcement cần được chấp thuận trước.

## ADC cho kiểm thử API

Nếu tài khoản Google Cloud của nhóm đã có quyền `firebaseauth.users.get`, dùng Google Cloud CLI trên máy phát triển.

```powershell
gcloud auth application-default login
gcloud auth application-default set-quota-project dineflow-676d8
```

Đặt `FIREBASE_PROJECT_ID=dineflow-676d8` trong `backend/.env` rồi khởi động lại Laravel. Quản trị viên có thể kiểm tra quyền tại [Google Cloud IAM của dự án](https://console.cloud.google.com/iam-admin/iam?project=dineflow-676d8). Khi cấu hình xong, báo `ADC đã cấu hình` để kiểm tra API bằng tài khoản thử trên Android. [Application Default Credentials](https://cloud.google.com/docs/authentication/set-up-adc-local-dev-environment)
