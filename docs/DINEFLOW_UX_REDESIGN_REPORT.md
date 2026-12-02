> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# DineFlow · Đối chiếu giao diện, QR bàn và phân quyền

Ngày 15/11/2026. Workspace `DineFlow`, nhánh `feature/dineflow-flutter-mobile`. Mốc Git `9350244` và checkpoint cục bộ `.rebuild-check/ux-before` lưu cả thay đổi đang làm ở giai đoạn trước. Checkpoint gồm mã nguồn và tài liệu, nằm trong Git ignore.

## Giao diện gốc và Flutter

| Khu vực | Nguồn React | Phần Flutter đã điều chỉnh |
| --- | --- | --- |
| Logo và thanh ứng dụng | `src/components/common/ThanhDieuHuong.tsx` dựng logo bằng Lucide Utensils 20 px trong ô 38×38, bo 10 px. Gradient `#F97316 → #EA580C`, chữ Dine `#0F172A`, chữ Flow `#F97316`. | Dựng đúng thành phần JSX bằng Lucide Flutter và wordmark hai màu. Màn vận hành hiển thị tên workspace bên dưới khi cần. |
| Đăng nhập | `src/components/auth/TrangDangNhap.tsx` và CSS. Nền xanh `#123E32` / kem `#FFFCF8`, logo 45×45 bo 14, chữ Flow `#FF9B59`, CTA `#ED873E`. Input `#FFFEFC`, viền `#E1E3D8`, focus `#638268`. | Đồng bộ kích thước logo và phụ đề, typography, nút, input, thẻ chọn vai trò ba ô và ô biểu tượng khách 65×65. Thu ngân có lối vào bổ sung khớp với vai trò server. Hai cột quy về một ở 760 px. Flutter giữ minh họa đĩa dựng bằng widget. |
| E‑Menu | `GiaoDienKhachHang.tsx`, `TheMonAn.tsx`, `TuyChonMonAnModal.tsx`. Menu sáng, thẻ ảnh cao 170 px và thanh giỏ, dùng Outfit và Plus Jakarta Sans từ `src/index.css`. | Dùng nền sáng cả khi hệ điều hành đang bật nền tối. Banner có tiêu đề gọi món tại bàn và khóa chi nhánh khi quét. Giữ chiều cao ảnh 170 px, pill danh mục, sheet chi tiết và thanh giỏ. Ảnh món lấy từ Laravel. Bản test SQLite chỉ có ảnh thay thế do món mẫu thiếu ảnh. |
| Phục vụ | `SoDoBanAn.tsx`, `DanhSachDonHang.tsx`. Nền `#FAF7F2`, trạng thái trống `#D1FAE5`, có khách `#FEF3C7`, cần tiền `#FEE2E2`. | Thẻ bàn mở chi tiết, thao tác mở/đóng, xem đơn, vào menu đúng bàn và QR. |
| Bếp và Admin | `ManHinhBepKDS.tsx` dùng nền `#09130E` và panel `#13281D`. `GiaoDienQuanTri.tsx` có sidebar `#133E2C` rộng 260 px, mục chọn cam. | Giữ nhóm thẻ KDS và sidebar desktop 260 px. Mobile chuyển sidebar thành bộ chọn. Thu ngân dùng thẻ đơn thật đang chờ thanh toán. |

Logo của app React nằm trong JSX, icon lấy từ Lucide. `public/favicon.svg` là hình Vite và không được dùng làm logo DineFlow. Brand trong app là phần đã đối chiếu. Biểu tượng cài đặt native, minh họa phụ và các màn đã đăng nhập còn chênh lệch chi tiết hoặc chưa so ảnh trực quan theo cùng dữ liệu.

## Luồng bàn và API

1. Staff mở bàn và màn hình hiển thị QR ngay. Có thể mở lại QR, sao chép liên kết, xem đơn của phiên hoặc chọn món hộ khách. Flutter Web tạo QR cục bộ. Bản Android/iOS cần `DINEFLOW_ORDER_WEB_URL` là URL Flutter Web HTTPS mà điện thoại khách truy cập được.
2. Khách dùng camera điện thoại mở link từ QR. Flutter xác minh phiên và hiện đúng bàn/chi nhánh. Liên kết đặt khóa trong fragment. Flutter bỏ fragment chứa khóa khỏi địa chỉ sau khi nhận. Hộp thoại giỏ dùng capability tự động. Nhập mã cũ nằm trong tùy chọn phụ.
3. Giá và tùy chọn lấy từ báo giá Laravel. Retry giữ key và payload. QR ký theo phiên và chi nhánh bằng `APP_KEY`. Backend kiểm tra phiên mở/chưa hết hạn qua mỗi lần báo giá, tạo đơn và theo dõi. Đọc trạng thái đơn cần mã phiên và ID đơn.
4. Staff nhận đơn, Kitchen chuẩn bị, Staff giao đủ món, Cashier xác nhận tiền mặt, Staff đóng phiên. Đóng phiên trả 409 trong khi có đơn chưa xử lý hoặc chưa thanh toán. Phiên cũ và mã phiên dạng hex tiếp tục được nhận đến khi phiên kết thúc. QR có thể được cấp cho phiên đang hoạt động qua API mà không đổi mã cũ hoặc ghi lại dữ liệu phiên.

| API | Thay đổi |
| --- | --- |
| `POST /api/v1/branches/{branch}/tables/{table}/sessions/{session}/qr` | Staff/Admin nhận capability giới hạn theo phiên và `expires_at`. |
| `GET /api/v1/table-session?branch_id=…` | Dùng `X-Table-Session`, trả `branch_id`, `table_name`, `expires_at`. |
| `GET /api/v1/branches/{branch}/orders/awaiting-payment` | Cashier/Admin xem đơn `served` trong phạm vi. |
| `GET /api/v1/branches/{branch}/orders?table_id=…&status=all` | Staff/Admin xem đơn thuộc phiên đang mở của bàn. |
| `GET …/tables`, `POST …/close`, `GET /auth/me` | Trả thêm `needs_payment`, kiểm tra hoàn tất tiền trước khi đóng, và trả mã lỗi 403 dành cho hồ sơ/quyền. |

Đợt này không bổ sung migration. MySQL loopback `dineflow_v2` còn thiếu migration `2026_11_14_000004_extend_order_workflow` có từ đợt trước. Đã kiểm tra SQL bằng `migrate --pretend`, xác nhận backup cục bộ `.rebuild-check/ux-mysql-before-order-workflow.sql`, chạy riêng migration còn thiếu rồi đối chiếu số bản ghi ở các bảng người dùng, bàn, phiên, đơn và tùy chọn. Một đơn và một phiên đang mở vẫn có sau migration. Dữ liệu thử ghi đơn sử dụng SQLite riêng.

`APP_KEY` phát triển trước đó để trống, đã khởi tạo trong `backend/.env` cục bộ. Flutter tạo mã trong ứng dụng bằng [qr_flutter](https://pub.dev/packages/qr_flutter).

## Phân quyền và xác thực

- Firebase read-only xác nhận UID Staff được cung cấp đang bật và email đã xác minh. MySQL `dineflow_v2` có hồ sơ `staff / active` và đúng một chi nhánh, `demo-q1`, đang mở. `b-q1` chưa có trong schema này. Nếu chạy ca thử hiện có, phạm vi của Staff là `demo-q1`. Chưa có kết quả đăng nhập bằng ID token thật trong đợt này.
- Flutter hiển thị lỗi cụ thể cho hồ sơ chưa được tạo, tài khoản locked/disabled và thiếu chi nhánh. 403 do thiếu quyền nghiệp vụ giữ thông báo riêng. Laravel tiếp tục xác minh Firebase và đọc role/branch từ MySQL.
- Tạo tài khoản vận hành qua Firebase Console và xác minh hộp thư. Admin có sẵn dùng Nhân sự → Thêm mới hoặc cập nhật chi nhánh của hồ sơ hiện có. Vai trò thử hợp lệ gồm Staff, Kitchen và Cashier. Customer dùng đăng ký đã có và luồng cấp hồ sơ theo cấu hình. Việc cấp tài khoản Admin đầu tiên thuộc quản trị viên được ủy quyền. [Hướng dẫn tài khoản thử](rebuild/05-firebase-checklist.md)

## Nghiệm thu

- 37 route theo `php artisan route:list --path=api/v1`. Laravel **37 ca pass, 437 assertions**. Bao phủ QR giả, sai chi nhánh, hết hạn, đã đóng, retry giữa QR và mã cũ, snapshot giá, 401/403/404/409/422, thanh toán và đóng phiên.
- Flutter **14 ca pass** và analyzer sạch. Kiểm thử QR tự truyền capability ở 360 px, retry, quyền/đổi workspace Admin, gán chi nhánh và thanh toán Cashier ở 390 px. HTTP và Firebase trong widget test dùng mock.
- `flutter build web` JavaScript và `flutter build apk --debug` pass với bản giao diện sáng sau cùng. Wasm dry run cảnh báo thư viện Google Sign-In Web. Android Gradle cảnh báo plugin Firebase đang dùng Kotlin Gradle Plugin cũ.
- Chrome chạy cả React qua Vite và Flutter Web qua máy chủ cục bộ. Ảnh đăng nhập và E‑Menu ở 390×844 và 1440×900 lưu trong `.rebuild-check`. Hai giao diện dùng nguồn dữ liệu khác nhau trong phép so này, React dùng menu demo có nhiều món, Flutter đọc menu thử qua Laravel.
- [React đăng nhập 390 px](../.rebuild-check/ux-react-login-390x844.png) · [Flutter đăng nhập 390 px](../.rebuild-check/ux-flutter-login-390x844.png) · [React menu 390 px](../.rebuild-check/ux-react-menu-390x844.png) · [Flutter menu 390 px](../.rebuild-check/ux-flutter-menu-390x844.png)
- Chrome ở 390 px đã mở liên kết QR, xác minh đúng bàn, lấy báo giá và ghi đúng một đơn trong Laravel. Qua HTTP trên cùng SQLite thử, Staff nhận đơn, Kitchen chế biến, Staff giao, Cashier thu tiền và Staff đóng phiên. `/auth/me` trả đúng cả năm vai trò với Firebase verifier mô phỏng. Đây là kiểm thử HTTP liên vai trò, bước đăng nhập Firebase thật còn chờ nghiệm thu.
- Lệnh Laravel PowerShell trong hướng dẫn VS Code đã được chạy với `dineflow_v2` trên loopback, danh sách chi nhánh trả 200 và `/auth/me` thiếu token trả 401.
- Android/iOS chạy trên thiết bị, camera native và Google Sign-In native chưa được nghiệm thu. Camera hệ thống mở Flutter Web qua link QR. Thiết bị ngoài máy phát triển cần URL HTTPS có thể truy cập cho Web/API. [Chạy trong VS Code](../mobile/README.md#chạy-trong-vs-code)

## Tệp thay đổi

- Laravel `app/Auth`, middleware `ResolveFirebaseAccount`, `CheckFirebaseStaff`, `DiningTableController`, `OrderQuoteController`, `BranchOrderController`, `Orders/TableOrder.php`, `Orders/TableQr.php`, `routes/api.php`, và `tests/Feature/OrderWorkflowTest.php`.
- Flutter router, theme/logo, đăng nhập, E‑Menu/giỏ/theo dõi/QR, màn bàn, board vận hành, sidebar Admin, l10n, `pubspec`, widget test và `chrome_smoke.mjs`.
- Hướng dẫn `mobile/README.md`, hợp đồng API, tiến độ, checklist Firebase và tài liệu này.
