# Hợp đồng Laravel API cho Flutter

Mọi đường dẫn bên dưới bắt đầu bằng `/api/v1`. Flutter dùng Dio, `Accept: application/json` và `Content-Type: application/json` khi gửi JSON. Các ví dụ dùng ID và dữ liệu mẫu. API bảo vệ dữ liệu trả `Cache-Control: no-store`.

## Xác thực và chọn workspace

`GET /auth/me` kèm `Authorization: Bearer <Firebase ID token>`. Không có body. Flutter đọc `role`, `status` và `branch_ids` từ Laravel.

```json
{"data":{"id":42,"role":"staff","status":"active","branch_ids":["b-q1"]}}
```

Giữ phiên Firebase khi Admin chuyển giữa Admin, Staff và Kitchen. UI giữ chi nhánh được chọn và gửi ID trong URL. Dùng `GET /admin/branches` để lấy cả chi nhánh đóng/bảo trì. Staff và Kitchen chỉ chọn ID trong `branch_ids`. Backend lấy role và phạm vi theo UID mỗi request. Admin toàn hệ thống có thể nhận `branch_ids: []`.

## Danh mục công khai

| Phương thức và path | Request | Response `data` mẫu |
| --- | --- | --- |
| `GET /branches` | `?page=1&per_page=20` | `[{"id":"b-q1","name":"Quận 1","address":"Quận 1","phone":"0123456789","open_hours":"08:00–22:00"}]` |
| `GET /menu-categories` | `?branch_id=b-q1&page=1` | `[{"id":"c-do-uong","name":"Đồ uống","display_order":0}]` |
| `GET /menu-items` | `?branch_id=b-q1&category_id=c-do-uong&search=tra&page=1` | `[{"id":"tra-dao","name":"Trà đào","price":45000,"description":null,"image":null,"category_id":"c-do-uong","category_name":"Đồ uống","is_best_seller":false,"is_new":false,"discount_percent":null}]` |
| `GET /menu-items/{item}` | `?branch_id=b-q1` | `{"id":"tra-dao","name":"Trà đào","price":45000,"description":null,"image":null,"category_id":"c-do-uong","sizes":[{"id":1,"name":"Lớn","price":5000}],"toppings":[{"id":2,"name":"Trân châu","price":4000}],"ingredients":[{"id":3,"name":"Bạc hà"}]}` |

Danh sách công khai trả `meta: {current_page,last_page,total}`. Chi nhánh phải mở và món đang phục vụ tại chi nhánh. Giá cơ sở lấy giá chi nhánh nếu có, rồi giá danh mục. `discount_percent` là metadata hiển thị; dùng giá API và quote làm giá tính tiền.

## Khách tại bàn

Cả ba endpoint cần `X-Table-Session: <mã phiên>`. Mã hết hiệu lực khi đóng phiên hoặc hết hạn. Khi mở từ QR, QR chỉ cung cấp thông tin đi vào luồng. Ứng dụng nhận mã phiên qua quy trình của nhân viên.

**Báo giá** · `POST /order-quotes` → 200.

```json
{"branch_id":"b-q1","items":[{"menu_item_id":"tra-dao","quantity":2,"size_id":1,"topping_ids":[2],"removed_ingredient_ids":[3],"note":"Ít đá"}]}
```

```json
{"data":{"branch_id":"b-q1","table_name":"Bàn 01","currency":"VND","items":[{"menu_item_id":"tra-dao","name":"Trà đào","quantity":2,"unit_price":54000,"total":108000,"options":{"size":{"id":1,"name":"Lớn","price":5000},"toppings":[{"id":2,"name":"Trân châu","price":4000}],"removed_ingredients":[{"id":3,"name":"Bạc hà"}],"note":"Ít đá"}}],"total":108000,"quote_version":"<sha256>"}}
```

Tùy chọn và ghi chú có thể bỏ qua. Có tối đa 30 dòng, 20 phần mỗi dòng, 20 topping hoặc nguyên liệu bỏ mỗi dòng, ghi chú tối đa 300 ký tự. Gộp các dòng có cùng món và tùy chọn. Mỗi topping/ingredient chỉ xuất hiện một lần trên một dòng. Kích thước và topping tăng giá từng phần, bỏ nguyên liệu giữ nguyên giá. Client không gửi giá.

**Tạo đơn** · `POST /orders`. Gửi body báo giá kèm `quote_version` đã nhận, và `Idempotency-Key: <32 ký tự hex thường ngẫu nhiên>`.

```json
{"branch_id":"b-q1","quote_version":"<sha256>","items":[{"menu_item_id":"tra-dao","quantity":2,"size_id":1,"topping_ids":[2],"removed_ingredient_ids":[3],"note":"Ít đá"}]}
```

201 khi tạo, 200 khi retry cùng key và payload. Giữ nguyên key và nội dung khi mất kết nối. 409 khi đổi payload trên key đã dùng hoặc báo giá cũ; đọc lỗi và lấy quote mới nếu giá thay đổi. Một lần đặt mới sau khi khách xác nhận lại dùng key mới.

**Theo dõi** · `GET /orders/{order}?branch_id=b-q1` → 200. Dùng cùng mã phiên đã đặt. Mã phiên khác không đọc được đơn. Create và GET trả cùng dạng receipt.

```json
{"data":{"id":"01K9AAAAAAAAAAAAAAAAAAAAAA","branch_id":"b-q1","table_name":"Bàn 01","status":"pending_confirm","currency":"VND","total":90000,"items":[{"id":42,"menu_item_id":"tra-dao","name":"Trà đào","quantity":2,"unit_price":45000,"total":90000,"status":"pending","options":null}]}}
```

## Bàn và phiên

Tiền tố `/branches/{branch}`. Tất cả cần Bearer. Admin/Manager tạo và sửa bàn. Admin, Staff, Manager, Cashier xem bàn và quản lý phiên theo phạm vi.

| Phương thức và path | Body hoặc query | Response mẫu |
| --- | --- | --- |
| `GET /tables` | `?page=1` | `{"data":[{"id":"<table ULID>","name":"Bàn 01","capacity":4,"active":true,"session_id":null}],"meta":{"last_page":1}}` |
| `POST /tables` | `{"name":"Bàn 01","capacity":4}` | 201, `data` là bàn mới |
| `PATCH /tables/{table}` | `{"name":"Bàn 01","capacity":4,"active":false}` | 200, `data` là bàn đã sửa |
| `POST /tables/{table}/sessions` | Không body | 201, `{"data":{"id":"<session ULID>","code":"<48 ký tự hex>","expires_at":"2026-11-14T11:00:00+00:00"}}` |
| `POST /tables/{table}/sessions/{session}/close` | Không body | 200, `{"data":{"id":"<session ULID>","closed":true}}` |

Mã phiên chỉ trả khi mở. Đóng phiên kiểm tra các đơn thuộc phiên, yêu cầu hoàn tất phục vụ hoặc hủy đơn trước. Đóng lại phiên đã đóng trả 200. Bàn đang có phiên phải đóng phiên trước khi ngừng hoạt động.

## Staff, KDS và xác nhận tiền mặt

Tiền tố `/branches/{branch}`. Các danh sách phân trang bằng `page`, trả `meta.last_page`.

| Role | Phương thức và path | Body hoặc query | Response `data` mẫu |
| --- | --- | --- | --- |
| Staff, Admin | `GET /orders` | `?status=all&page=1`; mặc định `pending_confirm`, có thể lọc từng trạng thái | Mảng receipt |
| Staff, Admin | `POST /orders/{order}/receive` | Không body | `{"id":"<order ULID>","status":"received"}` |
| Staff, Admin | `POST /orders/{order}/dispatch` | Không body | `{"id":"<order ULID>","status":"serving"}` |
| Staff, Admin | `POST /orders/{order}/serve` | Không body | `{"id":"<order ULID>","status":"served"}` |
| Staff, Admin | `POST /orders/{order}/cancel` | Không body. Staff hủy trước khi bắt đầu nấu, Admin hủy trước khi đã phục vụ | `{"id":"<order ULID>","status":"cancelled"}` |
| Kitchen, Admin | `GET /kitchen/orders` | `?status=working&page=1`; `completed` cho lịch sử. Mặc định `all` gồm phiếu mới nhận, đang nấu và vừa hoàn tất | `[{"id":"<order ULID>","table_name":"Bàn 01","status":"received","created_at":"2026-11-14 07:00:00","items":[{"id":42,"name":"Trà đào","quantity":2,"status":"pending","options":null}]}]` |
| Kitchen, Admin | `PATCH /kitchen/orders/{order}/items/{item}` | `{"status":"preparing"}` hoặc `{"status":"ready"}`. Item ID là số nguyên | `{"id":42,"status":"preparing","order_status":"preparing"}` |
| Cashier, Admin | `POST /orders/{order}/payment` | `{"method":"cash"}`, sau khi đơn đã phục vụ | `{"id":"<order ULID>","status":"paid"}` |

Đơn mới `pending_confirm → received → preparing → item_completed → serving → served`. Có thể xác nhận đã phục vụ trực tiếp từ `item_completed`. Đơn chuyển `item_completed` khi toàn bộ món là `ready`. Khi phục vụ xong, các món chuyển `served`. Lặp cùng trạng thái hiện tại trả 200, chuyển sai thứ tự trả 409. KDS nhận thông tin chế biến và không nhận giá. API tiền mặt ghi nhận việc thu ngân/Admin đã nhận tiền và giữ thời điểm xác nhận đầu tiên.

## Admin

Tiền tố `/admin`, mọi route yêu cầu Bearer và role Admin. Các danh sách phân trang bằng `page`, trả `meta.last_page`.

| Phương thức và path | Body hoặc query | Response `data` mẫu |
| --- | --- | --- |
| `GET /{resource}`, `GET /{resource}/{id}` | `resource` là `branches`, `categories`, `menu-items` | Mảng hoặc bản ghi. Chi tiết món kèm tùy chọn |
| `POST /branches`, `PATCH /branches/{id}` | Tạo `{"name":"Quận 1","address":"Quận 1","phone":"0123456789","open_hours":"08:00–22:00"}`; cập nhật `{"status":"maintenance"}` | `{"id":"<branch>","name":"Quận 1","status":"maintenance",…}` |
| `POST /categories`, `PATCH /categories/{id}` | Tạo `{"name":"Đồ uống","display_order":1}`; cập nhật `{"active":false}` | `{"id":"<category>","name":"Đồ uống","display_order":1,"active":0,…}` |
| `POST /menu-items`, `PATCH /menu-items/{id}` | Tạo `{"name":"Trà đào","category_id":"<category>","price":45000}`; cập nhật `{"is_available":false}` | `{"id":"<item>","name":"Trà đào","price":45000,"is_available":0,…}` |
| `POST /menu-items/{item}/options/{type}`, `PATCH /menu-items/{item}/options/{type}/{option}` | `type=sizes,toppings,ingredients`. Tạo `{"name":"Lớn","price":5000,"sort_order":0}`; bỏ `price` cho ingredient. PATCH có thể gửi `{"active":false}` | `{"id":1,"name":"Lớn","price":5000,"active":1,…}` |
| `GET /branches/{branch}/menu-items` | `?page=1` | `[{"branch_id":"b-q1","menu_item_id":"tra-dao","is_available":1,"price":null}]` |
| `PUT /branches/{branch}/menu-items/{item}` | `{"is_available":true,"price":null}`, null dùng giá danh mục | `{"branch_id":"b-q1","menu_item_id":"tra-dao","is_available":true,"price":null}` |
| `GET /branches/{branch}/staff` | `?page=1` | `[{"id":42,"name":"Linh","email":"linh@example.test","role":"staff","status":"active","branch_ids":["b-q1"]}]` |
| `POST /branches/{branch}/staff` | `{"firebase_uid":"<UID>","name":"Linh","role":"staff"}`. UID phải tồn tại, đã xác minh email, chưa có hồ sơ Laravel | 201, `{"id":42,"name":"Linh","email":"linh@example.test","role":"staff","status":"active","branch_ids":["b-q1"]}` |
| `PATCH /staff/{user}` | `{"branch_ids":["b-q1"],"role":"kitchen","status":"locked"}`. Cho phép một phần các trường | 200, hồ sơ sau cập nhật |
| `GET /branches/{branch}/orders` | `?page=1` | Mảng receipt theo chi nhánh |
| `GET /branches/{branch}/reports/revenue` | `?from=2026-11-14&to=2026-11-14`, ngày đầu/cuối tính trọn ngày Việt Nam | `{"branch_id":"b-q1","currency":"VND","from":"2026-11-14","to":"2026-11-14","orders_paid":1,"cash_revenue":108000}` |

Tạo tài nguyên trả 201, cập nhật trả 200. Chi nhánh, danh mục, món, tùy chọn và bàn ngừng hoạt động qua trạng thái để giữ lịch sử. Các cờ ở API quản trị dạng bản ghi có thể đọc là boolean hoặc 0/1 tùy driver. Quyền nhân sự giới hạn ở staff, kitchen, cashier, manager. Cấp Firebase Auth user thực hiện ngoài API. Một UID đã có hồ sơ trả 409 khi tạo; cập nhật dùng ID nội bộ của hồ sơ nhân sự hiện có.

## Lỗi và tích hợp

| HTTP | Flutter xử lý |
| --- | --- |
| 400 | JSON sai cú pháp. Sửa serialization. |
| 401 | Firebase token thiếu/hết hiệu lực hoặc mã phiên sai/hết hạn. Với API Bearer có thể làm mới token một lần. |
| 403 | Email chưa xác minh, tài khoản khóa, thiếu role/chi nhánh hoặc Firebase disabled. |
| 404 | ID sai hoặc đối tượng nằm ngoài truy vấn theo phiên/chi nhánh. |
| 409 | Trạng thái nghiệp vụ, key trùng khác payload, giá đổi hoặc phiên xung đột. |
| 422 | Trường sai; đọc `errors` theo field nếu có. |
| 429 | Thử lại sau theo giới hạn API. |
| 500/503 | Lỗi máy chủ hoặc dịch vụ xác minh Firebase. Giữ idempotency key nếu retry tạo đơn. |

```json
{"message":"The branch id field is required.","errors":{"branch_id":["The branch id field is required."]}}
```

Firebase ID token chỉ dùng trong header Authorization. Mã phiên và idempotency key giữ trong phạm vi luồng cần thiết. Tránh log request header, token hoặc mật khẩu. ID bàn, phiên và đơn là ULID; ID mục chế biến và hồ sơ nhân sự là số. Flutter hiện gọi các API cũ, phần nối các API mới vào giao diện thuộc đợt tích hợp tiếp theo.
