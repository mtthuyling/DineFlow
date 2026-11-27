# Đối chiếu web nhóm và app DineFlow — 27/11/2026

## Nguồn đã kiểm tra

- DineFlow origin/main ở commit 51c6e01, đã hợp nhất vào codex/qr-restaurant-flow bằng commit fe7fa9b.
- Web nhóm phanhoailinh1603/BTL_Web_GROUP5 ở commit a5be731, lấy bản mới vào thư mục .rebuild-check/reference-web.
- Các thay đổi React trước khi pull được lưu ở stash codex-pre-pull-2026-11-27 và phục hồi sang frontend/. Hai xung đột xác thực được xử lý theo logic cấp quyền rõ ràng của bản cục bộ, đồng thời giữ hàm cập nhật trạng thái món mới từ origin.
- Giữ bảng màu cam mới từ origin/main.

## Chức năng được chuyển vào Flutter

### Bếp báo món tạm hết theo chi nhánh

Trong workspace Bếp, nhấn biểu tượng thực đơn bên cạnh nút tải lại. Tìm món, nhấn công tắc và xác nhận để báo hết hoặc mở bán lại. Có phân trang, trạng thái đang ghi, lỗi và thử tải lại. Giữ nguyên giá trị trên giao diện nếu ghi thất bại.

API GET/PATCH branches/{branch}/kitchen/availability chỉ cho Kitchen và Admin, kiểm tra phạm vi chi nhánh ở server. Thay đổi chỉ ghi branch_menu_items. Giữ trạng thái ngừng bán toàn nhà hàng và danh mục. Thực đơn khách tự làm mới sau mỗi 20 giây; API báo giá và đặt đơn kiểm tra trạng thái mới tại thời điểm yêu cầu. Tùy chọn topping theo chi nhánh chưa được chuyển từ web.

### Lịch sử đơn theo tài khoản

Khách đã đăng nhập mở biểu tượng lịch sử trên thanh đầu của thực đơn. Danh sách lấy từ server, có phân trang, kéo để tải lại và xem chi tiết món, tùy chọn, số lượng, giá, tổng tiền. Thời gian trả bằng ISO UTC và hiển thị theo giờ thiết bị.

GET customer/orders và GET customer/orders/{order} xác thực Firebase, giới hạn theo placed_by. Không cần QR còn hiệu lực để xem lại đơn đã thanh toán hoặc khi phiên bàn kết thúc. Tài khoản khác nhận 404 khi hỏi mã đơn của người khác. Hồ sơ khóa vẫn bị từ chối. Đơn cũ không có placed_by không được tự gán quyền sở hữu.

## Lỗi được xử lý

- Sau pull, React gọi canOpenWorkspace bằng role chuỗi trong khi hàm nhận hồ sơ User. Đã sửa nơi gọi và giữ hàm canUpdateOrderItemStatus mới để build lại được.
- KDS mobile ghi nhãn Thông báo cho bộ lọc overdue. Đã đổi thành Quá hạn.
- Khách có trạng thái bàn lưu sẵn nhưng thiếu cấu hình API có thể dereference null khi tạo khóa giỏ. Đã chặn bằng hasApi.
- Laravel thực tế trả 500 do MySQL đang dừng. Đã khởi động MySQL XAMPP hiện có và kiểm tra migrations đều Ran. Đây là khắc phục môi trường cục bộ.

## Tài khoản thực tế

Đã thử mật khẩu do người dùng cung cấp qua Firebase REST, chỉ ghi kết quả và không lưu token.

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
| Manager riêng theo chi nhánh | Role manager cũ đang chuẩn hóa thành staff. Chưa có workspace quản lý với đầy đủ quyền báo cáo, kho và lịch ca như web nhóm. |
| Kho, nhập hàng, kiểm kê, chuyển kho, định mức | Chưa chuyển sang backend/Flutter DineFlow. |
| Voucher, hội viên, tích điểm, CRM | Chưa chuyển luồng tính toán và sổ giao dịch từ web nhóm. |
| POS, ca làm, tin tức, khuyến mãi, trợ lý AI | Chưa chuyển toàn bộ. |
| Phát hành thương mại | Cần nghiệm thu tài khoản thật, thanh toán thật, tải cao điểm, phục hồi dữ liệu và native Android/iOS trước khi phát hành. |

## Kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Laravel | 63 test đạt, 923 assertions. Có ca chặn đặt đơn khi món hết sau khi khách lấy báo giá, kiểm tra quyền khác chi nhánh và đọc lịch sử sau đóng bàn. |
| PHP Pint | Ba file PHP mới đạt quy tắc định dạng. |
| Flutter | 34 test đạt. Analyzer sạch trước build Web. Có test hộp xác nhận, hủy thao tác, cập nhật thành công, lưu thất bại và lịch sử không cần QR. |
| Flutter Web | Build JavaScript thành công. Wasm dry run còn cảnh báo google_identity_services_web. |
| Chrome | Mở Flutter, đọc catalog/ảnh từ Laravel thật, vào thực đơn, mở chi tiết và giữ liên kết bàn khi chuyển tới đăng nhập đều đạt. |
| React | npm ci theo lockfile mới, 7 test đạt và build thành công. Lint còn cảnh báo của code web, bundle chính khoảng 1,23 MB trước gzip. |
| Android | Gradle assembleDebug thành công qua ổ X, JDK Android Studio và giới hạn heap 2 GB/2 worker. Còn cảnh báo KGP/Gradle deprecated. Bản debug dùng API 10.0.2.2 cho emulator; chưa chạy E2E trên thiết bị. |

E2E các vai trò với tài khoản thật dừng ở bước xác minh email. Các kiểm thử phân quyền và hai màn mới dùng dữ liệu thử và HTTP mock; kiểm tra catalog trên Chrome dùng MySQL cục bộ thật.
