> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Đăng nhập đa vai trò DineFlow

Báo cáo dưới đây lưu lại phiên bản nhiều vai trò trước ngày 21/11/2026. Bản hiện hành có ba vai trò nhân viên. Khách sử dụng khu vực QR riêng. [Ma trận quyền và chi nhánh hiện hành](architecture/TECHNICAL_ARCHITECTURE.md)

Nhánh `feature/dineflow-flutter-mobile`. MySQL cục bộ `dineflow_v2` đã chạy migration `2026_11_15_080020_create_user_roles_table`. Truy vấn chỉ đọc xác nhận tài khoản thử có vai trò chính Staff, đủ sáu vai trò, trạng thái active và chi nhánh `demo-q1`.

## Luồng đăng nhập và quyền API

1. Firebase xác thực UID và phát ID token. Flutter lấy hồ sơ Laravel bằng `GET /api/v1/auth/me`, gồm vai trò chính, vai trò được cấp và các chi nhánh.
2. Flutter dùng lựa chọn trên màn đăng nhập email hoặc Google sau khi xác minh UID và quyền tương ứng trong Laravel. Nếu lựa chọn thiếu quyền hoặc chi nhánh bắt buộc, ứng dụng báo lỗi và hiển thị các workspace có thể chọn. Khi khôi phục phiên mà chưa có lựa chọn, tài khoản một vai trò vào thẳng workspace và tài khoản nhiều vai trò mở danh sách. Dùng biểu tượng lưới trên AppBar để chuyển vai trò trong cùng phiên Firebase. Customer mở `/menu`. URL nội bộ chỉ vào được khi khớp vai trò đang chọn.
3. Dio gửi `X-DineFlow-Role` trên API nghiệp vụ cùng Bearer token. Laravel kiểm tra header có đúng một giá trị thuộc grants trong `users`/`user_roles`. Vai trò của request quyết định quyền nghiệp vụ và phạm vi. Ví dụ, chọn Kitchen với tài khoản có Admin chỉ được dùng API bếp trong chi nhánh được gán. Khi header thiếu, client cũ dùng quyền vai trò chính.
4. Khi thu hồi quyền, khóa tài khoản hoặc lỗi phiên, ứng dụng làm mới hồ sơ và chuyển hướng theo kết quả mới. Đổi vai trò làm mới client và các nguồn dữ liệu phụ thuộc. Request đang lấy token của workspace cũ bị hủy trước khi gửi nếu workspace đã đổi. Đăng xuất xóa lựa chọn vai trò khỏi bộ nhớ.

React xác thực lựa chọn đăng nhập bằng hồ sơ Firestore cho cả email và Google. Workspace lưu trong phiên trình duyệt theo UID và chỉ được khôi phục sau khi kiểm tra lại quyền và chi nhánh. Flutter sử dụng các quyền trong Laravel. Theo yêu cầu review, tài khoản thử có vai trò chính Admin đã được bổ sung năm vai trò còn lại và gán chi nhánh `demo-q1` trên MySQL cục bộ. Laravel trả `200` cho cả sáu lựa chọn qua `/api/v1/auth/me` khi kiểm tra với Firebase mô phỏng. Staff đọc được bàn và Kitchen đọc được hàng đợi trong chi nhánh, còn Kitchen nhận `403` khi gọi API Admin.

## Tệp thay đổi

| Nhóm | Tệp và mục đích |
| --- | --- |
| Laravel phân quyền | `app/Auth/AccountDenial.php`, `app/Auth/RestaurantAccess.php`, `app/Http/Middleware/ResolveFirebaseAccount.php` kiểm tra role trên từng request và trả mã lỗi có cấu trúc. |
| Laravel API | `app/Http/Controllers/{AdminCatalog,AdminPersonnel,BranchOrder}Controller.php` dùng quyền từ active role. `routes/api.php` định danh route khám phá hồ sơ. `config/cors.php` cho phép header mới. |
| Laravel test | `tests/Feature/AccountRoleMatrixTest.php` kiểm tra quyền từng role, thông tin hồ sơ, chi nhánh và thu hồi. `TableOrderingTest.php` kiểm tra preflight. Ca Staff + Kitchen cũ được chỉnh để mặc định Staff trả 403 ở API bếp và gửi Kitchen rõ ràng thì trả 200. |
| Flutter phiên và API | `app.dart`, `core/authorized_api.dart`, `core/ui_errors.dart`, `features/auth/{data/active_role.dart,data/session.dart,domain/account.dart}` quản lý lựa chọn, route, header, retry và lỗi phiên. |
| Flutter giao diện | `features/auth/presentation/{role_selection_page,session_page}.dart`, `features/operations/presentation/workspace_body.dart`, `features/menu/presentation/menu_page.dart` thêm chọn vai trò và áp dụng đúng phạm vi. `features/{menu/data/table_entry,tables/presentation/tables_page}.dart` thu hồi QR giữ trong bộ nhớ của workspace cũ khi đổi vai trò. `l10n/app_{en,vi}.arb` thêm nhãn. |
| Flutter test | `test/{widget_test,stage_two_api_test,stage_two_workspace_test}.dart` kiểm tra parse, lựa chọn, chuyển, hủy request cũ, header, quyền bị thu hồi và đăng xuất. |
| Tài liệu | `mobile/README.md`, `docs/DINEFLOW_FLUTTER_API_CONTRACT.md` và `docs/rebuild/02-architecture.md`. |

Đường dẫn nhóm Laravel tương đối với `backend/`, nhóm Flutter tương đối với `mobile/lib/` hoặc `mobile/` cho test.

## Kết quả kiểm thử

- Laravel **40 PASS, 0 FAIL, 507 assertions** trên SQLite trong bộ nhớ, Firebase mô phỏng. Có sáu vai trò trên một UID, ca Staff một vai trò, Staff + Kitchen, chọn role ngoài grants, đổi quyền theo request, phạm vi chi nhánh, thanh toán, hủy đơn, thu quyền, locked, thiếu token và CORS preflight.
- `dart analyze --fatal-infos` không phát hiện vấn đề. `flutter test` **19 PASS, 0 FAIL**. Hai ca bổ sung kiểm tra luồng đăng nhập bằng mật khẩu khi Firebase phát sự kiện UID trước khi trả credential. Hồ sơ Admin có Staff mở Staff và gửi header `staff`. Hồ sơ chỉ có Admin được báo thiếu quyền và không gọi API Admin khi chọn Staff. Các ca trước kiểm tra đổi workspace trong cùng UID, chặn URL, xóa lựa chọn khi đăng xuất, hủy request cũ và tải lại khi bị thu hồi role.
- React **7 PASS, 0 FAIL**. Kiểm tra khôi phục workspace, quyền theo chi nhánh và trường hợp có Admin nhưng thiếu quyền Staff, Kitchen hoặc Customer. TypeScript và Vite build thành công.
- `flutter build web` **PASS** với tập tin cấu hình cục bộ. Bản JavaScript build thành công, Wasm dry run có cảnh báo từ thư viện Google Sign-In Web gián tiếp.
- Ca bổ sung Chrome headless và Laravel HTTP loopback không chạy được vì hệ thống duyệt tự động hết hạn mức. CORS đã được kiểm thử qua Laravel feature test. Chưa xác nhận đăng nhập thật và thao tác đủ sáu vai trò qua Firebase trên Chrome trong lượt này.

## Thử trên Chrome

Giữ Laravel chạy ở cổng 8000 và cho phép CORS từ `http://localhost:7357`. Dùng [hướng dẫn VS Code](../mobile/README.md#chạy-trong-vs-code).

```powershell
Set-Location mobile
flutter run -d chrome --web-hostname=localhost --web-port=7357 --dart-define-from-file=web-config.local.json
```

Đăng nhập tài khoản thử và chọn Kitchen trên màn đăng nhập để mở bếp. Trong menu chuyển workspace, kiểm tra sáu mục Customer, Staff, Cashier, Kitchen, Manager, Admin. Chuyển Staff để xem sơ đồ bàn, chọn Cashier để xem đơn chờ thanh toán và chọn Admin để mở quản trị. Trong Chrome DevTools, dùng Network xem header `X-DineFlow-Role` của các request nghiệp vụ. Chuyển Customer để kiểm tra `/menu`. Đăng xuất và chọn Staff khi đăng nhập lại để kiểm tra điều hướng ngay lúc xác thực.
