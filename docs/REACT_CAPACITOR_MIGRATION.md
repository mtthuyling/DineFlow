# DineFlow — báo cáo React + Capacitor và Dynamic RBAC

Ngày cập nhật: 02/12/2026. Bàn giao toàn bộ lịch sử trên **Hoang-Lam** theo bổ sung mới nhất của người dùng. Nhánh feature/react-capacitor-dynamic-rbac được dùng trong quá trình triển khai; không sửa/merge main, không force push hoặc đổi Git identity.

## Kiến trúc trước và sau

Trước đây có React đọc quyền Firestore/dữ liệu demo và client Flutter gọi Laravel riêng. Hiện tại React + TypeScript là frontend chính thức; Capacitor 8 đóng gói cùng mã cho Android/iOS. Laravel xác minh Firebase identity rồi quyết định quyền và nghiệp vụ bằng DB. Không tin role trong localStorage, không ghi dữ liệu nghiệp vụ demo dự phòng khi API lỗi.

## Phạm vi đã triển khai

| Nhóm | Chức năng |
| --- | --- |
| Auth/workspace | Firebase email/password, đăng ký/xác minh email/reset password, Google Web/native adapter, auth/me SQL, phân biệt assigned/effective/active roles, scope và permission; refresh khi focus/resume và mỗi 15 giây. |
| Dynamic RBAC | Admin checkbox Staff/Kitchen/Admin; scope chi nhánh; lâu dài/trong ngày Việt Nam/khoảng tùy chỉnh; khóa/mở khóa; audit; version chống ghi đè; bảo vệ Admin thường trực cuối cùng. |
| Customer | QR/signed locator, duyệt participant, catalog/tìm kiếm/danh mục/tùy chọn, giỏ, quote giá server, đơn idempotent, tiến độ/STT, hỗ trợ, lịch sử riêng và thanh toán. |
| Phục vụ | Sơ đồ bàn, mở/đóng phiên, QR, duyệt khách, gọi thêm món, tiếp nhận/gửi bếp/mang món/phục vụ, xác minh thu tiền. |
| Kitchen | Hàng chờ, chế biến theo món, hoàn thành/lịch sử, thời gian đã chờ/cảnh báo, tình trạng món theo chi nhánh; không lộ dữ liệu tài chính/quản trị. |
| Admin | Dashboard thật, doanh thu 7 ngày, trạng thái bàn/đơn/tiền, món gọi nhiều, hoạt động đơn gần đây; nhân sự, catalog/options/branch price, danh mục, chi nhánh, QR/bàn, duyệt đăng ký, báo cáo và thông tin nhà hàng. |
| Đồng bộ | Polling 8–15 giây và toast/badge; FCM tùy chọn tận dụng outbox đang có; không thêm dịch vụ trả phí. |
| UI/UX | 5 tab riêng từng workspace trên điện thoại, sidebar desktop, header đổi workspace/chi nhánh; design system, skeleton/rỗng/lỗi/offline, modal có focus/Escape, chống thao tác ghi lặp. Giữ thiết kế đăng nhập. |
| Capacitor | Android com.dineflow.app, webDir dist; app name/icon/splash DineFlow; SystemBars native insets, safe area, Back, keyboard/network/camera; iOS project/icon/Info.plist camera đã chuẩn bị. |

Admin muốn làm Phục vụ hoặc Bếp phải có role tương ứng. Legacy manager/cashier được giữ tương thích có kiểm soát; Customer không được coi là role nhân viên. Quyền tạm thời kiểm tra giờ server trên từng API, không dựa vào đồng hồ điện thoại. UI có thể cập nhật chậm tối đa khoảng 15 giây nhưng API từ chối quyền bị thu hồi ngay.

Lưu quyền: Admin → Nhân viên → Quyền và lịch sử → tích vai trò, chi nhánh, thời hạn → lưu. Bỏ tích thu hồi; đang ở workspace mất quyền sẽ về workspace còn hợp lệ. Assignment không đổi giữ người/thời gian cấp ban đầu; audit vẫn ghi actor và before/after của lần sửa.

## Database và API

Migration mới: `backend/database/migrations/2026_12_01_000001_extend_dynamic_workspace_access.php`. Mở rộng user_roles và workspace_branch_grants bằng starts_at/expires_at/assigned_by/assigned_at; thêm role/permission mapping, giữ access_audit_events hiện có. Legacy Admin được chuyển thành membership rõ ràng, không tự cấp Staff/Kitchen. Đã áp dụng tiến tới DB MySQL local dineflow_v2; không migrate:fresh và không đổi dữ liệu production. Rollback từ chối làm mất metadata thời hạn đã sử dụng.

API mới: GET admin/personnel; GET/PUT admin/personnel/{user}/access; GET admin/personnel/{user}/audit; GET admin/branches/{branch}/dashboard. auth/me mở rộng assigned/effective roles, assignment windows, scope và permission. API cũ về QR/participant/quote/order/KDS/queue/payment/report/catalog tiếp tục được tái sử dụng. Các API legacy quyền hỗ trợ vẫn giữ tương thích.

Các vai trò được ánh xạ qua role_permissions; Header X-DineFlow-Role chỉ lựa chọn role đã được server cấp. API kiểm tra trạng thái Firebase/SQL, permission, scope và quyền sở hữu/tham gia bàn. Transaction/unique/idempotency/hàng chờ ngày kinh doanh được giữ; không tự retry mutation 5xx.

## Loại bỏ Flutter và nguồn demo

159 file Flutter được Git quản lý trong mobile/ đã được loại: Dart/features/l10n, pubspec, tests, tool, Android/iOS/Web Flutter và tài liệu chạy riêng. Font Plus Jakarta Sans/Outfit cùng OFL được chuyển nguyên vẹn vào frontend/public/fonts, đã đối chiếu SHA-256. Không xóa Flutter SDK, Android SDK, backend, DB hoặc cấu hình riêng không được Git theo dõi. Thư mục mobile local còn có thể chứa cache/config cũ được ignore; không dùng để chạy ứng dụng.

Các màn React dựa dữ liệu demo, RestaurantContext, Firestore sync và LAN broadcast cũ được loại khỏi runtime/source. Logic role Firestore cũ được thay bằng parser Laravel và tests tương ứng; thư viện frontend không dùng được dọn. Các tính năng demo chưa có API thật (ví dụ dữ liệu voucher/AI/mẫu) không được đưa vào làm nghiệp vụ production. Lịch sử mã nguồn trước migration vẫn có trong Git.

CI Flutter được thay bằng React browser integration và Android build; Laravel/MySQL regression giữ lại. Tài liệu chạy Flutter không còn phù hợp được loại, tài liệu lịch sử còn lại được đánh dấu để tránh nhầm trạng thái.

## Kiểm chứng

- Laravel: **76 tests / 1.082 assertions đạt**.
- Node frontend: **15 tests đạt**, bao gồm WebView thiếu AbortSignal.any/timeout.
- Browser: **4 kịch bản tích hợp đạt**, gọi Laravel/SQLite thật; chỉ xác minh Firebase identity được fixture thay thế.
- Web TypeScript/Vite build đạt; bỏ Firestore client làm chunk chung giảm từ khoảng 545 KB xuống khoảng 155 KB trước gzip. Các feature được tách tải theo nhu cầu.
- Capacitor Android sync 8 plugin và APK build đạt với JDK 21, SDK 36, min API 26. APK cài/mở được; WebView tải 11 món từ MySQL/Laravel local. Đã phát hiện/vá lỗi AbortSignal.any chỉ có khi chạy native.
- npm audit sau dọn/vá dependency: **0 vulnerabilities** tại lần kiểm tra hiện tại.
- Render host fix: preview local cho dineflow-3lmy.onrender.com trả 200, host ngoài allowlist trả 403. Chưa triển khai bản sửa lên dịch vụ thật.
- Native máy ảo có lỗi System UI/Google Play Services: không ghi PASS cho kiểm thử Back/camera/keyboard toàn bộ khi bị hộp thoại hệ điều hành chặn. Chưa nghiệm thu iOS, Google native, FCM thật, ngân hàng thật hoặc thiết bị vật lý.

Chi tiết kịch bản/lỗi và giới hạn: [nghiệm thu UI](testing/UI_UX_ACCEPTANCE.md). Thư mục .rebuild-check chứa ảnh/log local và được ignore; không commit token, DB fixture hay thông tin xác thực.

## URL đã kiểm tra và blocker còn lại

- Vercel đã cung cấp là frontend; /api/v1/branches trả 404 tại lần kiểm tra trước.
- Người dùng bổ sung https://dineflow-3lmy.onrender.com/. Ngày 02/12, cả root và /api/v1/branches trả 403 text/plain: Vite yêu cầu thêm host vào preview.allowedHosts. Đây là Vite preview, chưa chứng minh Laravel API đã được triển khai ở đó. Đã thêm exact host vào mã cấu hình, giữ domain hiện có, không mở allowedHosts=true.
- Production guard kiểm tra HTTPS/loopback và preflight JSON hợp đồng branches. Không dùng link Web làm API hoặc URL giả để qua build.
- Nhóm trưởng cần xác nhận Laravel HTTPS thật và deploy backend mới/migration trước client. Còn CORS, Firebase verified profiles/Authorized Domains, native OAuth/SHA, FCM và ngân hàng thật.
- Không đổi Vercel project/DNS/ownership/plan hoặc dùng token người khác. Không bật dịch vụ trả phí. Vercel deployment check tác giả cần owner xử lý bằng phương thức được phép.

## Commit và bàn giao

Các mốc đã có: 7c05553 audit; 4d1dfb3 API client; 6ae31d1 REST personnel nền tảng; 9af6d61 CI APP_KEY; 7ffe0e4 timed RBAC/last Admin; 4534190 Dashboard/scoped personnel; 84deeda React workflows + browser tests; 5b8531d bảo toàn attribution quyền. Các commit chốt migration/native/Render được ghi trong lịch sử Hoang-Lam khi bàn giao.

Main remote kiểm tra gần nhất: 10a3c01. Hoang-Lam cũ 87ef0ce là ancestor của toàn bộ phần đang làm; có thể đẩy fast-forward, không cần force push. Git identity Lâm Trần Nguyễn Hoàng được giữ nguyên.

Hướng dẫn chạy/build/deploy: [React + Capacitor](RUN_REACT_CAPACITOR.md), [production readiness](release/PRODUCTION_READINESS.md), [API backend](../backend/README.md). PR là bản review/bàn giao, không tự merge hoặc tuyên bố đã deploy production.

## Bản sửa bổ sung cho Preview

Theo log Vercel của commit 606c860, Preview trước đây bị production guard chặn do chưa có VITE_API_URL. Đã tách build:vercel theo VERCEL_ENV: Preview build để review UI; Production/unknown và APK phát hành tiếp tục kiểm tra HTTPS/JSON. Hai tình huống API rỗng đã thử local: Preview đạt, Production bị chặn. Lỗi quyền Git author là lịch sử; lần Preview mới do người dùng cung cấp đã chạy tới bước build.
