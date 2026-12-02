> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Đối chiếu web nhóm và app DineFlow — 27/11/2026

## Nguồn đã kiểm tra

- DineFlow origin/main ở commit 51c6e01, đã hợp nhất vào codex/qr-restaurant-flow bằng commit fe7fa9b.
- Web nhóm phanhoailinh1603/BTL_Web_GROUP5 ở commit a5be731, lấy bản mới vào thư mục .rebuild-check/reference-web.
- Các thay đổi React trước khi pull được lưu ở stash codex-pre-pull-2026-11-27 và phục hồi sang frontend/. Hai xung đột xác thực được xử lý theo logic cấp quyền rõ ràng của bản cục bộ, đồng thời giữ hàm cập nhật trạng thái món mới từ origin.
- Giữ bảng màu cam mới từ origin/main.

## Chức năng được chuyển vào Flutter

### Bếp báo món tạm hết theo chi nhánh

Trong workspace Bếp, nhấn biểu tượng thực đơn bên cạnh nút tải lại. Tìm món, nhấn công tắc và xác nhận để báo hết hoặc mở bán lại. Có phân trang, trạng thái đang ghi, lỗi và thử tải lại. Giữ nguyên giá trị trên giao diện nếu ghi thất bại.

API GET/PATCH branches/{branch}/kitchen/availability cho Kitchen, Manager và Admin, kiểm tra phạm vi chi nhánh ở server. Thay đổi chỉ ghi branch_menu_items. Giữ trạng thái ngừng bán toàn nhà hàng và danh mục. Thực đơn khách tự làm mới sau mỗi 20 giây; API báo giá và đặt đơn kiểm tra trạng thái mới tại thời điểm yêu cầu. Tùy chọn topping theo chi nhánh chưa được chuyển từ web.

### Lịch sử đơn theo tài khoản

Khách đã đăng nhập mở biểu tượng lịch sử trên thanh đầu của thực đơn. Danh sách lấy từ server, có phân trang, kéo để tải lại và xem chi tiết món, tùy chọn, số lượng, giá, tổng tiền. Thời gian trả bằng ISO UTC và hiển thị theo giờ thiết bị.

GET customer/orders và GET customer/orders/{order} xác thực Firebase, giới hạn theo placed_by. Không cần QR còn hiệu lực để xem lại đơn đã thanh toán hoặc khi phiên bàn kết thúc. Tài khoản khác nhận 404 khi hỏi mã đơn của người khác. Hồ sơ khóa vẫn bị từ chối. Đơn cũ không có placed_by không được tự gán quyền sở hữu.

### Workspace quản lý chi nhánh

Manager có vai trò riêng, không còn chuẩn hóa thành Staff. Workspace có sáu tab: tổng quan doanh thu, bàn, đơn, tình trạng món, yêu cầu khách và báo cáo theo khoảng ngày. Danh sách chi nhánh chỉ lấy từ quyền Manager; API luôn gửi X-DineFlow-Role: manager. Màn đăng nhập bố trí bốn vai trò thành hai hàng để dùng trên điện thoại.

Manager được tạo/sửa bàn, thao tác phục vụ và thanh toán, đọc báo cáo và báo hết món trong chi nhánh được cấp. Không có quyền sửa cấu hình chuỗi, giá món toàn hệ thống, hoàn tiền hoặc cấp quyền nhân sự. Admin có thể gán vai trò Manager trong màn quản lý nhân sự. Đăng ký tự phục vụ chỉ nhận Staff/Kitchen; không tự cấp quyền Manager.

Migration 2026_11_27_000001_preserve_manager_workspace_grants sao chép grant Staff cũ của tài khoản Manager sang vai trò Manager để giữ đúng chi nhánh khi nâng cấp. Đã áp dụng trên MySQL cục bộ. Khi triển khai máy khác cần chạy php artisan migrate. Kiểm thử xác nhận không gán Manager cho Staff thường và không dùng grant Staff làm quyền Manager dự phòng sau khi đã thu hồi.

## Lỗi được xử lý

- Sau pull, React gọi canOpenWorkspace bằng role chuỗi trong khi hàm nhận hồ sơ User. Đã sửa nơi gọi và giữ hàm canUpdateOrderItemStatus mới để build lại được.
- KDS mobile ghi nhãn Thông báo cho bộ lọc overdue. Đã đổi thành Quá hạn.
- Khách có trạng thái bàn lưu sẵn nhưng thiếu cấu hình API có thể dereference null khi tạo khóa giỏ. Đã chặn bằng hasApi.
- Laravel thực tế trả 500 do MySQL đang dừng. Đã khởi động MySQL XAMPP hiện có và kiểm tra migrations đều Ran. Đây là khắc phục môi trường cục bộ.
- Quyền Manager bị mất khi chuẩn hóa thành Staff, dẫn tới không có báo cáo và quản lý bàn đúng vai trò. Đã tách role, giữ phạm vi chi nhánh và thêm workspace riêng.

## Tài khoản thực tế

Đã thử lại đủ 12 tài khoản với mật khẩu do người dùng cung cấp qua Firebase REST và API Laravel/MySQL cục bộ sau khi cập nhật Manager ngày 27/11/2026. Chỉ ghi kết quả và không lưu token.

| Tài khoản | Firebase | Laravel sau khi MySQL hoạt động |
| --- | --- | --- |
| admin@dineflow.vn | Đăng nhập được | 403 email_unverified |
| manager@dineflow.vn | Đăng nhập được | 403 email_unverified |
| manager.q3@dineflow.vn | Đăng nhập được | 403 email_unverified |
| waiter@dineflow.vn | Đăng nhập được | 403 email_unverified |
| waiter.bt@dineflow.vn | Đăng nhập được | 403 email_unverified |
| chef@dineflow.vn | Đăng nhập được | 403 email_unverified |
| ngocanh.waiter@dineflow.vn | INVALID_LOGIN_CREDENTIALS | Chưa tới bước API |
| waiter.q3@dineflow.vn | INVALID_LOGIN_CREDENTIALS | Chưa tới bước API |
| chef.q3@dineflow.vn | INVALID_LOGIN_CREDENTIALS | Chưa tới bước API |
| tuanminh@gmail.com | INVALID_LOGIN_CREDENTIALS | Chưa tới bước API |
| mailan@gmail.com | INVALID_LOGIN_CREDENTIALS | Chưa tới bước API |
| quochung@gmail.com | INVALID_LOGIN_CREDENTIALS | Chưa tới bước API |

Chủ tài khoản cần xác minh email theo luồng Firebase hiện có. Sáu tài khoản sai thông tin cần xác nhận project và tài khoản ở Firebase Console. Quyền nhân sự và chi nhánh vẫn cần đối chiếu sau khi qua bước xác minh email. Đợt này chưa thay mật khẩu, đánh dấu email đã xác minh hay tự cấp quyền.

## Phần web còn cần triển khai và nghiệm thu

| Nhóm | Tình trạng trong app |
| --- | --- |
| QR, gọi món, theo dõi, phục vụ và thanh toán | Đã có từ nền hiện tại. Còn kiểm thử xuyên suốt với tài khoản thật hợp lệ. |
| Báo hết món | Đã thêm cho món theo chi nhánh. Topping còn cần schema và API theo chi nhánh. |
| Lịch sử đơn | Đã thêm theo người đặt, đọc từ server. |
| Manager riêng theo chi nhánh | Đã tách role, thêm tổng quan/báo cáo doanh thu, bàn, đơn, tình trạng món và yêu cầu khách. Kho, lịch ca và quản lý nhân sự theo chi nhánh chưa chuyển như web nhóm. |
| Kho, nhập hàng, kiểm kê, chuyển kho, định mức | Chưa chuyển sang backend/Flutter DineFlow. |
| Voucher, hội viên, tích điểm, CRM | Chưa chuyển luồng tính toán và sổ giao dịch từ web nhóm. |
| POS, ca làm, tin tức, khuyến mãi, trợ lý AI | Chưa chuyển toàn bộ. |
| Phát hành thương mại | Cần nghiệm thu tài khoản thật, thanh toán thật, tải cao điểm, phục hồi dữ liệu và native Android/iOS trước khi phát hành. |

## Kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Laravel | 65 test đạt, 962 assertions. Có ca chặn đặt đơn khi món hết sau báo giá, lịch sử sau đóng bàn, Manager truy cập đúng chi nhánh, từ chối nâng quyền và migration grant cũ. |
| PHP Pint | Các file PHP thêm/sửa của hai đợt chức năng đạt quy tắc định dạng. |
| Flutter | 36 test đạt. Dart analyzer không báo lỗi. Có test hộp xác nhận, hủy thao tác, cập nhật thành công, lưu thất bại, lịch sử không cần QR và Manager ở 390 px gửi đúng role/chi nhánh. Flutter analyze qua ổ ánh xạ từng treo; kiểm tra trực tiếp bằng dart analyze lib test hoàn tất. |
| Flutter Web | Build JavaScript thành công. Wasm dry run còn cảnh báo google_identity_services_web. |
| Chrome | Mở Flutter, đọc catalog/ảnh từ Laravel thật, vào thực đơn, mở chi tiết và giữ liên kết bàn khi chuyển tới đăng nhập đều đạt. |
| React | npm ci theo lockfile mới, 7 test đạt và build thành công. Lint còn cảnh báo của code web, bundle chính khoảng 1,23 MB trước gzip. |
| Android | Đã build lại mã có workspace Manager: Gradle assembleDebug thành công trong 1 phút 42 giây qua ổ X, JDK Android Studio và giới hạn heap 2 GB/2 worker. APK ở mobile/build/app/outputs/apk/debug/app-debug.apk. Còn cảnh báo KGP/Gradle deprecated. Bản debug dùng API 10.0.2.2 cho emulator; chưa chạy E2E trên thiết bị. |

E2E các vai trò với tài khoản thật dừng ở xác minh email hoặc thông tin đăng nhập. Các kiểm thử phân quyền dùng Firebase verifier giả lập và SQLite; các widget test dùng HTTP mock. Kiểm tra catalog trên Chrome dùng MySQL cục bộ thật. Những kết quả này chưa thay thế nghiệm thu thanh toán, nhận push và vận hành nhiều thiết bị bằng tài khoản thật.

## Dẫn chứng đóng góp

Chỉ push lên nhánh có sẵn origin/Hoang-Lam. Không push main, không force push.

Đối chiếu git ls-remote sau hai commit Manager: origin/main vẫn ở 51c6e01b9922c987b5cd7c2f2883a3e34c62e8da; origin/Hoang-Lam đã nhận a72f2d19c10de325e007e5839b8c5d02cad83b06.

| Commit | Nội dung |
| --- | --- |
| 53747af | Sửa tích hợp và giữ quyền workspace sau khi upstream chuyển React vào frontend/. |
| 7cbc49b | API/Flutter báo hết món theo chi nhánh và lịch sử đơn theo tài khoản, kèm kiểm thử. |
| 77d67f0 | Báo cáo đối chiếu web nhóm và kết quả tài khoản ban đầu. |
| 5550c04 | Sửa quyền Manager theo chi nhánh, migration grant cũ và kiểm thử truy cập. |
| a72f2d1 | Workspace Manager trong Flutter, chọn vai trò trên điện thoại và kiểm thử giao diện. |
