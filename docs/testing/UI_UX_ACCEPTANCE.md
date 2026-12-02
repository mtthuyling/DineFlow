# Kết quả nghiệm thu React + Capacitor

Ngày kiểm chứng: 02/12/2026. Phạm vi local/fixture; không phải chứng nhận production.

| Nhóm | Bằng chứng thực tế |
| --- | --- |
| Laravel | 76 tests, 1.082 assertions đạt sau dynamic RBAC, Dashboard và bảo toàn người cấp quyền. |
| Frontend logic | 15 tests đạt: API/session guard, quyền Laravel, giỏ, QR, lỗi Firebase và tương thích WebView thiếu AbortSignal.any/timeout. |
| Browser tích hợp | 4 kịch bản lớn đạt trên Chrome thật, gọi API Laravel/SQLite riêng: catalog, QR đến thanh toán/đóng phiên, phân quyền và quyền thời hạn. |
| Workspace | Admin/Phục vụ/Bếp/Customer đăng nhập fixture; 5 tab mobile, chuyển workspace không đăng nhập lại; Admin vào Staff không thấy menu Admin và API Admin trả 403. |
| Thu hồi/hết hạn | Giao diện đang mở tự về workspace hợp lệ. API bị thu hồi trả 403 ngay. Đổi đồng hồ server fixture, giữ giờ trình duyệt, kiểm tra quyền hết hạn và scope khác chi nhánh. |
| Last Admin | Không cho khóa hoặc bỏ quyền Admin thường trực cuối. Chặn người dùng tự cấp Admin, stale edit và scope trái phép. |
| Đơn chống trùng | Backend đã commit nhưng chặn phản hồi ở browser; đóng giỏ, tải lại, vào lại bàn và gửi cùng key; DB vẫn chỉ có một đơn. |
| Nghiệp vụ | Nhận khách → quote → đơn → bếp bắt đầu/xong món → phục vụ → thu tiền mặt/VietQR demo được đối chiếu thủ công → đóng phiên. QR cũ không vào lại phiên đã đóng. |
| Catalog | Admin tạo danh mục/món, gán giá chi nhánh; bếp báo hết món và public menu cập nhật. |
| Android | Sync 8 plugin và build APK đạt bằng JDK 21/SDK 36/min API 26. Đã cài/mở WebView và tải 11 món từ MySQL/Laravel local. |
| Render preview | Với Host dineflow-3lmy.onrender.com: bản sửa local trả 200; host ngoài danh sách trả 403. Chưa deploy bản sửa lên Render. |
| Production guard | Chặn API HTTP/localhost. Bổ sung kiểm tra JSON hợp đồng branches trước phát hành, không lấy Vite/Vercel URL làm Laravel API. |

Browser fixture không tạo/bypass tài khoản Firebase thật. Các bài kiểm tra cũ dựa role Firestore và màn Flutter được thay bằng kiểm thử nguồn quyền Laravel/luồng React thực tế; không cộng số tests cũ vào số đạt của bản mới.

Ảnh/số liệu local nằm trong `.rebuild-check` và không commit dữ liệu kiểm thử hoặc token. Font/giấy phép đã chuyển nguyên vẹn sang frontend; checksum khớp nguồn cũ.

## Các lỗi phát hiện và xử lý

- Hàm fetch mặc định bị gắn ngữ cảnh sai trong trình duyệt: dùng wrapper đúng global fetch.
- QR chọn trong app bị mất khi reload: giữ signed locator trên URL, lấy lại participant từ server; không đưa participant token lên URL.
- Search rỗng của màn tình trạng món bị Laravel đổi thành null và trả 422: bỏ query rỗng.
- Nút tab có badge thay đổi accessible name: gán nhãn ổn định.
- WebView thiếu AbortSignal.any: thay bằng AbortController và listener/timeout tương thích; thêm regression test và kiểm tra APK.
- Thay vai trò khác ghi lại metadata người cấp của quyền cũ: giữ metadata cho assignment không đổi.
- Gradle batch làm hỏng đường dẫn tiếng Việt: gọi wrapper trực tiếp qua Java; JDK 25 không phù hợp nên dùng JDK 21 riêng, không đổi SDK/JDK cài sẵn.
- Scanner yêu cầu API 26: cập nhật minSdk theo thư viện, không override cưỡng ép.
- Render đang là Vite preview và chặn host: thêm exact allowlist trong source; không cho phép mọi host.

## Phần chưa nghiệm thu

Chưa có Laravel HTTPS production được xác nhận. Link Render trả 403 text/plain của Vite, link Vercel là Web. OAuth native, FCM gửi/nhận thật, ngân hàng thật, camera trên điện thoại thật, kiểm toán trình đọc màn hình và iOS vẫn cần môi trường/cấu hình của nhóm. Máy ảo từng xuất hiện lỗi System UI/Google Play Services; không gán các lỗi môi trường đó thành PASS cho toàn bộ kiểm thử native.
