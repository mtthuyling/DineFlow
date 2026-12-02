> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Audit và bàn giao Backend API DineFlow

Ngày 14/11/2026. Nhánh `feature/dineflow-v2-mobile-rebuild`, HEAD `a4538c4`. Kiểm tra working tree trước khi sửa. Snapshot các thư mục code backend, route, migration, test và tài liệu rebuild ở `.rebuild-check/backend-api-before` trong workspace. Có thể đối chiếu từng tệp hoặc sao chép có chọn lọc từ snapshot khi cần khôi phục. Snapshot nằm trong Git ignore và không chứa `.env`, token hay ADC. Giữ các chỉnh sửa React/Flutter đã có từ đợt trước.

## Đối chiếu code

| Nguồn | Hiện trạng lúc bắt đầu | Kết quả đợt backend |
| --- | --- | --- |
| Firebase và middleware | SDK Firebase kiểm chữ ký, project, thu hồi, disabled và email đã xác minh. Laravel đọc role/status theo UID và chi nhánh theo bảng liên kết. | Giữ nguyên xác minh và nguồn quyền. Bổ sung kiểm thử email chưa xác minh, UID khóa, ma trận API và cấp nhân sự có xác minh. |
| Flutter | Gọi `auth/me`, danh mục, món, bảng bàn/phiên, báo giá và tạo đơn. Giá nguyên VND, mã phiên trong header và key cho retry. | Giữ phương thức, trường đầu vào và response đang dùng. API mới sẵn sàng để tích hợp vào Flutter. |
| React khách | Có tùy chọn kích thước, topping, bỏ nguyên liệu, ghi chú, theo dõi đơn và thanh toán demo. | Danh mục chi nhánh cung cấp tùy chọn. Laravel xác thực lựa chọn, tính giá và lưu snapshot. Khách đọc tiến độ trong phiên bàn. |
| React phục vụ và KDS | Có giao diện danh sách bàn, đơn, luồng chế biến từng món và giao món trên dữ liệu demo. | API Staff và Kitchen tách quyền. Hỗ trợ tiếp nhận, chế biến, hoàn thành, đem món ra bàn, xác nhận đã phục vụ, hủy phù hợp trạng thái và đóng phiên. |
| React Admin | Có màn quản trị chi nhánh, bàn, menu, nhân sự, đơn và báo cáo demo. | Có CRUD dạng tạo, đọc, sửa và ngừng hoạt động cho danh mục, chi nhánh, món và bàn. Nhân sự gán theo UID đã xác minh, có khóa và thay đổi phạm vi. Báo cáo dùng tiền mặt được xác nhận theo ngày và chi nhánh. |
| Schema | Migrations Laravel dùng `users`, `user_branches`, danh mục, món, bảng tùy chọn, bàn, phiên, đơn và snapshot dòng món. `dineflow.sql` là schema React legacy có lệnh xóa database. | Mở rộng migrations Laravel tại chỗ. Giữ nguyên dữ liệu cũ và hỗ trợ retry đơn được ghi bằng contract trước. |

## API trước và sau

Các đường dẫn dưới đây tương đối với `/api/v1`. Trước đợt backend có **13 route**. Sau đợt này có **34 route**, tính `GET|HEAD` là một mục và route tài nguyên có ràng buộc là một mẫu.

| Nhóm | Trước | Bổ sung |
| --- | --- | --- |
| Firebase | `GET /auth/me` | Ma trận kiểm thử, cùng endpoint và payload |
| Công khai | `GET /branches`, `GET /menu-categories`, `GET /menu-items` | `GET /menu-items/{item}` |
| Khách tại bàn | `POST /order-quotes`, `POST /orders` | `GET /orders/{order}`; báo giá/đặt đơn chấp nhận tùy chọn |
| Bàn | `GET,POST /branches/{branch}/tables`, `PATCH …/tables/{table}`, `POST …/tables/{table}/sessions`, `POST …/tables/{table}/sessions/{session}/close` | Kiểm tra đơn đang xử lý trước khi đóng phiên |
| Staff | `GET /branches/{branch}/orders`, `POST …/orders/{order}/receive` | Bộ lọc tiến độ, `POST …/orders/{order}/{dispatch,serve,cancel}` |
| Thu ngân | — | `POST /branches/{branch}/orders/{order}/payment` |
| KDS | — | `GET /branches/{branch}/kitchen/orders`, `PATCH …/kitchen/orders/{order}/items/{item}` |
| Admin | — | `GET,POST /admin/{resource}`, `GET,PATCH /admin/{resource}/{id}`; `POST,PATCH` tùy chọn món; `GET,PUT` gán menu theo chi nhánh; `GET,POST` nhân sự theo chi nhánh, `PATCH /admin/staff/{user}`; `GET` đơn và doanh thu theo chi nhánh |

## Mã thay đổi trong đợt backend

- `backend/routes/api.php`, `backend/config/cors.php`, `backend/app/Auth/RestaurantAccess.php`, `backend/app/Http/Middleware/ValidateJsonBody.php`.
- `backend/app/Http/Controllers/`: `CatalogController.php`, `DiningTableController.php`, `OrderQuoteController.php`, `BranchOrderController.php`, `AdminCatalogController.php`, `AdminPersonnelController.php`, `RevenueController.php`.
- `backend/app/Orders/TableOrder.php`, `backend/database/seeders/DemoMenuSeeder.php`.
- `backend/database/migrations/2026_11_14_000004_extend_order_workflow.php` thêm trạng thái và snapshot tùy chọn dòng món, cờ active cho các tùy chọn menu, `paid_at`, `paid_by` và chỉ mục doanh thu. Dòng món cũ mặc định `pending`, snapshot tùy chọn để null. Bản ghi cũ giữ nguyên giá.
- `backend/tests/Feature/`: `AdminRestaurantApiTest.php`, `OrderWorkflowTest.php`, `FirebaseAccessTest.php`, `PlaceTableOrderTest.php`, `TableOrderingTest.php`.
- Tài liệu bàn giao này, `DINEFLOW_FLUTTER_API_CONTRACT.md` và tài liệu kiến trúc, luồng bàn, KDS, tiến độ trong `docs/rebuild/`.

## Kiểm thử và phần còn lại

- `php -d extension=sodium artisan route:list --path=api/v1` trả 34 route. Laravel Pint trên các tệp PHP thay đổi pass.
- `php -d extension=sodium artisan test` dùng SQLite trong RAM và Firebase mock. **36 PASS, 0 FAIL, 0 SKIP, 408 assertions**. Bao gồm đặt đơn đến đóng bàn, tùy chọn và giá, retry có snapshot cũ/mới, Firebase email verification, URL sai, 400/401/403/404/409/422, RBAC, truy cập chéo chi nhánh, CORS và doanh thu.
- PASS tạo schema, rollback migration mới và chạy lại trên MariaDB 10.11.16 riêng trong workspace. Database `dineflow_v2` chưa nhận migration mới. Test không dùng database development.
- Chrome E2E với tài khoản staff thật vẫn chờ email đã xác minh và UID được gán đúng chi nhánh trên database phát triển. Android E2E và Google Sign-In native tiếp tục BLOCKED.
- Flutter và React chưa nối các API mới. React vẫn có các thao tác demo trên localStorage. Reverb, FCM, VietQR/đối soát, hoàn tiền, chuyển/gộp bàn, voucher, đánh giá, hội viên, gọi phục vụ và báo cáo nâng cao thuộc các đợt sau. Doanh thu mới chỉ phản ánh tiền mặt xác nhận, theo ngày Việt Nam.
- Nghiệp vụ đóng bàn từ chối khi còn đơn đang xử lý. Phiên đóng hoặc hết hạn thì khách mất quyền đọc đơn từ mã phiên. Đơn đã phục vụ có thể được xác nhận tiền mặt sau khi đóng bàn.

[Hợp đồng API Flutter](../backend/README.md) · [Ma trận kiến trúc](rebuild/02-architecture.md)
