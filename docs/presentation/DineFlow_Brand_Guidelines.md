# DineFlow Brand Guidelines cho bộ trình bày

Nguồn: [index.css](https://github.com/mtthuyling/DineFlow/blob/3fa863f41c6dbe912b691b52bfb531b2a74c81e5/frontend/src/index.css), [logo component](https://github.com/mtthuyling/DineFlow/blob/3fa863f41c6dbe912b691b52bfb531b2a74c81e5/frontend/src/components/common/DineFlowLogo.tsx), logo SVG và trang chủ tại main 3fa863f.

| Vai trò | HEX | Dùng trong slide |
|---|---|---|
| Primary | #DB9558 | Điểm nhấn, số thứ tự |
| Primary hover | #C57E42 | Nhãn và liên kết |
| Background | #FCF9EA | Nền chủ đạo |
| Secondary sage | #97A87A | Luồng, biểu đồ |
| Soft sage | #A8BBA3 | Border chức năng |
| Text | #3D2C1E | Tiêu đề và nội dung |
| Muted | #6B6356 | Chú thích |
| Surface | #FFFFFF | Ảnh giao diện, bảng |
| Border | #D8E0D2 | Đường phân chia bảng |
| Logo | #D43326 | Giữ SVG gốc, không nhuộm màu |

## Typography và hình học

- UI: Be Vietnam Pro, fallback Plus Jakarta Sans; trang chủ mới có Playfair Display.
- Slide: Arial hỗ trợ tiếng Việt, thay thế có chủ đích để thuận tiện chỉnh sửa/import PowerPoint và Canva, không yêu cầu người nhận cài font. Không tự khai rằng slide đã nhúng font Be Vietnam Pro.
- Cover 58pt; tiêu đề nội dung 36pt; body thường 24–28pt. Diagram/phụ lục dùng 15.5–22pt khi cần, source footer 10.5pt.
- 16:9, 1280×720, lề nội dung 60px; hệ title/subtitle đặt trong layout dùng chung.
- UI có radius 6/10/16px và shadow sage/cam; slide dùng khung màn hình đơn giản, sơ đồ native và nhiều khoảng trắng.
- Lucide là icon style trong UI. Không dùng emoji như icon do người tạo slide thêm vào. Các emoji có sẵn trong screenshot thuộc UI gốc.
- Chưa tìm thấy triển khai dark-mode thống nhất trong snapshot. Không giới thiệu như tính năng đã hoàn thành.

## Hình ảnh

Logo và ảnh văn hóa lấy từ repository. Ảnh món được cache nguyên bản từ URL code sử dụng để tránh vùng ảnh trống trong môi trường chụp. Không dùng AI để tạo giao diện. Các modal/phiếu có bản crop thực tế nhằm tăng độ đọc. QR thanh toán và số tài khoản thật được che trong ảnh. Danh tính trong ảnh dùng example.test và tên Demo.

Quyền sử dụng thương mại của ảnh kế thừa từ repository chưa được thẩm định trong nhiệm vụ tạo slide; nhóm cần kiểm tra trước khi dùng cho chiến dịch công khai.

## Áp dụng 7 tiêu chuẩn VMP

1. Theo mạch vấn đề, giải pháp, trải nghiệm, vận hành, công nghệ và lộ trình.
2. Mỗi slide một thông điệp; diễn giải ở notes.
3. Các danh sách thường có 3–5 ý.
4. Dùng hệ cỡ chữ và font nhất quán, kiểm tra bản render.
5. Giữ palette trích trực tiếp từ sản phẩm.
6. Tạo thứ bậc bằng kích thước và màu nhấn.
7. Ưu tiên ảnh UI, sơ đồ editable và biểu đồ demo có nhãn.

Tham khảo: [VMP, 07 tiêu chuẩn thiết kế slide](https://vmptraining.com/07-tieu-chuan-thiet-ke-slide-powerpoint-hieu-qua-danh-cho-trainer/).
