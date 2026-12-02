> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# E‑Menu, phiên bàn và báo giá

| Thao tác | API | Quyền |
| --- | --- | --- |
| Tìm món, lọc danh mục, chọn chi nhánh | `GET /api/v1/branches`, `GET /api/v1/menu-categories?branch_id=…`, `GET /api/v1/menu-items?branch_id=…&category_id=…&search=…` | Khách, theo menu đang phục vụ của chi nhánh |
| Xem bàn và phiên đang hoạt động | `GET /api/v1/branches/{branch}/tables` | Phục vụ, thu ngân, quản lý được gán chi nhánh hoặc admin |
| Tạo hoặc sửa bàn, ngừng sử dụng | `POST /api/v1/branches/{branch}/tables`, `PATCH /api/v1/branches/{branch}/tables/{table}` | Quản lý được gán chi nhánh hoặc admin |
| Mở hoặc đóng phiên | `POST …/tables/{table}/sessions`, `POST …/tables/{table}/sessions/{session}/close` | Cùng quyền với xem bàn |
| Kiểm tra giỏ và giá | `POST /api/v1/order-quotes` | Mã phiên đang hoạt động và đúng chi nhánh |
| Xác nhận đặt món | `POST /api/v1/orders` | Mã phiên đang hoạt động, đúng chi nhánh, phiên bản báo giá và idempotency key |

1. Nhân viên đăng nhập và mở phiên bàn. API phát mã ngẫu nhiên 48 ký tự hex, trả mã một lần và lưu SHA-256. Phiên hết hạn sau bốn giờ hoặc khi nhân viên đóng phiên. Nếu mất mã, đóng phiên cũ rồi mở phiên mới.
2. Khách mở E‑Menu, chọn chi nhánh, thêm món và nhập mã trong giỏ. Request gửi `X-Table-Session` cùng `branch_id` và `items`. Flutter hiện gửi `menu_item_id` và `quantity`; API cũng nhận tùy chọn món theo [hợp đồng Flutter](../../backend/README.md).
3. API xác thực phiên, chi nhánh, trạng thái món và giới hạn giỏ. API đọc giá theo chi nhánh rồi trả tên bàn, từng dòng và tổng VND. Giá xem trước có thể thay đổi trước lúc đặt.
4. Khi khách xác nhận, app gửi lại giỏ kèm `quote_version` và header `Idempotency-Key` (32 ký tự hex). Laravel khóa hàng bàn, kiểm tra phiên và giá trong transaction, ghi đơn `pending_confirm` cùng tên món, số lượng và giá tại thời điểm đặt. Trả `201` và mã đơn. Giá thay đổi trả `409` để khách kiểm tra lại.
5. Trong cùng phiên còn hiệu lực, gửi lại cùng key và cùng nội dung nhận mã đơn cũ với `200`. Cùng key và nội dung khác trả `409`. App giữ key trong hộp thoại khi cần thử lại sau lỗi mạng. Nếu tải lại trang hoặc phiên đã hết hạn khi chưa nhận phản hồi, nhờ nhân viên kiểm tra đơn trước khi gửi mới. QR, size/topping, thanh toán và điều phối bếp vẫn trong backlog.

Quản trị viên và quản lý có thể tạo bàn qua giao diện sau khi `/auth/me` trả đúng role. Muốn dùng API quản lý bàn với Firebase thật, cấu hình ADC và ánh xạ UID đã xác minh theo [checklist](05-firebase-checklist.md). Laravel feature tests thay bộ xác minh token ở biên SDK để tập trung kiểm tra quyền, phiên và giá trên database thử nghiệm.
