# DineFlow — Kiểm tra bộ tài liệu

Ngày kiểm tra: 02/12/2026. Snapshot sản phẩm: main `3fa863f41c6dbe912b691b52bfb531b2a74c81e5`. Kiểm tra lại remote trước khi bàn giao cho thấy main vẫn ở SHA này.

## Nội dung bàn giao

| Tài liệu | Phạm vi |
|---|---|
| Product Showcase | 32 slide chính và 11 phụ lục kỹ thuật |
| Technical Portfolio EN | 10 slide, phân biệt đóng góp cá nhân và thành quả nhóm |
| Speaker Notes | Notes cho 53 slide; ba tuyến 3–5, 10–15 và 20–30 phút |
| Feature Coverage | 52 nhóm tính năng; đối chiếu nguồn, slide và ảnh |
| Brand Guidelines | Palette trích từ source; typography, bố cục và 7 tiêu chuẩn VMP |
| CV Description | Mô tả tiếng Anh và các đóng góp có commit đối chiếu |

## Kiểm tra file và trình bày

- Hai PPTX đã qua kiểm tra cấu trúc, kích thước 16:9, font Arial, bảng native và khả năng nhập lại bằng công cụ tạo file. Không còn finding trong các kiểm tra tự động này.
- Đã mở cả hai PPTX bằng Microsoft PowerPoint, render đủ 43 + 10 slide và xuất PDF có text tìm kiếm được. Số trang PDF khớp PPTX.
- Đã xem từng slide, sửa logo không hiển thị trong Office, khoảng cách chú thích, nhãn sequence và quan hệ/đường nối trong sơ đồ.
- Biểu đồ slide 23 là chart native với workbook nhúng: 5 đơn đang xử lý và 3 đơn đã thanh toán trong fixture minh họa. Bảng quyền ở slide 34 và bảng API ở slide 42 chỉnh sửa được.
- Notes native tồn tại cho cả 53 slide, có nguồn và câu chuyển tiếp ở các slide chưa kết thúc. DOCX đã mở trong Microsoft Word, xuất và xem đủ 15 trang PDF.
- QR 720×720 đã giải mã bằng jsQR 1.4.0 và khớp `https://dine-flow-kappa-sepia.vercel.app/`. Liên kết Web demo có trong quan hệ hyperlink của hai PPTX.
- Các locator nguồn đã được kiểm tra tồn tại. Liên kết GitHub dùng `tree` cho thư mục và `blob` cho tệp; bằng chứng mới trong bộ tài liệu không bị gán nhầm vào commit main.

Kết quả và hash của PPTX nằm trong `source/delivery-validation.json`; QR có hash riêng trong `source/qr-validation.json`. Source tạo file, dữ liệu nội dung và manifest ảnh được bàn giao để có thể cập nhật.

## Phạm vi bằng chứng sản phẩm

Ảnh sử dụng component React thực tế từ snapshot main, chạy trong harness local với fixture danh tính, cloud và API nhân sự riêng. Tên/email minh họa đã ẩn danh; QR ngân hàng và số tài khoản được che. Ảnh không chứng minh các luồng production đã hoạt động đầu cuối.

Trạng thái CI React, Laravel và Flutter được đọc cho đúng SHA main. Bộ tài liệu không chạy lại toàn bộ test ứng dụng để lấy số liệu. Web demo đã trả HTTP 200; URL Render được cung cấp còn trả 403 chặn hostname Vite tại thời điểm kiểm tra. Chưa nghiệm thu API online, camera trên thiết bị, APK/iOS, đối soát ngân hàng tự động hoặc quyền tự hết hạn theo ca.

PowerPoint có nội dung native thuận tiện sửa và nhập vào công cụ khác; chưa thực hiện import qua tài khoản Canva trong nhiệm vụ này. Quyền sử dụng thương mại của ảnh kế thừa từ repository chưa được thẩm định trong phạm vi tạo tài liệu.

Chỉ thêm tài liệu dưới `docs/presentation/` trên Hoang-Lam. Không đổi mã nguồn nghiệp vụ, Git identity, production data, domain, cấu hình Firebase/Vercel/Render, và không merge/push main.
