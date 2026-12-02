# Design system React

Giao diện chạy trong `frontend/src/App.css`, thành phần dùng chung trong `frontend/src/features/shared/ui.tsx`. Màn đăng nhập tiếp tục dùng thiết kế thương hiệu hiện có và stylesheet riêng.

| Thành phần | Quy tắc |
| --- | --- |
| Typography | Plus Jakarta Sans đóng gói tại public/fonts; giá VND định dạng vi-VN. Font/giấy phép được giữ từ tài nguyên dùng chung. |
| Nền/chữ | Nền #F6F5F0, thẻ trắng, chữ #26342F, chữ phụ #63716B, viền #DBE1DC. |
| Hành động chính | #9B4627 và chữ trắng; trạng thái có nhãn chữ, không chỉ dựa vào màu. |
| Kitchen | Bề mặt tối riêng để đọc phiếu và trạng thái chế biến. |
| Khoảng cách | Các khoảng nội dung chủ đạo 8–26px; thẻ/modal có bo góc nhất quán. |
| Điều hướng | Điện thoại 5 tab cố định theo workspace, badge yêu cầu phục vụ. Desktop sidebar. Header có chi nhánh và workspace hợp lệ. |
| Controls | Vùng nhấn tối thiểu 44px, label/aria-label, focus ring, nút disabled khi đang ghi server. Không thay icon bằng emoji. |
| Modal | HTML dialog có focus và Escape; không đóng khi đang lưu. Native Back ưu tiên dialog trên cùng. |
| Trạng thái | Skeleton khi tải, trạng thái rỗng, lỗi có thử lại, toast sau phản hồi thật và cảnh báo offline. |
| Safe area | CSS env trên Web/iOS; Android SystemBars native insets. Bottom nav có chừa chỗ trong nội dung. |
| Chuyển động | Chuyển màu nhẹ; tôn trọng prefers-reduced-motion, không hiệu ứng ăn mừng che nghiệp vụ. |

Không dùng dữ liệu mẫu dự phòng khi API lỗi. Dashboard hiển thị lỗi/chưa có dữ liệu dựa trên phản hồi server. Thông báo về thanh toán chỉ thành công sau xác minh và ghi server.

Nguồn kiểm chứng hiện tại: [nghiệm thu UI](../testing/UI_UX_ACCEPTANCE.md). Tương phản/trình đọc màn hình trên thiết bị thật vẫn cần nghiệm thu trước phát hành.
