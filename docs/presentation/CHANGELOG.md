# DineFlow Updated

## Phạm vi và nguồn

- Fetch `origin/main`: `3fa863f41c6dbe912b691b52bfb531b2a74c81e5`. Diff từ `3fa863f` tới main mới nhất rỗng trong lần cập nhật. Không có chức năng/kiến trúc mới phát sinh trên main để công bố.
- Đầu vào là bản người dùng đổi tên và lưu thành `DineFlow.pptx`, 43 slide. Giữ nguyên file đang mở và các thay đổi local. Bản sao đối chiếu nguyên trạng: `source/reference/DineFlow_before_update.pptx`.
- Đầu ra: `DineFlow_Updated.pptx` và `.pdf`, **45 slide**. Không cập nhật portfolio, Word, LaTeX, APK hoặc tạo bộ báo cáo môn học.

## Những trang thay đổi

| Trang Updated | Nội dung |
|---|---|
| 1 | Gỡ ảnh menu desktop/mobile cũ; giữ hai vùng chờ đúng khung mockup |
| 5 | Để trống hai vùng menu desktop/mobile để người dùng tự chèn |
| 7 | Để trống ảnh menu; giữ mô tả tính năng theo source hiện tại |
| 9 | Phóng to STT #005, tách số nhận diện khỏi trạng thái/tiến độ món; cập nhật notes về giới hạn hàng chờ |
| 15 — mới | Before/After chuyển Bàn 01 sang Bàn 05: nguồn trống, đích nhận cùng đơn #001 |
| 16 — mới | Before/After gộp Bàn 02 vào Bàn 03: cộng món và tổng tiền, đơn nguồn cancelled |
| 26 — trước là 24 | Gỡ ảnh menu mobile cũ; giữ ảnh theo dõi đơn còn chính xác |
| 31 — trước là 29 | Làm nổi bật bốn điểm: chuyển bàn, gộp bàn, STT và Dynamic RBAC |

Các trang cũ từ 15 trở đi dịch thêm 2. RBAC và Workspace Switching hiện ở 23–24. Giữ nội dung kiến trúc, các screenshot còn đúng và notes không liên quan. Feature Coverage đã cập nhật theo số trang mới.

## Ảnh và bằng chứng mới

Trong `assets/screenshots/updated/`: `transfer-before`, `transfer-modal`, `transfer-after`, `merge-before`, `merge-modal`, `merge-after`, `order-tracking`, `order-number-focus` cùng `manifest.json`.

Ảnh lấy trực tiếp từ component main; chỉ thay dữ liệu local phục vụ tình huống minh họa và cô lập auth/cloud. Kết quả chuyển/gộp đã được quan sát qua UI và trạng thái local trong capture, không phải giao dịch production. Không chụp lại dashboard, KDS, quyền hoặc những màn hình không thay đổi.

**Theo phản hồi bổ sung của người dùng, ảnh menu được cố ý để trống.** Người dùng sẽ tự chụp bản nhóm trưởng xác nhận và chèn vào các khung. Không khẳng định đã thay bằng một phiên bản menu mới khác main.

## Giới hạn được làm rõ

- Chuyển bàn cập nhật đơn trỏ bởi `currentOrderId`; không suy ra việc di chuyển mọi đơn lịch sử.
- Gộp được minh họa ở nhánh cả hai bàn có đơn khác nhau. Source nối món, cộng subtotal/total, hủy trạng thái đơn nguồn và làm trống bàn nguồn. Chưa chứng minh hợp nhất giao dịch thanh toán đã thực hiện, tăng sức chứa hay liên kết bàn vật lý. Không sử dụng cho demo tiền thật.
- STT Web tăng theo max `sequenceNumber` trong orders; chưa xác nhận reset tự động theo ngày. Hai ô “đang phục vụ/tiếp theo” dùng STT trừ 2/trừ 1, không phải hàng chờ tính từ dữ liệu thực.
- Bằng chứng CI/build từ lần trước được tái sử dụng đúng SHA; không có kết quả application test suite, APK hay nghiệm thu production mới.

## Tái tạo

`source/update-showcase.mjs` nhập bản đối chiếu đã lưu, sửa đúng trang và chèn hai trang, bảo toàn workbook nhúng của biểu đồ gốc bằng `source/restore-chart-workbook.py`. Chạy với Node của runtime tài liệu; dùng `source/review-updated.ps1` để xuất PDF và render đúng 8 trang thay đổi. `DINEFLOW_PRESENTATION_INPUT` có thể trỏ tới một bản đầu vào khác đã xác nhận có 43 slide. Không chạy lại builder cũ để tạo đè lên bản này.

Đã kiểm tra cấu trúc 45 trang, font, bảng/biểu đồ native và khả năng nhập lại. Kiểm tra nội dung chỉ tập trung những phần chỉnh sửa; không xem trạng thái kiểm tra file như bằng chứng hệ thống production đã hoạt động.
