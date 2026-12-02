> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# DineFlow · Yêu cầu và kiểm toán ban đầu

Ngày 20/11/2026. Phạm vi triển khai cục bộ gồm Flutter, Laravel và SQL. Nhánh làm việc là `codex/qr-restaurant-flow`.

| Luồng | Hiện trạng lúc kiểm toán | Tiêu chí nghiệm thu |
|---|---|---|
| Danh tính | Firebase ID token; backend có UID, grants và chi nhánh. Flutter còn sáu giá trị vai trò. | Chỉ Staff, Kitchen, Admin vào workspace. Khách được duyệt ở từng phiên bàn. |
| Menu và đặt món | Giá, tùy chọn và idempotency đã do Laravel xử lý. Đường dẫn QR phiên cũ mang quyền truy cập. | QR chỉ định vị bàn. Hai khách cùng bàn có thể đặt riêng và xem tổng chung sau khi được duyệt. |
| Theo dõi | Backend có số phiếu theo ngày kinh doanh, vị trí thực và ETA có điều kiện. Flutter giấu theo dõi sau icon hóa đơn. | Đơn của bàn ở điều hướng chính, sau khi đặt tới ngay màn hình này. Hiện ETA khi có đủ mẫu. |
| Phục vụ và bếp | Có API nhận đơn và chuyển trạng thái từng món. Danh sách bếp và bàn theo chi nhánh. | Staff nhận yêu cầu tại bàn. Kitchen thấy phiếu và thao tác đúng thứ tự. |
| Thu tiền | Luồng cũ cập nhật paid theo đơn. Đã có mã cho hóa đơn phiên nhưng chưa nối vào routes. | Chốt tiền ở server, duyệt giao dịch, chống xác nhận trùng; dữ liệu demo chỉ ở local/test. |
| Quản trị | Có catalog, grants, số liệu doanh thu. Admin toàn cục trong một database. | Bộ dữ liệu độc lập cho mỗi nhà hàng, đối soát doanh thu và hoàn tiền trước phát hành. |
| Khả năng vận hành | Polling và hàng đợi push SQL; FCM cần cấu hình thiết bị. Backend log độc lập. | Web phải vận hành được khi push không đến. Cần rehearsal khôi phục, giám sát và E2E trên thiết bị. |

Trình tự triển khai là ràng buộc QR theo danh tính, chốt hóa đơn, điều hướng khách và nhân viên, rồi kiểm thử nghiệp vụ, responsive và điều kiện phát hành. Giữ dữ liệu hiện hành, các mã đơn và số phiếu đã cấp. React cũ được giữ để đối chiếu trong đợt này.
