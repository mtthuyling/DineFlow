# React + Capacitor migration — 01/12/2026

## Milestone 1: kiểm tra repository

Nhánh làm việc: `feature/react-capacitor-dynamic-rbac`, từ `87ef0ce` trên Hoang-Lam. Đã fetch origin; main ở `51c6e01`. Git status sạch trước khi tạo nhánh. Giữ nguyên Git identity Lâm Trần Nguyễn Hoàng và các remote origin/personal. Không có AGENTS.md trong cây dự án được theo dõi.

### Kiến trúc đang tồn tại

| Thành phần | Hiện trạng | Quyết định migration |
| --- | --- | --- |
| frontend/ | React 19, TypeScript, Vite 8; Capacitor 8.6 đã có Android, app ID com.dineflow.app, webDir dist | Tái sử dụng, giữ màn đăng nhập và thiết kế thương hiệu. |
| React auth | Firebase Auth + hồ sơ quyền Firestore | Chuyển quyền có thẩm quyền sang Laravel; không tin localStorage. Không tự ghi lại quyền Firestore/Custom Claims production. |
| React nghiệp vụ | RestaurantContext dùng dữ liệu khởi tạo/localStorage + Firestore realtime | Chưa tương đương API Laravel. Cần chuyển từng luồng; không được gọi đây là production parity. |
| React nhân sự | QuanLyNhanSu sửa danh sách mẫu df_staff_list trên trình duyệt | Thay bằng API Admin thật, bao gồm audit và thời hạn. |
| Laravel | Firebase token verifier, MySQL nghiệp vụ, scoped grants, QR/table sessions, participants, quote/idempotency, hàng chờ, thanh toán, báo cáo | Tái sử dụng. Không migrate:fresh. |
| Flutter mobile/ | Client Laravel riêng; có luồng nghiệp vụ mà React chưa nối server | Chỉ xóa sau khi React thay thế và kiểm thử các luồng bên dưới. |
| CI | React, Laravel/MySQL, Flutter | Giữ Flutter checks trong thời gian chuyển đổi; bỏ sau khi hoàn tất parity. |

### Danh sách Flutter cần chuyển sang React

| Nhóm | API/tính năng có sẵn | Tiêu chí trước khi xóa Flutter |
| --- | --- | --- |
| Auth/workspace | auth/me, active-role header, scope từng role, polling/reload khi resume | Đăng nhập một lần, chuyển workspace, thu hồi cập nhật UI và server. |
| Nhân sự | admin/branches/{branch}/staff, staff/{user}, workspaces GET/PUT | Checkbox ghi server thật; giữ scope; bổ sung thời hạn/audit/Admin và bảo vệ Admin cuối. |
| Catalog | branches, menu-categories, menu-items, sizes/toppings/ingredients | Tìm kiếm/phân trang/chi tiết và quote dùng giá server. |
| Bàn/QR | tables CRUD, table QR, open/close session, signed locator | QR cũ không truy cập phiên đã đóng; URL theo domain cấu hình. |
| Customer | join, session, support, quotes, orders, customer/orders | Duyệt khách, đặt đơn chống trùng, theo dõi và lịch sử độc lập QR. |
| Phục vụ | service-desk, approve participant, resolve support, receive/dispatch/serve/cancel | Duyệt khách và phục vụ theo trạng thái server; không giả thành công. |
| Kitchen | kitchen/orders, item preparing/ready, availability GET/PATCH | KDS đúng scope, báo hết món theo chi nhánh. |
| Hàng chờ/push | queue, order sequence, push registrations/outbox | STT server, không tiết lộ khách khác, không tự đưa ETA thiếu dữ liệu. |
| Thanh toán | request/cancel/confirm/refund, receipt và VietQR | Xác minh thực thu, không tự coi nhấn đã chuyển là đã thanh toán. |
| Quản trị | catalog/branch/personnel CRUD, restaurant, revenue, registrations | Không dùng seed hoặc localStorage làm số liệu production. |

### Sai lệch phân quyền cần xử lý

EmployeeRoles hiện ngầm mở Staff/Kitchen cho mọi Admin; yêu cầu mới không cho phép điều đó. Đây là thay đổi hành vi có chủ đích, cần regression tests. Các bảng user_roles, workspace_branch_grants và access_audit_events đã tồn tại; sẽ mở rộng, tránh tạo nguồn quyền thứ hai. Manager legacy cần giữ tương thích và chuyển đổi rõ ràng, không tự biến thành Admin. Quyền hỗ trợ hiện là thủ công, chưa có starts_at/expires_at.

### Vercel và môi trường

Không tìm thấy vercel.json trong source hiện tại. Build React: npm ci, npm run build, output frontend/dist; nếu Vercel Root Directory là frontend thì output dist. Root Directory/env/branch restrictions của Vercel là cấu hình ngoài repository, chưa có bằng chứng truy cập. Không kết luận lỗi merge GitHub là lỗi Vercel Hobby. Chưa thay domain/DNS/project hoặc triển khai production.

VITE_API_URL trong example hiện là loopback, chưa có URL HTTPS production được xác nhận. Laravel CORS chỉ nhận DINEFLOW_WEB_ORIGINS cấu hình rõ ràng; cần thêm domain Web và Capacitor origin tương ứng khi nghiệm thu. Firebase Authorized Domains và Google sign-in native cũng cần kiểm tra ở Console/cấu hình build. Không dùng credential của nhóm trưởng.

## Tiến độ

### Dẫn chứng hiện tại và bản nháp PR

- 7c05553: audit nguồn, Git và checklist parity.
- 4d1dfb3: API client React/Laravel và 5 targeted tests đạt.
- Trang Nhân sự REST: TypeScript/Vite build đạt; targeted oxlint không có cảnh báo. Chưa có browser E2E cho component mới. Bundle ứng dụng còn cảnh báo kích thước khoảng 1,23 MB trước gzip.
- Chưa chạy lại Laravel/Flutter tests vì các thay đổi hiện tại không sửa backend hoặc Flutter. Chưa build APK mới cho nhánh này; chưa có thay đổi Capacitor để tuyên bố sync/build mới đạt.
- BLOCKED nghiệm thu production: URL Laravel HTTPS chưa xác định. URL Vercel đã cung cấp phục vụ Web, endpoint API được kiểm tra trả 404. Không thay DNS, Vercel, Firebase Console hay dữ liệu production.

PR dự kiến: **WIP: migrate React/Capacitor to Laravel-authoritative operations and dynamic RBAC**. Base main, head feature/react-capacitor-dynamic-rbac. Nội dung hiện tại: audit, client REST an toàn và thay màn nhân sự mẫu bằng API quyền hỗ trợ hiện có. Chưa sẵn sàng merge: còn auth authority migration, parity nghiệp vụ, temporary/Admin grants, navigation, camera/native auth và kiểm thử tích hợp. Không đưa việc xóa Flutter vào PR trước khi checklist parity đạt.

01/12: URL người dùng cung cấp https://dine-flow-kappa-sepia.vercel.app/ trả 200 HTML; /api/v1/branches trả 404 text/plain (kiểm tra HTTP thật). Chưa xác nhận URL Laravel production; không dùng URL frontend này thay API.

Đã thêm API client React để tái sử dụng hợp đồng Laravel: Firebase ID token, role header chỉ chọn workspace, participant header, idempotency key giữ nguyên khi refresh 401, không retry mutation 5xx, từ chối kết quả của phiên/workspace cũ, chặn API loopback/HTTP trong production và nhận biết HTML SPA bị cấu hình nhầm thành API. 5 targeted tests đạt; React build đạt. Client này chưa đồng nghĩa các trang đã được chuyển sang REST.

Trang Nhân sự React đã bỏ luồng ghi df_staff_list: dùng Laravel admin/branches và danh sách nhân sự phân trang, mở quyền hiện tại từ server, lưu checkbox Staff/Kitchen qua PUT workspaces với expected_roles để tránh ghi đè. Dialog native hỗ trợ focus/Escape; không đóng khi đang lưu, không báo thành công khi request lỗi. Chưa có UI cấp Admin, thời hạn, audit, tạo nhân sự, quản lý branch grants hoặc khóa tài khoản mới trong component này; các phần đó vẫn thuộc milestone RBAC tiếp theo. Tìm kiếm hiện chỉ lọc trang đang xem, được ghi rõ trên UI. Màn này fail closed khi thiếu URL/API/quyền và không dùng danh sách mẫu dự phòng. Backend kiểm tra Firebase verified email và quyền Admin độc lập với role React/Firestore. Chưa nghiệm thu UI với tài khoản thật; chưa tuyên bố workspace mới tự xuất hiện trên client React khi AuthContext vẫn đọc Firestore.

- [x] Milestone 1: audit source, Git, inventory parity và blocker.
- [ ] Milestone 2: React thay thế đầy đủ các luồng Flutter rồi mới xóa Flutter.
- [ ] Milestone 3: hoàn thiện Capacitor, Android build và thiết bị.
- [ ] Milestone 4: design system, navigation theo workspace, accessibility.
- [ ] Milestone 5: dynamic RBAC, quyền thời hạn, audit và Admin cuối.
- [ ] Milestone 6: tích hợp các luồng nhà hàng qua API thật.
- [ ] Milestone 7: validation, production handoff và PR.

Chưa được xem là migration hoàn tất. Kết quả 70 Laravel/40 Flutter tests của đợt trước không chứng minh React migration đạt; từng thay đổi mới sẽ có kiểm thử riêng.
