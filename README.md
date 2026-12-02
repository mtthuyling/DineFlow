# DineFlow — Web và ứng dụng di động

DineFlow dùng **React + TypeScript** cho cùng một giao diện Web, Android và iOS; **Capacitor** đóng gói ứng dụng; **Laravel** quản lý dữ liệu và phân quyền; **Firebase Authentication** xác thực danh tính.

Frontend chính thức: `frontend/`. Backend: `backend/`. Mã Flutter đã được chuyển nghiệp vụ sang React và loại khỏi cây nguồn được Git quản lý. Font và giấy phép được giữ tại `frontend/public/fonts/`; SDK trên máy, dữ liệu và cấu hình riêng của nhóm được bảo toàn.

## Chức năng

- **Khách hàng:** QR bàn, đăng nhập/đăng ký, xác minh email, yêu cầu vào bàn và chờ duyệt, thực đơn/tìm kiếm/danh mục/tùy chọn, báo giá từ server, giỏ món, đặt đơn chống trùng, theo dõi tiến độ, hỗ trợ, lịch sử riêng và thanh toán.
- **Phục vụ:** bàn/QR, mở phiên, duyệt khách, tạo/thêm món, nhận đơn/gửi bếp, mang món/phục vụ, tiền mặt/đối chiếu chuyển khoản, đóng phiên.
- **Bếp:** hàng chờ, chế biến từng món, hoàn thành/lịch sử, thời gian đã chờ và báo hết món theo chi nhánh.
- **Admin:** Dashboard dữ liệu thật, nhân sự, checkbox cấp/thu hồi Staff–Kitchen–Admin, thời hạn, phạm vi chi nhánh, khóa tài khoản, nhật ký, bàn/QR, thực đơn/tùy chọn/giá chi nhánh, danh mục, chi nhánh, duyệt đăng ký và báo cáo.
- Điều hướng 5 tab theo workspace trên điện thoại, sidebar desktop, đổi workspace không đăng nhập lại, safe area, bàn phím, nút Back, camera, trạng thái offline và cập nhật dữ liệu tự động.

`manager` và `cashier` cũ được giữ tương thích tại backend; Staff là mã API tương ứng Waitstaff. Customer không được quản trị như vai trò nhân viên.

## Phân quyền

Laravel DB là nguồn quyền có thẩm quyền. Các bảng `user_roles`, `workspace_branch_grants`, `roles`, `permissions`, `role_permissions` và `access_audit_events` được tái sử dụng/mở rộng, không tạo bộ quyền client song song.

Admin tích thêm vai trò, chọn chi nhánh và thời hạn **lâu dài / trong ngày Việt Nam / khoảng tùy chỉnh**, rồi lưu. Nhân viên thấy workspace mới sau đồng bộ tối đa khoảng 15 giây hoặc khi lấy lại focus. Thu hồi có hiệu lực ngay với API; giao diện tự về workspace còn hợp lệ. Admin muốn trực tiếp làm phục vụ/bếp cũng phải được cấp vai trò đó. Server ngăn khóa hoặc thu hồi Admin thường trực cuối cùng.

`X-DineFlow-Role` chỉ chọn quyền đã được cấp, không tự cấp quyền. Laravel còn kiểm tra Firebase token, trạng thái tài khoản, permission, chi nhánh và quyền tham gia/sở hữu tài nguyên. localStorage/Firestore không thể mở quyền nội bộ trong ứng dụng này.

## Chạy và kiểm thử

Xem [hướng dẫn React + Capacitor](docs/RUN_REACT_CAPACITOR.md).

- Web: trong `frontend`, chạy `npm ci`, cấu hình `.env.local`, rồi `npm run dev:web`.
- Laravel: cấu hình `.env`/Firebase Admin, chạy `php artisan migrate` rồi mở server cổng 8000. Giữ nguyên APP_KEY đang dùng; không migrate:fresh trên dữ liệu nhóm.
- Kiểm tra: `npm test`, `npm run test:browser`, `npm run build`; backend `php artisan test`.
- Android: JDK 21 và SDK 36, `npm run android:build`. APK thử nghiệm tại `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.
- Phát hành: `npm run build:production` hoặc `npm run android:release` kiểm tra URL HTTPS. iOS cần macOS/Xcode và signing; không xem việc tạo project là đã build iOS.

## Trạng thái nghiệm thu

Luồng trình duyệt thật gọi Laravel/SQLite riêng đã kiểm tra: cấp/thu hồi/hết hạn quyền, chuyển workspace, cách ly chi nhánh, bảo vệ Admin cuối, QR/duyệt bàn, báo giá/đặt đơn, mất phản hồi rồi tải lại/gửi lại không tạo trùng, KDS/phục vụ, tiền mặt, VietQR demo được xác minh thủ công, đóng phiên và quản trị món/giá/tạm hết.

**Chưa được coi là phát hành production:** nhóm đang chờ nhóm trưởng xác nhận URL HTTPS Laravel. Link Vercel đã cung cấp là frontend, `/api/v1/branches` trả 404. Cần cấu hình URL thật, CORS, tài khoản Firebase đã xác minh, OAuth native/FCM và thông tin ngân hàng thật. Không báo các bài kiểm tra fixture là đăng nhập hay chuyển tiền trên hệ thống thật.

Không thay đổi domain/DNS/Vercel Project, không tạo dịch vụ trả phí, không tự merge main hoặc đổi Git identity. Toàn bộ công việc được bàn giao lên `Hoang-Lam` theo yêu cầu mới nhất; nhánh feature được dùng trong quá trình triển khai. Review bằng PR, không tự merge main.

- [Báo cáo migration và bằng chứng](docs/REACT_CAPACITOR_MIGRATION.md)
- [Chuẩn bị production](docs/release/PRODUCTION_READINESS.md)
- [API và backend](backend/README.md)
- [GitHub CI và Vercel checks](docs/CI_DEPLOYMENT_CHECKS.md)
