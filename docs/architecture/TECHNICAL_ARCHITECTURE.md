# Kiến trúc DineFlow hiện tại

React 19 + TypeScript trong `frontend/src/features` là frontend chính thức. Capacitor 8 đóng gói cùng `dist` cho Android/iOS. Laravel 12 trong `backend` phục vụ `/api/v1`; Firebase Auth xác minh danh tính. MySQL giữ dữ liệu nghiệp vụ và quyền. Không có nguồn quyền nghiệp vụ thứ hai ở React localStorage hoặc Firestore.

## Ranh giới

- `context/AuthContext`: Firebase identity, hồ sơ Laravel, active workspace, làm mới quyền/focus và phiên hết hiệu lực.
- `lib/apiClient`: kiểm tra base URL, Bearer token, workspace/participant/idempotency headers, timeout, hủy kết quả của phiên cũ; chỉ refresh một lần với 401.
- `features/shared`: layout, navigation theo vai trò, trạng thái tải/lỗi/rỗng, modal, toast, native lifecycle, API hooks.
- `features/customer`: QR/admission, giỏ và báo giá, tạo đơn, tiến độ, thanh toán/lịch sử riêng.
- `features/operations`: bàn, KDS, trạng thái phục vụ, tiếp nhận khách/thanh toán và món tạm hết.
- `features/personnel`: cấp/thu hồi quyền, thời hạn, scope và audit dành riêng Admin.
- `features/admin`: Dashboard thật, catalog/options/branch pricing, duyệt đăng ký và báo cáo.
- `lib/nativeAuth`, `lib/push`: adapter native và Web; không đưa khóa Firebase Admin vào client.

## Phân quyền và dữ liệu

Firebase token được server kiểm tra trước. Tài khoản SQL phải hoạt động. Role/permission còn hiệu lực được kiểm tra theo giờ server trên mỗi API, cùng phạm vi chi nhánh và quyền sở hữu/tham gia bàn. Header active workspace chỉ chọn role đã được cấp. UI dùng assigned roles, effective roles, active workspace và workspace permissions tách biệt.

Admin được xem/quản trị nhưng không tự có quyền làm phục vụ/bếp. Manager legacy giữ phạm vi chi nhánh; cashier được chuẩn hóa tương thích thành staff. Cập nhật quyền dùng version để ngăn ghi đè dữ liệu cũ và khóa transaction bảo vệ Admin cuối cùng.

QR là signed locator. Token participant không được ghi vào QR/URL. Server quyết định việc vào bàn và khóa phiên đã đóng. Giá được quote từ DB; client không gửi giá được tin cậy. Idempotency key được giữ nguyên qua lỗi mạng/tải lại cho lần đặt còn chưa xác định kết quả.

Đơn dùng số thứ tự ngày kinh doanh chi nhánh; transaction và cơ chế hàng chờ hiện có được giữ. KDS không nhận dữ liệu tài chính. Thanh toán phải thực thu/đối chiếu; VietQR không tự xác nhận.

## Đồng bộ và native

Polling 8–15 giây dùng hạ tầng hiện có, không thêm dịch vụ trả phí. Quyền cập nhật khi focus/resume; server từ chối ngay nếu quyền bị thu hồi. Thông báo đẩy FCM tùy chọn, outbox backend giữ tránh gửi trùng.

Android dùng JDK 21, SDK 36, min API 26. Debug mới được bật HTTP/mixed content và WebView debugging; production mặc định tắt, bắt buộc HTTPS. SystemBars xử lý insets bằng native, CSS vẫn hỗ trợ safe area trên Web/iOS. Back đóng modal trên cùng, về Trang chủ hoặc thu nhỏ app. Camera có fallback dán QR. Mất mạng hiển thị rõ và không báo thao tác ghi thành công.

Hướng dẫn vận hành: [React + Capacitor](../RUN_REACT_CAPACITOR.md). Hạn chế triển khai thật: [Production readiness](../release/PRODUCTION_READINESS.md).
