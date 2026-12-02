# Chạy DineFlow React + Capacitor

Frontend chính thức nằm trong `frontend/`. Web, Android và iOS dùng chung các feature React; mọi dữ liệu nghiệp vụ và quyền do Laravel xác nhận. Firebase chỉ xác thực danh tính. Không nhập vai trò từ localStorage/Firestore vào phiên ứng dụng.

## Môi trường

- Node.js 24, npm; PHP 8.3 với sodium, PDO MySQL/SQLite và Composer.
- MySQL hiện có cho dữ liệu phát triển. Không chạy `migrate:fresh` trên dữ liệu của nhóm.
- Android: JDK 21, Android SDK platform 36, build tools 35, thiết bị Android 8/API 26 trở lên theo yêu cầu scanner.
- iOS: đã chuẩn bị project Capacitor; cần macOS/Xcode, signing và cấu hình OAuth của nhóm để build/nghiệm thu.

## Web và Laravel trên máy

1. Trong `backend`, cài Composer, cấu hình `.env` từ `.env.example`, thiết lập APP_KEY một lần nếu chưa có và kết nối DB của nhóm. Giữ nguyên APP_KEY đã tồn tại vì dữ liệu token đang được mã hóa bằng khóa này.
2. Chạy `php artisan migrate` để nâng schema theo hướng bảo toàn dữ liệu.
3. Cấu hình Firebase Admin bằng phương thức trong `backend/README.md`; khóa riêng chỉ nằm ở server và không commit.
4. Đặt `DINEFLOW_WEB_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://localhost,capacitor://localhost` cho môi trường local. Production dùng danh sách domain thật được nhóm trưởng xác nhận.
5. Chạy Laravel: `php artisan serve --host=127.0.0.1 --port=8000`.
6. Trong `frontend`, chạy `npm ci`, sao chép `.env.example` thành `.env.local`, điền Firebase Web config của dự án hiện có và `VITE_API_URL=http://127.0.0.1:8000/api/v1`.
7. Chạy `npm run dev:web`, mở `http://localhost:5173`. Không chạy frontend Flutter cũ.

Người dùng Firebase phải xác minh email và không bị khóa. Hồ sơ Laravel xác định quyền. Việc chọn nút Admin trên trang đăng nhập không cấp quyền Admin. Các tài khoản mẫu cũ chưa xác minh hoặc không tồn tại cần nhóm quản trị kiểm tra; không có cơ chế bỏ qua xác minh trong app.

## Android thử nghiệm

Trong terminal đặt `JAVA_HOME` vào **JDK 21**, `ANDROID_HOME` vào Android SDK. Java 25 đi kèm một số bản Android Studio không chạy được Gradle 8.14 của dự án.

Đối với Android Emulator, đặt biến `VITE_API_URL=http://10.0.2.2:8000/api/v1` và `VITE_ORDER_WEB_URL=http://10.0.2.2:5173`, rồi chạy `npm run android:build`. `10.0.2.2` là cầu nối máy ảo đến máy chủ local; đây là bản phát triển. Điện thoại thật cần địa chỉ LAN/HTTPS có thể truy cập từ điện thoại.

APK: `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

`npm run android:open` mở Android Studio. `npm run android:sync` đồng bộ plugin sau khi đã build Web. Script gọi Gradle wrapper trực tiếp bằng Java để hỗ trợ đường dẫn thư mục tiếng Việt trên Windows.

HTTP được phép trong manifest **debug**. Bản production dùng `npm run android:release`, bắt buộc URL API và Web HTTPS trước khi đóng gói; không có `server.url` trỏ đến Vite trong Capacitor. Release còn cần signing riêng của nhóm, không commit keystore/mật khẩu.

## QR, camera và Google

- QR bàn chứa mã định vị có chữ ký, không chứa token quyền tham gia. Khách vẫn phải đăng nhập và được phục vụ duyệt.
- QR đã quét được giữ trên URL để tải lại trang; token tham gia chỉ ở bộ nhớ. Khi vào lại, server xác minh phiên và cấp lại quyền hợp lệ.
- Bản native cần `VITE_ORDER_WEB_URL` là domain Web hiện tại, tránh in QR trỏ về localhost của điện thoại.
- Camera có nút hủy và phương án dán liên kết. Quyền camera có trong Android manifest và iOS Info.plist.
- Email/password dùng Firebase JS SDK trong WebView. Google native dùng token Google qua plugin rồi đăng nhập vào cùng Firebase UID.
- Google native cần `VITE_GOOGLE_WEB_CLIENT_ID`, Android OAuth application ID **com.dineflow.app** cùng SHA của chứng chỉ thực tế. iOS cần client ID và URL scheme phù hợp. Không chép cấu hình Flutter `com.dineflow.mobile` sang Capacitor.

## Thông báo

Polling tự cập nhật đơn/tiền/yêu cầu khách sau khoảng 8–15 giây; quyền được kiểm tra lại sau 15 giây và khi ứng dụng lấy lại focus. Laravel chặn quyền đã thu hồi ngay trên request, không chờ giao diện cập nhật.

FCM là tùy chọn, không yêu cầu Blaze. Đặt `VITE_PUSH_ENABLED=true` khi cấu hình xong. Web cần `VITE_FIREBASE_VAPID_KEY`, HTTPS và quyền thông báo; service worker được đóng gói cùng ứng dụng. Android cần `google-services.json` đúng `com.dineflow.app`. Trong Cá nhân có bật/tắt thông báo; khách có thể đăng ký theo dõi các đơn của bàn. Backend giữ outbox và cơ chế tránh gửi lặp hiện có, chạy worker `dineflow:deliver-queue-notifications` theo hướng dẫn backend.

FCM iOS chưa được nghiệm thu và không gửi nhầm APNs token vào endpoint FCM. Polling vẫn dùng chung. Đăng xuất cố gắng hủy đăng ký thiết bị và vô hiệu token, kể cả khi backend tạm mất kết nối.

## Kiểm thử

- `npm test`: parser quyền Laravel, API client, giỏ và QR.
- `npm run test:browser`: trình duyệt thật gọi Laravel với DB SQLite riêng trong `backend/storage/framework/testing/`. Chỉ lớp xác minh danh tính Firebase được fixture thay thế; không mock thành công các API nghiệp vụ. Router fixture không nằm trong public/index.php, chỉ chạy với APP_ENV testing, loopback và file DB được kiểm tra đường dẫn.
- Cài Chromium bằng `npx playwright install chromium`, hoặc đặt `DINEFLOW_CHROME_PATH` vào Chrome sẵn có. PHP trên Windows mặc định `C:/xampp/php/php.exe`; máy khác dùng `PHP_BINARY`.
- `php artisan test`: regression backend khi sửa quyền/database.
- `npm run build`: kiểm tra TypeScript và gói Web. `npm run build:production`: thêm kiểm tra URL cho phát hành.

Không dùng kết quả fixture để khẳng định tài khoản Firebase thật, camera thiết bị thật, FCM hoặc ngân hàng thật đã nghiệm thu.

## Vercel Preview và Production

Vercel dùng npm run build:vercel. Khi VERCEL_ENV=preview, build phục vụ review giao diện và không bắt buộc backend production đã cấu hình. UI vẫn báo thiếu kết nối/API, không tạo dữ liệu mẫu hay mở quyền Admin. Với production hoặc môi trường không xác định, script gọi kiểm tra HTTPS/JSON nghiêm ngặt trước build. npm run build:production và android:release vẫn luôn kiểm tra.

Nếu project tắt system environment variables, owner cần kiểm tra Enable access to System Environment Variables để VERCEL_ENV phản ánh đúng môi trường: https://vercel.com/docs/environment-variables/system-environment-variables . Không gán một URL frontend vào VITE_API_URL để qua build.
