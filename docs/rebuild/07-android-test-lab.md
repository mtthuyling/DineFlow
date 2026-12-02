> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Android từ xa với Firebase Test Lab

Flutter Web trên Chrome là môi trường kiểm thử hằng ngày cho máy 8 GB. Android giữ build APK riêng. Trạng thái Android E2E và Google Sign-In native là BLOCKED cho đến khi có kết quả trên môi trường Android phù hợp.

## Hạn mức Spark

Firebase ghi nhận tối đa 10 lượt chạy trên thiết bị ảo và 5 lượt trên thiết bị vật lý mỗi ngày trong gói Spark. Hạn mức tính chung theo dự án cho Robo, instrumentation và các kiểu test khác. Kiểm tra plan và phần quota còn lại trước khi tạo test. [Hạn mức và chi phí Test Lab](https://firebase.google.com/docs/test-lab/usage-quotas-pricing)

## Chạy một lượt Robo khi được phép upload

1. Xác nhận dự án `dineflow-676d8` hiện dùng **Spark** và còn quota. Giữ nguyên gói hiện tại.
2. Vào [Firebase Console → Test Lab](https://console.firebase.google.com/project/dineflow-676d8/testlab), chọn **Get Started → Run a Robo test → Browse**.
3. Chọn `mobile/build/app/outputs/flutter-apk/app-debug.apk`, nhấn **Continue**, chọn một thiết bị ảo, một API Android từ 24 trở lên, portrait và locale `vi`. Xác nhận màn hình hiện **Start 1 Test**.
4. Sau khi chạy, mở **Test execution** để đọc kết quả, log, ảnh và video. Ghi model, API, phiên bản APK và phạm vi đã kiểm tra. [Hướng dẫn Test Lab trong Console](https://firebase.google.com/docs/test-lab/android/firebase-console)

APK debug cục bộ dùng Laravel loopback nên thiết bị Test Lab chỉ có thể kiểm tra khởi động, giao diện và xử lý mất API với APK đó. Để kiểm tra nghiệp vụ từ xa, chuẩn bị APK trỏ vào API thử nghiệm HTTPS truy cập được, có dữ liệu và tài khoản thử riêng. Với Google Sign-In, dùng Android có Google Play phù hợp và kiểm tra SHA của chứng chỉ ký APK được Firebase chấp nhận. Dùng ca kiểm thử có xác nhận kết quả cụ thể để kiểm chứng đăng nhập và nghiệp vụ.

Android Device Streaming là lựa chọn tương tác từ xa. Tài liệu hiện nêu 30 phút miễn phí mỗi dự án mỗi tháng trên Spark. [Hướng dẫn Android Device Streaming](https://developer.android.com/studio/run/android-device-streaming)

Phiên này chỉ nghiên cứu. Chưa upload APK, chạy test matrix, bật billing, deploy hay tạo tài nguyên có phí.
