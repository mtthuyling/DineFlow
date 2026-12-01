# DineFlow · Thiết kế Flutter

| Thành phần | Giá trị hoặc quy tắc đang dùng | Nguồn |
|---|---|---|
| Hành động chính | Xanh #17765A trên nền sáng, trắng trên nút chính. | `mobile/lib/core/app_theme.dart` |
| Chữ và bề mặt | Chữ chính #122520, phụ #54665E, nền #F7F8F5, thẻ trắng, viền #E7EAE5. Chế độ tối có bộ màu riêng. | `dineFlowTheme` |
| Typography | Plus Jakarta Sans, cấp chữ của Material 3. Giá theo định dạng tiền của giao diện. | `app_theme.dart`, `dine_widgets.dart` |
| Điều hướng | NavigationBar và NavigationDestination có nhãn. Badge đếm từ dữ liệu khi có việc đang chờ. | `product_navigation.dart` |
| Danh tính | DineBrand giữ tên DineFlow mặc định. Admin sửa tên và URL logo HTTPS. Menu lấy từ API hồ sơ nhà hàng. | `restaurant_profile_form.dart`, `menu_page.dart` |
| Thực đơn | Ảnh JPEG theo món, tên, giá, tùy chọn và hành động thêm. Dùng danh sách trên màn hẹp và lưới thích ứng trên màn rộng. | `menu_page.dart`, `dish_sheet.dart` |
| Phiếu | Số phiếu, bàn, trạng thái bằng chữ và thời gian. Tiền, thời gian chờ, số đơn phía trước đều lấy từ Laravel. | `customer_session_pane.dart`, `order_boards.dart` |
| Thanh toán | Bước xác nhận riêng cho thu tiền. Chữ cảnh báo tài khoản demo đặt cạnh mã QR. Báo cáo có nhãn số tiền cho từng ngày. | `service_desk.dart`, `admin_workspace.dart` |

Khoảng cách trong nội dung thường 8, 12, 16 hoặc 24 dp. Các màn phục vụ, bếp và quản trị dùng bố cục thích ứng. Admin và Kitchen đổi bố cục ở 850 dp. Tên món và ghi chú phải xuống dòng khi chữ lớn. Giữ biểu tượng kèm nhãn cho trạng thái và hành động có hậu quả tài chính.

Phạm vi kiểm chứng responsive có trong [nghiệm thu UI](../testing/UI_UX_ACCEPTANCE.md). Cần kiểm toán tương phản, trình đọc màn hình, bàn phím và hình ảnh thực tế của mọi workspace trước phát hành.
