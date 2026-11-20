# Kế hoạch chuyển database

17 bảng và 3 view được đọc từ `dineflow.sql`. Tạo migrations trên schema mới, sao lưu và đối chiếu số dòng/tổng tiền trước khi nhập. Các bảng demo chỉ được seed khi chạy seeder chủ động. Giữ các ID chuỗi cũ tại các điểm liên kết đã phát hành, đặc biệt là chi nhánh. Không chạy SQL legacy.

| Bảng SQL cũ | Hướng migration |
| --- | --- |
| branches | Giữ mã chi nhánh, trạng thái, thông tin liên hệ. |
| users | Thêm `firebase_uid` duy nhất, bỏ phụ thuộc mật khẩu nội bộ, thêm customer/cashier và bảng user_branches. |
| members | Liên kết optional với users; dùng sổ điểm để truy vết khi triển khai loyalty. |
| categories | Giữ thứ tự và trạng thái, danh mục tham chiếu từ menu. |
| menu_items | Danh mục và giá gốc VND. Dùng bảng menu theo chi nhánh cho trạng thái/giá riêng. |
| menu_item_ingredients | Chuyển danh sách nguyên liệu để hiển thị; định lượng vận hành ở công thức. |
| menu_item_sizes | Giữ khóa gắn với món, phụ thu VND. |
| menu_item_toppings | Giữ khóa gắn với món, phụ thu VND. |
| member_favorites | Khóa ghép hội viên và món. |
| dining_tables | Giữ `branch_id` và unique tên trong chi nhánh. Thay FK vòng `current_order_id` bằng phiên bàn. |
| vouchers | Giữ mã duy nhất, thời gian, điều kiện, quota và scope. Tính sử dụng trong transaction. |
| orders | Thêm `table_session_id`, khóa sequence theo chi nhánh, snapshot giá/tên/mã. Thanh toán tách sổ. |
| order_items | Snapshot món, định lượng, ghi chú dị ứng và trạng thái từng món. |
| order_item_toppings | Snapshot tên và phụ thu. |
| order_item_removed_ingredients | Snapshot thành phần được bỏ. |
| staff_calls | Liên kết phiên bàn, thời điểm xử lý và người xử lý. |
| reviews | Phạm vi đơn/khách; một đánh giá cho đơn đủ điều kiện. |
| audit_logs | Thêm action, resource, actor UID, branch, correlation ID và metadata đã lọc. |

Các bảng theo đợt migration:

- Foundation: `branches`, `users`, `user_branches`, `categories`, `menu_items`, `branch_menu_items`, ba bảng tùy chọn món.
- Đơn và bàn: `dining_tables`, `table_sessions`, `orders`, `order_items`, snapshot, `staff_calls`, `vouchers`, `idempotency_keys`, `outbox_events`, `audit_logs`.
- POS và kho: `payments`, `payment_transactions`, `refunds`, `ingredients`, `recipes`, `recipe_ingredients`, `inventory_movements`, `suppliers`, `purchase_orders`, `shifts`.
- Mở rộng: `members`, `member_favorites`, `reviews`, `device_tokens`, `notifications`, `reservations`.

Ba view legacy (`v_revenue_by_day`, `v_top_selling_items`, `v_orders_by_hour`) là tài liệu tham chiếu. Báo cáo mới đọc từ giao dịch và hoàn tiền. Tiền VND dùng số nguyên, định lượng kho dùng decimal. Tất cả migration chạy trên MySQL thử nghiệm riêng với tài khoản hạn chế trước khi triển khai.
