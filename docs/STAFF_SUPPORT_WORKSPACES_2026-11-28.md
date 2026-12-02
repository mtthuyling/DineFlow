> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Quyền hỗ trợ Phục vụ / Bếp — 28/11/2026

## Cách sử dụng

1. Đăng nhập Admin, chọn đúng chi nhánh.
2. Vào **Quản lý → Nhân sự**. Nhấn biểu tượng **Phân quyền làm việc** cạnh tên nhân viên.
3. Ví dụ nhân viên có vai trò chính Bếp: giữ ô Bếp, tích thêm **Phục vụ**, rồi **Lưu**.
4. Nhân viên dùng biểu tượng **Chuyển khu làm việc** trên thanh đầu để chuyển giữa Bếp và Phục vụ, dùng nguyên tài khoản và phiên Firebase hiện tại.
5. Cuối ca, Admin mở lại hộp đó, bỏ tích Phục vụ rồi Lưu. Quyền Bếp vẫn giữ nguyên.

Đây là cấp và thu hồi thủ công theo ca như yêu cầu; không tự hết quyền vào nửa đêm. Vai trò chính được khóa trong hộp quyền hỗ trợ. Muốn đổi công việc chính vẫn dùng chức năng sửa nhân sự hiện có.

Quyền phụ gắn với chi nhánh đang chọn. Nếu nhân viên còn được cấp Phục vụ ở chi nhánh khác, workspace đó vẫn tồn tại nhưng chỉ mở được chi nhánh còn quyền. Nếu đây là quyền Phục vụ cuối cùng và đã bị thu hồi, app không còn hiển thị lựa chọn Phục vụ.

## Cập nhật trên thiết bị nhân viên

- API kiểm tra grant hiện tại ở mỗi yêu cầu; yêu cầu mới sau khi lưu thu hồi sẽ bị từ chối nếu dùng quyền đã mất, kể cả ID token cũ còn hiệu lực.
- App kiểm tra hồ sơ mỗi 15 giây khi đang chạy và tải lại ngay khi quay lại từ nền. Quyền giữ nguyên không làm workspace nhấp nháy tải lại. Mất mạng tạm thời không tự đăng xuất; server vẫn kiểm tra quyền khi nhận yêu cầu.
- Nếu đang mở Phục vụ lúc quyền bị thu hồi, lựa chọn cũ bị xóa và router chuyển về vai trò còn hợp lệ hoặc màn chọn vai trò. Không cần đăng xuất để mở lại Bếp.
- Timer được hủy khi đổi người dùng, đăng xuất hoặc provider bị dispose.

## Phạm vi API và bảo vệ dữ liệu

`GET /api/v1/admin/branches/{branch}/staff/{user}/workspaces` lấy quyền hiện tại. `PUT` cùng URL lưu các ô đã chọn:

```json
{
  "roles": ["staff", "kitchen"],
  "expected_roles": ["kitchen"]
}
```

Chỉ vai trò Admin đang hoạt động được gọi. Nhân viên phải đã tồn tại và được gán vào chi nhánh. Hai ô này chỉ cấp Staff/Kitchen; không cấp Admin/Manager, không đổi vai trò chính hay mật khẩu. Hồ sơ đang khóa vẫn bị chặn khi sử dụng quyền.

Server khóa hàng người dùng trong transaction, giữ grant chi nhánh khác, cập nhật user_roles/workspace_branch_grants/user_branches và ghi access_audit_events với người cấp, người nhận, chi nhánh, quyền trước/sau. Không cần migration mới. Các grant alias cũ không còn thuộc vai trò đang hoạt động được dọn trước khi thêm quyền để không mở nhầm chi nhánh khác.

Nếu quyền đã thay đổi từ lần mở hộp, server trả 409 thay vì ghi đè âm thầm. App yêu cầu tải lại. Gửi lại một yêu cầu đã áp dụng thành công không tạo thêm audit hoặc đổi quyền lần nữa. Lưu thất bại giữ nguyên lựa chọn để thử lại, không hiển thị thông báo thành công.

## Kiểm thử

| Kiểm tra | Kết quả |
| --- | --- |
| Laravel, toàn bộ bộ kiểm thử | 70 tests, 1.021 assertions đạt. |
| PHP Pint | Các file PHP thêm/sửa đạt. |
| Flutter, toàn bộ bộ kiểm thử | 40 tests đạt. |
| Dart analyzer | Không có lỗi/cảnh báo/info. |
| Flutter Web | Build JavaScript thành công. Wasm dry run còn cảnh báo sẵn có từ google_identity_services_web. |
| Android debug | Gradle assembleDebug thành công trong 25 giây. APK mới: mobile/build/app/outputs/apk/debug/app-debug.apk, cấu hình API emulator 10.0.2.2. Còn cảnh báo KGP/Gradle deprecated sẵn có. |

Các ca mới bao gồm: dùng nguyên token Bếp vào Phục vụ sau khi được cấp; thu hồi rồi token đó bị từ chối; Bếp vẫn hoạt động; kiểm tra ngày hôm sau; Admin đang dùng workspace Staff không được cấp quyền; không sửa tài khoản Admin; giữ chi nhánh khác; không khôi phục grant alias cũ; request cũ không ghi đè quyết định mới; hủy chỉnh sửa; lỗi lưu và thử lại; hiển thị ở 390 px; tự cập nhật quyền khi đang mở và khi trở lại app; không gửi request kiểm tra quyền sau khi đăng xuất.

Test backend dùng SQLite và Firebase verifier giả lập. Widget tests dùng HTTP/Firebase mock để điều khiển hai phía Admin/nhân viên. Đây chưa phải E2E với hai thiết bị và tài khoản Firebase thật. Những vướng mắc tài khoản thật đã ghi trong [báo cáo ngày 27/11](DINEFLOW_WEB_PARITY_2026-11-27.md).

## Commit trên Hoang-Lam

- [18b75aa](https://github.com/mtthuyling/DineFlow/commit/18b75aa): API Admin cấp và thu hồi workspace hỗ trợ theo chi nhánh.
- [203cebf](https://github.com/mtthuyling/DineFlow/commit/203cebf): chặn grant mới kích hoạt quyền alias cũ ở chi nhánh khác.
- [12d9334](https://github.com/mtthuyling/DineFlow/commit/12d9334): hộp checkbox, danh sách nhân sự có nhiều vai trò, cập nhật quyền trong phiên và kiểm thử Flutter.

Chỉ push origin/Hoang-Lam, không push main. Đã đối chiếu remote main vẫn ở 51c6e01b9922c987b5cd7c2f2883a3e34c62e8da sau các commit chức năng.
