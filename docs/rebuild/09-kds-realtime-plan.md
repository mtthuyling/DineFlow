> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Milestone 3 · Bếp, realtime và thông báo

REST hàng đợi và cập nhật món đã được triển khai, kiểm thử với Firebase mock. Nghiệm thu tích hợp vẫn cần ca Firebase thật với email đã xác minh, `staff` tại `b-q1`, kiểm tra phạm vi chi nhánh và trạng thái locked. Luồng khách từ E‑Menu đến mã đơn trên Chrome cũng chờ nghiệm thu.

## 1. Hàng đợi bếp

- Phục vụ xác nhận `pending_confirm → received` trong chi nhánh của mình. Bếp chỉ thấy đơn đã nhận. Bếp cập nhật từng món `pending → preparing → ready`; phục vụ xác nhận giao món. Mỗi bước kiểm tra trạng thái trước và khóa hàng khi ghi.
- API hàng đợi lọc chi nhánh và trạng thái, trả bàn, món, số lượng, lựa chọn và ghi chú. Tách trạm bếp và nối KDS Flutter thuộc đợt tiếp theo.
- Kiểm thử: tài khoản bếp đọc đúng chi nhánh, không xác nhận thay phục vụ, yêu cầu trùng không làm lùi trạng thái, thao tác đồng thời chỉ tạo một lần chuyển trạng thái.

## 2. Realtime

- Ghi sự kiện vào outbox trong cùng transaction với đơn hoặc thay đổi món. Worker phát sự kiện qua kênh Reverb private theo chi nhánh sau commit. Auth endpoint dùng UID và phạm vi chi nhánh từ Laravel.
- KDS đọc snapshot khi mở, dùng event để cập nhật và tải bù khi reconnect. Dùng ID/version để bỏ sự kiện trùng và tránh trạng thái cũ ghi đè trạng thái mới. Kiểm thử mất kết nối và quyền subscribe chi nhánh khác.
- Chạy Reverb và worker cục bộ trên Windows. Firebase Auth tiếp tục cung cấp danh tính. [Laravel Broadcasting](https://laravel.com/docs/12.x/broadcasting)

## 3. Thông báo

- Khi toàn bộ món cần giao sẵn sàng, đưa thông báo vào hàng đợi theo vai trò và chi nhánh. Bắt đầu bằng badge hoặc thông báo trong app, rồi thêm FCM theo thiết bị đã opt-in.
- Payload chỉ mang loại sự kiện và ID đơn. UI đọc chi tiết từ API có quyền. Kiểm thử thông báo trùng, token rotate, đăng xuất và từ chối quyền thông báo.

Tiếp theo là realtime rồi thông báo. Dùng dữ liệu thử cục bộ để nghiệm thu.
