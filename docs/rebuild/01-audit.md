> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Audit DineFlow trước khi rebuild

Workspace duy nhất `D:\Các Môn Học\LT thiết bị di động\DineFlow`. `personal` trỏ đến repository được chỉ định, còn `origin` trỏ đến repository nhóm. `git ls-remote --heads personal work` xác nhận SHA `8dc9f2298ec623297dc254e871dd3b824f88e59e` khớp với nhánh `work` cục bộ. `work` là tổ tiên của `main` tại `77ef2ae`. Nhánh `feature/dineflow-v2-mobile-rebuild` tạo từ `main` để giữ đăng ký khách và Google. Hai chỉnh sửa ban đầu ở `TrangDangNhap.tsx` (lời dẫn và nút Google của khách) và `firebase.ts` (Analytics) được giữ nguyên.

| Phần | Hành vi đọc từ code | Hướng dùng lại |
| --- | --- | --- |
| `AuthContext.tsx`, `lib/firebase.ts`, `authProfile.ts` | SDK Firebase thực hiện email/password, đặt lại mật khẩu, khôi phục phiên và đăng xuất khi cấu hình đầy đủ. Web main thêm Google, liên kết Google theo UID và đăng ký customer. `getDocFromServer` đọc quyền từ `users/{uid}`. Guest chỉ là lựa chọn giao diện. | Giữ Firebase UID. Chuyển quyền vận hành sang API theo nhánh. |
| `firestore.rules`, `docs/FIREBASE.md` | Rules repo cho phép đọc hồ sơ của mình và tự tạo đúng `customer/active`; từ chối sửa, xóa, list. Tài liệu cũ mô tả hành vi trước khi thêm đăng ký. Rules đang deploy cần kiểm tra riêng. | Dùng hợp đồng hồ sơ cũ cho công cụ nhập một lần. |
| `RestaurantContext.tsx`, `duLieuKhoiTao.ts`, `types/index.ts` | Chi nhánh, bàn, đơn, menu, voucher, gọi phục vụ, đánh giá và nhật ký đọc/ghi localStorage, có seed mẫu. Chuyển/gộp bàn, tính tiền, cập nhật món, thanh toán và nhật ký chạy ở client. | Dùng lại tên trạng thái, ID tham chiếu và quy tắc hiển thị. Đưa điều kiện nghiệp vụ vào Laravel. |
| `components/customer` | Có tìm/lọc menu, tùy chọn món, giỏ, theo dõi đơn, gọi phục vụ, đánh giá và modal hội viên. Số điểm khởi tạo 0, thiếu sổ điểm. Checkout dùng bộ đếm thời gian và tự gọi `payOrder`. VietQR hiện dùng thông tin mẫu. | Tách xác nhận thanh toán khỏi hiển thị QR và lưu giá tại API. |
| `components/staff`, `components/kitchen` | Sơ đồ bàn, chuyển/gộp bàn, xử lý đơn và cập nhật từng món là luồng demo trên dữ liệu trình duyệt. | Mô hình trạng thái, cảnh báo và thứ tự thao tác dùng được làm test nghiệp vụ. |
| `components/admin` | Có giao diện menu, bàn/QR, chi nhánh, voucher, nhân sự, khách, báo cáo và nhật ký. QR bàn gắn URL có ID bàn. CRUD nhân sự lưu `df_staff_list`; tác vụ này không khóa hay cấp quyền Firebase. Báo cáo dùng dữ liệu cục bộ và số liệu mẫu. | Giữ màn hình khi nối API theo giai đoạn. |
| `vite.config.ts`, `package.json` | Vite dev phát lại toàn bộ payload đơn/bàn/gọi phục vụ từ client qua sự kiện HMR, thiếu xác thực và cô lập chi nhánh. Node test chỉ bao phủ hàm ánh xạ hồ sơ và lỗi auth. | Dùng Reverb private channels và truy vấn bù khi kết nối lại. |
| `dineflow.sql` | Có 17 bảng, 3 view, khóa ngoại vòng giữa bàn và đơn, và lệnh `DROP DATABASE` ở đầu. Chưa có Laravel, migration hay tích hợp với React tại baseline. | Migrations mới trên schema thử nghiệm, nhập dữ liệu bằng chương trình có đối chiếu. Xem [kế hoạch database](04-database-plan.md). |

Rủi ro P0 gồm thao tác thanh toán do client tự xác nhận, mã bàn có thể đoán, sửa đơn và số tiền trong trình duyệt, bộ đếm đơn/voucher có thể xung đột, cùng với thiếu máy chủ kiểm tra quyền và chi nhánh. Lệnh `DROP DATABASE` chưa được chạy.

## Baseline Windows

- React `npm.cmd test` PASS 5/5. `npm.cmd run lint` PASS có 6 cảnh báo. `npm.cmd run build` PASS, Vite cảnh báo bundle JS trên 500 kB.
- Flutter 3.47.5 và Dart 3.13.4. Android Studio JBR 25.0.3. Doctor nhận SDK, build-tools 36.0.0 và platform 37.0. Chưa thấy thiết bị Android kết nối lúc audit.
- Node 24.21.0, npm 11.19.0, PHP 8.3.36 có PDO SQLite/MySQL, Composer 2.11.1. XAMPP cung cấp MariaDB 10.11.16. Cần chạy migration test với engine MySQL mục tiêu.
- Firebase CLI 15.34.2 dùng được với tài khoản đã đăng nhập. FlutterFire CLI 1.4.1 ở cache Pub, chưa nằm trên PATH. Dự án hiện hữu `dineflow-676d8` được xác định từ cấu hình web và truy vấn CLI.
