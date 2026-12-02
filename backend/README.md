# DineFlow REST API

Admin có thể cấp/thu hồi workspace Phục vụ/Bếp phụ cho nhân viên theo chi nhánh mà không thay vai trò chính hoặc phiên Firebase. API, kiểm thử và cách sử dụng ở [quyền hỗ trợ theo ca](../docs/STAFF_SUPPORT_WORKSPACES_2026-11-28.md). Tính năng dùng các bảng grant hiện có, không cần migration mới.

Manager hiện là workspace riêng theo chi nhánh: bàn, đơn, tình trạng món, yêu cầu khách, thanh toán và báo cáo doanh thu. Mọi API kiểm tra vai trò đang hoạt động và grant chi nhánh; quyền cấu hình chuỗi, hoàn tiền và cấp quyền nhân sự vẫn thuộc Admin. Chạy `php artisan migrate` khi nâng cấp để chuyển grant Manager cũ. Xem [báo cáo kiểm thử và tài khoản](../docs/DINEFLOW_WEB_PARITY_2026-11-27.md).

PHP 8.3 có PDO MySQL/SQLite và sodium, Composer, MySQL. Tạo database và user riêng cho DineFlow v2. Từ root:

```powershell
Set-Location backend
composer install
Copy-Item .env.example .env
php artisan key:generate
# Điền DB_DATABASE, DB_USERNAME và DB_PASSWORD trong .env.
php artisan migrate
php artisan serve --host=127.0.0.1 --port=8000
```

Để React Web gọi Laravel ở cổng 5173, đặt `$env:DINEFLOW_WEB_ORIGINS='http://localhost:5173,http://127.0.0.1:5173,https://localhost,capacitor://localhost'` trong terminal Laravel trước khi chạy server. Biến này là danh sách origin cách nhau bằng dấu phẩy. Tệp `.env.example` mặc định để trống.

Nếu PHP XAMPP chưa bật sodium và zip trong `php.ini`, có thể dùng các DLL đã cài cho riêng lệnh. Ví dụ, thay `composer install` bằng `php -d extension=sodium -d extension=zip "$env:ProgramData/ComposerSetup/bin/composer.phar" install` và thêm `-d extension=sodium` sau `php` khi chạy Artisan.

Menu mẫu dùng trong database phát triển riêng:

```powershell
php artisan db:seed --class=DemoMenuSeeder
Invoke-RestMethod http://127.0.0.1:8000/api/v1/branches
Invoke-RestMethod 'http://127.0.0.1:8000/api/v1/menu-items?branch_id=demo-q1'
php artisan test
```

Khi kiểm thử nhanh trên laptop, có thể đặt `DB_CONNECTION=sqlite` và `DB_DATABASE` thành đường dẫn tuyệt đối tới tệp SQLite riêng trong `backend/database/`. Tạo tệp rỗng trước khi chạy migrate và chỉ seed demo trên database đó. Xem [API E‑Menu và bàn](../docs/rebuild/08-table-order-flow.md).

`GET /api/v1/auth/me` cần Firebase ID token hợp lệ. UID đã có hồ sơ Laravel tiếp tục đăng nhập dù emailVerified=false; UID mới cần xác minh email trước khi tạo hồ sơ khách. Xem [tương thích đăng nhập](../docs/LOGIN_COMPATIBILITY.md). Cài ADC phù hợp trong môi trường máy chủ và đặt `FIREBASE_PROJECT_ID` trong `.env`. Sử dụng project Firebase hiện có. Quyền đến từ bảng `users` và `user_branches`, theo UID. Chỉ bật `DINEFLOW_CUSTOMER_PROVISIONING=true` sau khi rà soát và nhập hồ sơ cũ, gồm tài khoản bị khóa. Xem [kế hoạch chuyển quyền](../docs/rebuild/02-architecture.md). Test API dùng SQLite in-memory và thay bộ xác minh Firebase để kiểm tra quyền phía Laravel độc lập.

Chuẩn bị tệp JSON trong thư mục Git ignore `backend/storage/app/private/`, dạng mảng các hồ sơ có `uid`, `name`, `email`, `role`, `status`, và `branchId` nếu có. Lấy UID/email từ Authentication, lấy role/status/branchId từ Firestore và rà soát trước khi nhập.

```powershell
php artisan dineflow:import-firebase-profiles storage/app/private/legacy-profiles.json
php artisan dineflow:import-firebase-profiles storage/app/private/legacy-profiles.json --apply
```
