# DineFlow presentation package

Bản giới thiệu sản phẩm tiếng Việt gồm 32 slide chính và 11 phụ lục, cùng portfolio tiếng Anh 10 slide. Nội dung dựa trên main 3fa863f41c6dbe912b691b52bfb531b2a74c81e5, không dùng code Hoang-Lam cũ như thể đã vào main.

## File sử dụng

- DineFlow_Product_Showcase.pptx và .pdf: thuyết trình sản phẩm và kỹ thuật.
- DineFlow_Technical_Portfolio_EN.pptx và .pdf: portfolio tuyển dụng.
- DineFlow_Speaker_Notes.docx: notes và ba tuyến trình bày theo thời lượng.
- DineFlow_CV_Description.md: nội dung tiếng Anh dùng cho CV.
- DineFlow_Brand_Guidelines.md: màu, typography và quy tắc hình ảnh.
- DineFlow_Feature_Coverage.md: bảng tính năng, nguồn, slide và ảnh.
- source/: nội dung cấu trúc, builder và bằng chứng kiểm kê.

PowerPoint có text, diagram, bảng và biểu đồ native chỉnh sửa được. Ảnh UI là bitmap chụp component thực tế. PDF bàn giao được xuất bằng Microsoft PowerPoint để xem/chia sẻ; ưu tiên PPTX khi sửa hoặc import Canva. Không có video hoặc animation bắt buộc để trình bày.

## Đọc đúng tình trạng sản phẩm

Ảnh chạy local với auth/cloud/API fixture cô lập, được ghi rõ Demo Data; không phải bằng chứng production. Web dùng Firestore, nhân sự có API Laravel/MySQL. Flutter vẫn còn trong main và Capacitor Android có cấu hình. Chưa khẳng định iOS phát hành, quyền tự hết hạn, bank webhook hay API online đã nghiệm thu.

Web demo công khai: https://dine-flow-kappa-sepia.vercel.app/ (HTTP 200 ngày kiểm tra; phiên bản deployment có thể khác snapshot source). Không công khai link repository như một tài nguyên mở khi chưa có phép của chủ sở hữu.

## Tái tạo

Đọc source/README.md. Chạy script tạo tài liệu trong môi trường riêng, không cài thêm dependency vào ứng dụng và không chạy seeder sản phẩm. Capture harness chặn ghi ra ngoài local; không dùng tài khoản production hoặc service-account để tạo ảnh.
