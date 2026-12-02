# Xác thực và phân quyền DineFlow

Dự án tiếp tục dùng Firebase `dineflow-676d8`. React/Capacitor dùng Firebase Authentication cho email/password và Google. Laravel xác minh ID token và trạng thái Firebase, sau đó đọc tài khoản/role/permission/chi nhánh trong DB hiện có.

## Nguồn quyền

Firestore profile hoặc Custom Claims không phải bằng chứng cấp quyền trong ứng dụng React mới. Không sửa localStorage để mở Admin. Không ghi bộ quyền React song song vào Firestore. Các nguồn cũ được giữ để owner kiểm toán/migration chủ động; ứng dụng không tự nhập hoặc đồng bộ ngược quyền production.

Endpoint `auth/me` trả effective roles, assigned roles, assignments kèm thời hạn, scope từng role, active role và permission. UI chọn workspace từ quyền đang hiệu lực. Backend kiểm tra lại mọi request, gồm khóa tài khoản, thời hạn server và quyền của tài nguyên.

Admin cấp quyền bằng Nhân viên → Quyền và lịch sử. Admin muốn làm Phục vụ/Bếp cần được cấp role tương ứng; manager legacy không tự trở thành Admin. Thời hạn trong ngày tính theo Việt Nam; thay đổi audit được ghi ở Laravel. Hệ thống bảo vệ Admin thường trực cuối cùng.

## Tài khoản

- Không tạo dự án Firebase mới hoặc đổi UID của thành viên.
- Đăng ký khách tạo Firebase identity, gửi email xác minh, rồi Laravel cấp hồ sơ khách khi danh tính hợp lệ. Không tự cấp quyền nhân viên.
- UID đã có hồ sơ Laravel tiếp tục đăng nhập theo cơ chế cũ dù emailVerified=false; backend vẫn kiểm tra token, khóa tài khoản và quyền thật. UID chưa có hồ sơ cần xác minh email trước khi được tạo hồ sơ khách. Xem [tương thích đăng nhập](LOGIN_COMPATIBILITY.md).
- Đăng ký Staff/Kitchen cần Admin duyệt. Admin có thể gán người dùng có UID xác minh chưa có hồ sơ hoặc chỉnh quyền của hồ sơ đang tồn tại.
- Không reset mật khẩu, xác minh email hay cấp quyền production hàng loạt chỉ để chạy test.

## Web và native

Cấu hình Web công khai ở `frontend/.env.local`/biến Vercel; không đặt service account hay private key vào `VITE_*`. Server dùng Firebase Admin theo `backend/README.md`.

Web Google dùng popup Firebase. Native lấy Google ID token bằng plugin rồi signInWithCredential vào cùng Firebase Auth. Android cần OAuth application ID `com.dineflow.app`, SHA của signing thật và Web client ID. iOS cần client ID, callback scheme và signing trên macOS. Không dùng nhầm cấu hình ứng dụng Flutter cũ `com.dineflow.mobile`.

FCM tùy chọn: Web cần VAPID/HTTPS, Android cần google-services.json đúng application ID. Token được mã hóa ở backend. iOS FCM còn chờ cấu hình native; không gửi APNs token thay FCM token. Polling không phụ thuộc việc bật FCM.

Firebase Authorized Domains, CORS, URL Laravel production, OAuth native và các tài khoản mẫu cũ còn cần nhóm trưởng xác nhận. Xem [production readiness](release/PRODUCTION_READINESS.md). Không yêu cầu nâng Firebase Blaze hay mua dịch vụ.
