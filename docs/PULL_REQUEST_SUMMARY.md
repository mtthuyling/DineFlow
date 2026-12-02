## Thay đổi

Thống nhất DineFlow về React + TypeScript, đóng gói Android/iOS bằng Capacitor và dùng Laravel làm nguồn dữ liệu/phân quyền. Nhân viên đăng nhập một lần, được Admin cấp thêm Staff/Kitchen/Admin bằng checkbox, có scope chi nhánh và thời hạn; thu hồi/hết hạn được chặn ngay ở API và tự cập nhật workspace đang mở.

Đã chuyển các luồng QR/admission, báo giá/đặt đơn chống trùng, hàng chờ, KDS, phục vụ, tiền mặt/VietQR, lịch sử, catalog/giá chi nhánh và báo cáo sang React. Dashboard dùng dữ liệu server. Giữ thiết kế đăng nhập, thêm navigation theo vai trò và các trạng thái tải/lỗi/offline. Loại Flutter và nguồn demo/Firestore sync cũ sau kiểm thử parity; giữ font/giấy phép, backend, dữ liệu và SDK.

Capacitor có icon/splash, safe area, keyboard/Back/network/camera, native Google adapter và FCM tùy chọn. Đã vá lỗi AbortSignal.any trên WebView thật. Render preview chỉ mở đúng host dineflow-3lmy.onrender.com; host ngoài danh sách vẫn bị chặn. Production build kiểm tra HTTPS và JSON API trước phát hành.

## Kiểm chứng

- Laravel: 76 tests, 1.082 assertions đạt.
- Frontend: 15 tests đạt; Web TypeScript/Vite build đạt.
- Chrome + Laravel/SQLite riêng: 4 kịch bản tích hợp đạt, bao gồm cấp/thu hồi/thời hạn, scope/last Admin, lost-response/reload retry không trùng đơn, QR → bếp → phục vụ → tiền mặt/VietQR demo → đóng phiên và catalog/giá/tạm hết.
- Android sync/build APK đạt; đã cài/mở và tải 11 món qua Laravel local. Máy ảo có lỗi System UI/Google Play Services nên chưa ghi PASS toàn bộ Back/camera/keyboard native.
- npm audit hiện 0 vulnerabilities.
- Preview local kiểm tra Host Render trả 200 và host khác trả 403.

## Trước khi phát hành

Cần deploy backend mới và migration tiến tới; giữ APP_KEY và sao lưu DB, không migrate:fresh. Cần xác nhận URL Laravel HTTPS thật, CORS, Firebase verified profiles/Authorized Domains, native OAuth/SHA/FCM, ngân hàng thật và signing. Link Render được bổ sung hiện trả 403 từ Vite preview, chưa phải Laravel API; bản sửa host chưa được deploy lên dịch vụ thật. Không tự cấu hình URL Web làm API.

Chưa build/nghiệm thu iOS do chưa có macOS/Xcode. Tests fixture không chứng minh tài khoản Firebase hay giao dịch production đã đạt. Không thay domain/DNS/Vercel Project, không thêm dịch vụ trả phí, không đổi Git identity hoặc tự merge main.

Toàn bộ lịch sử được bàn giao trên Hoang-Lam theo yêu cầu. Xem README, docs/RUN_REACT_CAPACITOR.md, docs/REACT_CAPACITOR_MIGRATION.md và docs/release/PRODUCTION_READINESS.md.
