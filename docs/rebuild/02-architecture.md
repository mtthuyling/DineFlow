# Kiến trúc DineFlow 2.0

Flutter trong `mobile/` dùng Riverpod để quản lý phiên và dữ liệu API, GoRouter để kiểm soát navigation và Dio cho HTTP. Cấu trúc theo tính năng. `backend/` dùng Laravel REST `/api/v1`; MySQL là nguồn chuẩn duy nhất của menu, quyền, đơn, thanh toán, kho và báo cáo. React tiếp tục ở root và chuyển dần từng luồng sang cùng API. `firebase/` dành cho cấu hình và quy tắc dịch vụ mới.

## Định danh và phạm vi

1. Firebase Auth giữ phiên và cấp ID token. App gửi bearer token qua HTTPS. Laravel xác minh chữ ký, hạn, project, trạng thái thu hồi/disable. Quyền thao tác lấy từ MySQL theo UID.
2. Nhập một lần hồ sơ `users/{uid}` bằng công cụ phía máy chủ có quyền đọc, dưới sự kiểm soát của quản trị viên. Kiểm tra role/status/branchId và từ chối chi nhánh không xác định. Tài khoản chưa ánh xạ chỉ có thể trở thành customer sau khi xác minh email; cần hoàn tất rà soát hồ sơ locked trước khi bật tự cấp customer cho hệ thống cũ. Không suy ra vai trò từ email, request body, hay role do thiết bị lưu.
3. Kiểm tra quan hệ chi nhánh ngay khi truy vấn. Admin toàn hệ thống được cấp có chủ đích. Tài khoản staff, cashier, kitchen và manager cần ít nhất một chi nhánh; API chỉ cho phép hành động thuộc quyền trong phạm vi được cấp.
4. `GET /api/v1/auth/me` trả `data: {role, status, branch_ids}`. Flutter mở workspace tương ứng khi `status=active` và phạm vi hợp lệ. API công khai `GET /branches`, `GET /menu-items?branch_id=...&search=...&page=...` trả `data` và `meta.last_page`. Giá là số nguyên VND.
5. QR bàn chỉ là điểm vào. Backend mở phiên bàn ngắn hạn từ quy trình của nhân viên, cấp capability ngẫu nhiên, lưu hash và kiểm tra hạn, bàn, chi nhánh, trạng thái trong transaction khi nhận đơn. Guest chỉ đọc được đơn thuộc phiên có capability.

## Ma trận phân quyền

| Nghiệp vụ Laravel | Admin | Staff | Kitchen | Customer/guest |
| --- | --- | --- | --- | --- |
| Xem chi nhánh mở, thực đơn và tùy chọn công khai | Có | Có | Có | Có |
| Báo giá, đặt món, xem đơn của phiên | Theo mã phiên hợp lệ | Theo mã phiên hợp lệ | Theo mã phiên hợp lệ | Theo mã phiên hợp lệ |
| Xem bàn và mở/đóng phiên | Chi nhánh được chọn | Chi nhánh được cấp | — | — |
| Cấu hình bàn | Chi nhánh được chọn | — | — | — |
| Nhận đơn, theo dõi và xác nhận phục vụ | Chi nhánh được chọn | Chi nhánh được cấp | — | — |
| Hàng đợi KDS và tiến độ từng món | Chi nhánh được chọn | — | Chi nhánh được cấp | — |
| Quản trị chi nhánh, danh mục, món và nhân sự | Có | — | — | — |
| Đơn quản trị và báo cáo doanh thu | Chi nhánh được chọn | — | — | — |
| Xác nhận tiền mặt | Chi nhánh được chọn | — | — | — |

Manager giữ quyền cấu hình/vận hành bàn theo chi nhánh, cashier giữ quyền vận hành bàn và xác nhận tiền mặt theo chi nhánh. Admin dùng một phiên Firebase để chuyển workspace Admin, Staff, Kitchen. Workspace điều khiển màn hình; Laravel lấy role thực từ `users` theo UID và lấy phạm vi từ `user_branches` ở mỗi request. Với Admin, thao tác theo chi nhánh vẫn phải cung cấp chi nhánh tồn tại. API nhân sự chỉ tạo hoặc sửa các vai trò vận hành, giữ thao tác cấp Admin ngoài API.

Flutter dùng hồ sơ Laravel để chặn deep link. React hiện dùng hồ sơ Firestore cho giao diện cũ và localStorage cho nghiệp vụ demo. Quyền Laravel áp dụng cho mọi client gọi API. Chuyển React sang `/auth/me` và dữ liệu Laravel là bước tích hợp riêng, cần giữ bố cục React gốc.

Milestone 2 có danh mục, phiên bàn, đặt đơn, tiếp nhận và phục vụ. Milestone 3 có REST KDS và tiến độ món, còn realtime/thông báo. Phần quản trị có REST cho danh mục, chi nhánh, nhân sự, đơn và doanh thu tiền mặt. Xem [hợp đồng API](../DINEFLOW_FLUTTER_API_CONTRACT.md).

## Nghiệp vụ

- Đơn và thanh toán dùng transaction. Idempotency theo actor/phiên + loại thao tác + key; lưu fingerprint request và kết quả cùng transaction. Trùng key khác payload trả 409. Server tính giá/voucher và snapshot từng món, tùy chọn và tổng.
- KDS quản lý từng món. Chuyển trạng thái theo role, dùng khóa hàng cho cập nhật cạnh tranh. Tình trạng tiền tách khỏi trạng thái chế biến. Thu ngân xác nhận tiền mặt hoặc dùng chứng cứ đối soát chuyển khoản. VietQR chỉ tạo thông tin chuyển tiền.
- Kho ghi sổ nhập/xuất, liên kết thao tác với đơn/món và công thức đã snapshot; hủy ghi bút toán đảo khi đủ điều kiện. Unique key chặn xuất và đảo lặp. Báo cáo lấy thanh toán thành công trừ hoàn tiền, quy đổi ngày theo múi giờ chi nhánh.
- Outbox commit cùng thao tác rồi worker phát `order-created`, `order-updated`, `kitchen-ready`, `staff-call`, `table-status`, `payment-confirmed` qua Laravel Reverb. Kênh private theo chi nhánh hoặc phiên. Khi nối lại, client truy vấn snapshot hoặc bù từ cursor rồi bỏ event trùng theo ID/version.
- Cache menu theo chi nhánh và lưu giỏ nháp sau khi có nghiệp vụ đặt đơn. Thiết bị chỉ báo thành công khi nhận phản hồi đã ghi của API.
- FCM lưu token theo thiết bị, cập nhật khi rotate và gỡ liên kết khi logout. Push chỉ mang loại sự kiện và ID để app mở trang sau khi xác thực. Cloud Storage, Crashlytics, Analytics, Performance và App Check triển khai sau khi xác định cấu hình môi trường.
