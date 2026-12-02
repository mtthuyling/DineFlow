# Tương thích đăng nhập tài khoản đã có

Tài khoản đã được tạo/import trong Laravel bằng Firebase UID tiếp tục đăng nhập bằng Firebase Authentication, kể cả khi emailVerified=false. Không tự đổi trạng thái xác minh trên Firebase và không gán vai trò dựa vào email hay nút chọn phía client.

Laravel vẫn xác minh chữ ký token, phiên hết hạn/thu hồi, trạng thái vô hiệu hóa Firebase, trạng thái khóa trong database, vai trò đang có hiệu lực và phạm vi chi nhánh. UID chưa có hồ sơ phải xác minh email trước khi được tự tạo hồ sơ khách; tên email giống Admin không cấp quyền Admin.

Frontend gọi auth/me để backend quyết định thay vì chặn mọi tài khoản chỉ vì emailVerified=false. Màn hình xác minh chỉ hiện khi backend trả email_unverified. Khi hết hạn/thu hồi quyền, hồ sơ có thể vẫn đăng nhập được như khách nhưng không giữ quyền nhân viên đã thu hồi.

Phải triển khai **cả Laravel và frontend** từ Hoang-Lam cho thay đổi này. Chỉ redeploy Vercel trong khi Laravel còn bản cũ vẫn có thể bị email_unverified. Hồ sơ và role của tài khoản cũ phải được import vào database online theo UID trước; không lấy database local hoặc việc thêm Firebase user làm bằng chứng database online đã có quyền.

Kiểm tra hồi quy: Admin/Staff/Kitchen/Manager/Customer đã có hồ sơ được đăng nhập; khóa tài khoản vẫn bị từ chối; UID khác dùng email giống Admin không được tạo hồ sơ chưa xác minh; browser chạy Admin fixture emailVerified=false qua dashboard/cấp quyền và luồng nghiệp vụ.
