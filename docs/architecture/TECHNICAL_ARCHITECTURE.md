# DineFlow · Kiến trúc vận hành

Flutter dùng Riverpod, GoRouter và Dio. Laravel xác minh Firebase ID token và sở hữu toàn bộ giao dịch SQL. Mỗi nhà hàng chạy một Laravel deployment với hostname, database, APP_KEY và cấu hình nhận tiền riêng. `RequireRestaurantHost` kiểm tra hostname trước khi xử lý API. Production lấy host từ cấu hình DineFlow hoặc APP_URL. Cùng một UID có thể có quyền khác nhau ở hai database. Chi nhánh được kiểm tra tiếp tại API và truy vấn tài nguyên.

## Danh tính và phạm vi

| Chủ thể hoặc workspace | Quyền thực thi |
|---|---|
| Khách đã xác minh | Xin tham gia bàn, sau khi duyệt xem và đặt món chung trong phiên bàn, gọi nhân viên, yêu cầu hóa đơn. |
| Staff | Bàn, duyệt khách, nhận đơn, hàng đợi, phục vụ, xác minh tiền của chi nhánh được gán. |
| Kitchen | Phiếu bếp và tiến độ chế biến tại chi nhánh được gán. |
| Admin | Quản trị nhà hàng, chi nhánh, nhân sự, thực đơn, bàn, báo cáo, nghiệp vụ. Khi chọn Staff hoặc Kitchen, API dùng quyền workspace đang chọn. |

`GET /api/v1/auth/me` trả vai trò chính, danh sách workspace, vai trò đang hoạt động và các chi nhánh theo vai trò. `X-DineFlow-Role` chọn trong các quyền phía Laravel. UID mới có hồ sơ khách với role rỗng. Đăng ký Staff/Kitchen chỉ tạo yêu cầu chờ Admin duyệt. Các giá trị cashier/manager cũ được ánh xạ sang Staff, customer sang hồ sơ khách. Dữ liệu lịch sử giữ tại chỗ. Khi sửa quyền lần đầu, Laravel chụp các quyền hiện hữu theo từng vai trò và chi nhánh. Tài khoản bị khóa hoặc phiên Firebase bị thu hồi bị từ chối. `access_audit_events` ghi tác nhân, tài khoản được sửa và thay đổi về trạng thái, vai trò hoặc chi nhánh trong cùng transaction. Khi gửi lại một quyết định hay thay đổi đã áp dụng, không tạo thêm bản ghi. Dữ liệu chỉ gồm ID Laravel và thông tin về quyền.

## Hợp đồng nghiệp vụ

Các đường dẫn sau có tiền tố `/api/v1`.

| Hoạt động | API và ràng buộc |
|---|---|
| Thương hiệu và catalog | GET /restaurant, /branches, /menu-items, /menu-categories và /menu-photos/{dish}. Admin cập nhật hồ sơ qua PUT /admin/restaurant. |
| QR và thành viên | QR in riêng theo bàn gồm ULID và HMAC ràng buộc chi nhánh, bàn và phiên bản. POST /customer/join kiểm tra chữ ký, chi nhánh, bàn mở và danh tính. Nhân viên có quyền tại bàn được nối phiên, các khách khác chờ duyệt. Mỗi quyền tham gia gắn với một UID và một phiên. |
| Gọi món | POST /order-quotes và /orders yêu cầu Firebase và X-Table-Session của thành viên. Server xác định bàn, giá, tùy chọn, tình trạng còn món và kiểm tra quote_version. Idempotency-Key cùng nội dung trả lại biên nhận cũ. Dữ liệu order_items lưu giá tại lúc đặt. |
| Theo dõi | GET /customer/session trả các lượt gọi món, số tiền và yêu cầu hỗ trợ của phiên. GET /orders/{order} và /branches/{branch}/queue hiển thị snapshot hàng đợi theo quyền. |
| Phục vụ | GET /branches/{branch}/service-desk, duyệt thành viên, giải quyết hỗ trợ, nhận đơn, xác nhận đã phục vụ. KDS cập nhật từng món qua API theo chi nhánh. |
| Thanh toán | POST /customer/payments tạo hóa đơn tiền mặt hoặc chuyển khoản. POST /branches/{branch}/payments/{payment}/confirm yêu cầu nhân viên đã xác minh. Hoàn tiền yêu cầu Admin, lý do, số tiền và mã đối soát. |
| Báo cáo | GET /admin/branches/{branch}/reports/revenue lọc theo ngày Việt Nam. Phân biệt tổng thu theo phương thức, hoàn tiền, doanh thu thuần và đơn trong kỳ. Dashboard lấy KPI hôm nay, trạng thái chi nhánh và doanh thu thuần bảy ngày tới ngày hiện tại. Báo cáo lọc theo khoảng ngày và hiển thị dãy tối đa bảy ngày cuối kỳ, bao gồm ngày bằng 0. |

## Khóa và hàng đợi

Mọi thay đổi ảnh hưởng thứ tự khóa chi nhánh trước khi khóa các bản ghi liên quan. Bảng đếm theo (chi nhánh, ngày kinh doanh ở Asia/Ho_Chi_Minh) và unique constraint trên phiếu bảo vệ việc cấp số. Đơn được nhận mới có số. Số đã cấp cho đơn hủy vẫn nằm trên đơn. Đơn hẹn tương lai có thời điểm đủ điều kiện riêng. Đơn chờ qua nửa đêm vẫn được tính theo thứ tự thực tế. Backend đếm các đơn đủ điều kiện đang trước đơn đang xem. ETA dùng thời gian chế biến và khoảng hoàn thành thực tế trong bảy ngày của chi nhánh, yêu cầu ít nhất ba mẫu hợp lệ. Ngưỡng sắp tới lượt là tối đa hai đơn phía trước.

Laravel lưu sự kiện gần đến lượt và sẵn sàng trong SQL. Delivery theo sự kiện và thiết bị có khóa chống trùng. Khi chưa xác định FCM đã nhận, trạng thái giao hàng được lưu để đối chiếu. Client tiếp tục đọc snapshot qua polling. Số phiếu, trạng thái và tiền đều dùng chung orders và order_items. Không cần một bản sao đơn trong Firestore.

## Hóa đơn và tương thích

Phiên bàn giữ payment_lock_id. Laravel khóa các đơn đủ điều kiện và chụp danh sách đơn cùng số tiền. Yêu cầu đang chờ có thể hủy để gọi thêm. Nhân viên kiểm tra tiền mặt, hoặc số tiền và mã giao dịch chuyển khoản. Một giao dịch chỉ được hạch toán một lần. VietQR được tạo tại máy chủ từ số tiền và nội dung hóa đơn. Chưa có webhook ngân hàng. Hoàn tiền thủ công ghi sổ khi nhân viên có quyền đã đối soát việc hoàn thực tế.

Các migration bổ sung grants nhiều vai trò, đăng ký/thiết bị, bộ đếm và sự kiện hàng đợi, thành viên bàn, hóa đơn và giao dịch, grants theo chi nhánh, hồ sơ nhà hàng và nhật ký thay đổi quyền. Cột mới cho lịch sử cũ có mặc định hoặc cho phép null. QR phiên cũ chỉ còn dùng xin vào đúng phiên còn hiệu lực. Khi nâng cấp cần phát hành client và backend phối hợp vì client gọi món ẩn danh cũ phải chuyển sang xác thực thành viên. Hướng dẫn vận hành và rollback trong [điều kiện phát hành](../release/PRODUCTION_READINESS.md).
