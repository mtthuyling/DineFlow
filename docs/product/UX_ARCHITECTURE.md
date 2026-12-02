> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# DineFlow · Luồng thao tác

## Khách tại bàn

1. Quét QR in tại bàn. Flutter giữ địa chỉ `#/table?branch=…&session=…` qua đăng nhập và tải lại. Khách có thể duyệt thực đơn công khai ngay từ màn hình đầu.
2. Tài khoản Firebase đã xác minh email xin vào phiên bàn. Nhân viên mở đúng bàn, đối chiếu người tại bàn rồi duyệt yêu cầu ở **Thông báo**. Cùng một bàn có thể có nhiều người được duyệt.
3. Chọn món, số lượng, tùy chọn và ghi chú. Giỏ nằm trên thanh điều hướng. Laravel báo giá trước bước xác nhận. Món hết hoặc đổi giá cần kiểm tra lại giỏ.
4. **Đơn của bàn** nằm ngay cạnh **Menu**. Khách xem chung các lần gọi món của phiên, giá, mã đơn, số phiếu, số đơn phía trước và thời gian cập nhật. Sau khi Staff nhận đơn mới có số phiếu. Khi thiếu lịch sử hoàn thành, giao diện giải thích vì sao chưa có số phút chờ.
5. **Thanh toán** hiển thị tổng, số tiền chưa trả và chi tiết từng món với số lượng, đơn giá và thành tiền. Khi món đã phục vụ, khách chọn tiền mặt hoặc VietQR. Nhân viên xác nhận tiền đã nhận. Bản local hiển thị rõ tài khoản demo. **Hỗ trợ** gửi yêu cầu đến nhân viên của chi nhánh.

| Workspace | Điều hướng và công việc chính |
|---|---|
| Khách | Menu · Đơn của bàn · Thanh toán · Hỗ trợ. Bấm Đơn của bàn một lần từ Menu để xem hàng đợi. |
| Staff | Bàn · Đơn hàng · Thông báo · Tài khoản. Từ bàn mở phiên, đối chiếu QR. Từ đơn nhận phiếu hoặc xác nhận phục vụ. Từ thông báo duyệt người tham gia, xử lý hỗ trợ và thu tiền. |
| Kitchen | Chờ làm · Đang làm · Hoàn thành · Thông báo trên màn hẹp. Màn rộng đặt các cột chế biến cạnh nhau. Phiếu hiển thị bàn, số phiếu, số lượng, ghi chú, thời gian và hành động phù hợp. |
| Admin | Tổng quan · Vận hành · Báo cáo · Quản lý · Tài khoản. Màn rộng có danh mục bên trái. Chọn chi nhánh trước khi vận hành. Chuyển workspace trong cùng phiên Firebase. Mở QR cố định tại Bàn để in trực tiếp trên Web. Dashboard có trạng thái chi nhánh và xu hướng doanh thu bảy ngày từ Laravel. |

Giỏ giữ lựa chọn khi đổi tab. Với thành viên bàn đã duyệt, app lưu bản nháp gồm món, tùy chọn, số lượng và ghi chú trên thiết bị theo API nhà hàng, UID và mã thành viên phiên. Khi quét lại đúng bàn, Laravel xác minh quyền rồi Flutter phục hồi giỏ. Báo giá và quyền đặt món luôn được kiểm tra lại. Nếu đã gửi mà mất phản hồi, cùng người đặt và cùng báo giá dùng lại khóa idempotency đã lưu. Link theo dõi đã xác nhận được lưu theo UID trên thiết bị. Kết nối lại hoặc mở lại app sẽ cần Laravel kiểm tra quyền phiên bàn. Thực đơn xem tự do và phiên có quyền đặt món dùng hai trạng thái riêng.

## Cơ sở thiết kế

Ảnh và tùy chọn món phục vụ quyết định trước khi thêm vào giỏ. Màn chờ dành vị trí dễ tìm cho tiến độ và ước tính. [ShopeeFood Merchant và iPOS](https://merchant.shopeefood.vn/edu/article/lien-ket-thuc-don-shopeefood-tren-iposvn) · [Uber Eats Help](https://help.uber.com/en/ubereats/restaurants/article/my-order-is-taking-longer-than-expected?nodeId=806a44b4-2cdc-46c8-bcb8-17a7e5c054c0)

Danh sách bàn ưu tiên việc đang cần phục vụ. KDS gom phiếu theo công đoạn và thời gian chờ. Ảnh demo và giao diện được tạo riêng cho DineFlow. [MISA CUKCUK](https://helpv2.cukcuk.vn/vi/kb/thiet-lap-so-do-ban-3) · [Toast KDS](https://pos.toasttab.com/hardware/kitchen-display-system) · [Lightspeed KDS](https://k-series-support.lightspeedhq.com/hc/en-us/articles/22708154090267-Using-the-Kitchen-Display-System-2-0) · [Bài tổng hợp FPT do chủ dự án cung cấp](https://fpt.vn/tin-tuc/top-9-phan-mem-quan-ly-nha-hang-mien-phi-hieu-qua-nhat-2025-13298.html)
