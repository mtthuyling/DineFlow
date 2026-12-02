> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Backlog theo phụ thuộc

| Milestone | Ưu tiên | Phạm vi và điều kiện nghiệm thu |
| --- | --- | --- |
| 0 | P0 | Đối chiếu `work`, bảo toàn thay đổi, chạy React baseline, audit SQL và rủi ro. |
| 1 | P0 | Flutter Android, iOS scaffold, Material 3 sáng/tối, vi/en, đăng nhập/đăng ký/khôi phục, guest, trạng thái mất mạng, phân luồng role. |
| 2 | P0 | Firebase Auth email, xác minh, Google, lưu/thu hồi phiên. Xác minh thật trên Android. Lập danh sách nhập UID cũ và kiểm thử quyền API. |
| 3 | P0 | Laravel, schema chuẩn, dữ liệu seed demo có nhãn, menu công khai có tìm kiếm/phân trang, auth/me và chính sách theo chi nhánh. |
| 4 | P0 | QR và phiên bàn, chi tiết món/size/topping/dị ứng, giỏ và voucher, đơn và theo dõi, gọi phục vụ, yêu cầu hóa đơn, sơ đồ bàn và chuyển/gộp bàn. KDS từng món và phục vụ giao món. Outbox, Reverb và đồng bộ web/mobile. |
| 5 | P0 | POS, tiền mặt, VietQR chờ đối soát, chống thanh toán lặp, chia/gộp hóa đơn, hoàn tiền và đối soát ca. Kho, công thức/giá vốn, nhập/xuất/hoàn tác. |
| 6 | P1 | Chi nhánh/menu/bàn/QR, nhân sự/role/ca, nhà cung cấp/đơn nhập, voucher, CRM, lịch sử đơn, review, hội viên, báo cáo và audit log. FCM và ảnh. Cảnh báo quá hạn và trạm bếp. |
| 7 | P1 | Offline menu/giỏ, replay và E2E web/mobile, bảo mật, CI, Crashlytics/Analytics/Performance/App Check, tài liệu triển khai. |
| Sau P0/P1 | P2 | Đặt bàn, mở rộng loyalty/CRM và tối ưu vận hành. |

Luồng phụ thuộc chính: xác thực + menu → phiên bàn → đơn và món → realtime/KDS → POS và kho → báo cáo. Chạy test và kiểm tra dữ liệu thực tại từng bước.
