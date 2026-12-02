# Triển khai Laravel DineFlow lên Render

Frontend nằm trên Vercel; tạo Web Service riêng cho thư mục backend. Không dùng URL Vite làm API. Cấu hình này giữ MySQL hiện tại, không tạo dịch vụ tính phí, không tự nhập dữ liệu demo hay cấp Admin.

## 1. Chuẩn bị MySQL online

Cần một MySQL server có dữ liệu lưu bền vững và cho Render kết nối. MySQL trong XAMPP trên laptop không phải database online. Không chạy MySQL hoặc SQLite trong filesystem tạm của Web Service Render.

Lấy từ nhà cung cấp: Host, Port, Database, Username, Password và CA certificate nếu yêu cầu TLS. Không gửi password/service-account JSON qua chat hay commit vào Git. Tạo database/user dành riêng cho DineFlow; dùng user có quyền migration trên database này.

Chưa chọn/mua gói nào thay người dùng. Không coi trial là dịch vụ miễn phí lâu dài. Aiven đã thông báo ngừng nhận MySQL Free mới; không làm theo hướng dẫn cũ khẳng định MySQL Aiven luôn miễn phí: https://aiven.io/free-mysql-database-retired . Nếu bắt buộc chi phí 0, cần chọn nhà cung cấp còn đáp ứng hoặc thực hiện kiểm thử/chuyển PostgreSQL riêng, không chỉ đổi DB_CONNECTION.

## 2. Tạo Render Web Service

New → Web Service → GitHub → mtthuyling/DineFlow.

| Mục | Giá trị |
| --- | --- |
| Name | dineflow-api (hoặc tên còn trống) |
| Branch | Hoang-Lam |
| Root Directory | backend |
| Language / Runtime | Docker |
| Dockerfile Path | ./Dockerfile (tính từ Root Directory) |
| Docker Build Context | . (backend) |
| Docker Command | để trống, dùng CMD có sẵn |
| Health Check Path | /up |

Không điền npm/vite vào Build/Start Command cho dịch vụ Laravel. Nếu form đang là Node, tạo Web Service Docker riêng. Chọn gói theo ngân sách đã thống nhất; hướng dẫn này không yêu cầu mua gói. /up kiểm tra ứng dụng khởi động; /api/v1/branches mới kiểm tra được kết nối database.

## 3. Environment và Secret Files

Dùng [mẫu biến](../backend/deploy/render.env.example). Mẫu không chứa thông tin đăng nhập thật. Không nhập nguyên các giá trị rỗng rồi Deploy.

| Biến | Cách điền |
| --- | --- |
| APP_NAME | DineFlow |
| APP_ENV | production |
| APP_DEBUG | false |
| APP_KEY | Khóa Laravel cố định; giữ khóa cũ nếu nâng cấp hệ thống |
| APP_URL | URL HTTPS của Web Service Laravel vừa tạo |
| LOG_CHANNEL | stderr |
| DB_CONNECTION | mysql |
| DB_HOST, DB_PORT | Host/port MySQL online từ nhà cung cấp |
| DB_DATABASE, DB_USERNAME, DB_PASSWORD | Thông tin database riêng của nhóm |
| MYSQL_ATTR_SSL_CA | /etc/secrets/mysql-ca.pem nếu nhà cung cấp yêu cầu CA |
| SESSION_DRIVER | array |
| CACHE_STORE | database |
| QUEUE_CONNECTION | database |
| DINEFLOW_RUN_MIGRATIONS | true để chạy migration tiến tới khi khởi động |
| DINEFLOW_WEB_ORIGINS | Origin Web chính xác, cách nhau bằng dấu phẩy; không có dấu / cuối |
| FIREBASE_PROJECT_ID | ID dự án Firebase hiện có của nhóm |
| GOOGLE_APPLICATION_CREDENTIALS | /etc/secrets/firebase-service-account.json |
| DINEFLOW_CUSTOMER_PROVISIONING | false khi chưa rà soát/import hồ sơ cũ |
| DINEFLOW_PUSH_ENABLED | false cho đến khi worker/FCM đã cấu hình |
| DINEFLOW_PAYMENT_DEMO | false |

Ví dụ DINEFLOW_WEB_ORIGINS: https://dine-flow-git-hoang-lam-mlinh.vercel.app,https://localhost,capacitor://localhost . Thêm domain Web production thực tế của nhóm; không dùng wildcard toàn bộ Vercel.

APP_URL phải là URL backend mới, không phải URL Vercel hay localhost. Production kiểm tra hostname API theo APP_URL (hoặc DINEFLOW_RESTAURANT_HOST nếu đã đặt); dùng sai host sẽ trả 404 dù /up vẫn hoạt động. Nếu có DINEFLOW_RESTAURANT_HOST cũ, cập nhật thành hostname backend mới, không kèm https:// hay đường dẫn.

Nếu hệ thống hoàn toàn mới, tạo APP_KEY trên máy trong thư mục backend: `php artisan key:generate --show`. Chép kết quả vào Render; không đổi mỗi lần deploy. Lệnh --show không sửa khóa local.

Trong Render Environment → Secret Files, thêm:

- mysql-ca.pem: certificate CA do nhà cung cấp MySQL cấp. Nếu dùng CA công cộng và không cần file riêng, bỏ biến MYSQL_ATTR_SSL_CA theo hướng dẫn nhà cung cấp; không tắt xác minh TLS để né lỗi.
- firebase-service-account.json: khóa service account đúng dự án Firebase, do quản trị dự án cấp. Không dùng Firebase Web API key thay file này.

Image không nhúng .env, secret JSON, database local hoặc vendor/cache từ laptop. Render gắn file bí mật tại /etc/secrets; Apache được cấp nhóm đọc file runtime. Không khai báo password làm Docker ARG.

## 4. Deploy và khởi tạo dữ liệu

Deploy sau khi có database/khóa. Khi DINEFLOW_RUN_MIGRATIONS=true, startup chạy `php artisan migrate --force --no-interaction`; lỗi migration chặn startup, không reset DB. Sao lưu trước khi nâng cấp DB đã có dữ liệu. Không chạy migrate:fresh trên dữ liệu cần giữ. Sau đợt migration có thể đặt lại false; lần nâng cấp có migration mới phải bật lại hoặc chạy migration bằng công cụ quản trị.

Mở URL Laravel cộng `/api/v1/branches`: phải nhận JSON, không phải HTML React/403 Vite. Database mới có thể trả danh sách rỗng; điều này không có nghĩa đã nhập món hay hồ sơ nhân viên.

Để đăng nhập đủ vai trò: import hồ sơ đã rà soát theo UID Firebase bằng `dineflow:import-firebase-profiles`, xem backend/README.md. Firebase Auth không tự mang quyền Firestore sang MySQL. Không seed người dùng giả để bỏ qua xác minh. Việc nhập menu/dữ liệu cũ cần nguồn dữ liệu và rà soát riêng. Lệnh DemoMenuSeeder chỉ dành cho database demo riêng, không tự chạy khi deploy.

FCM cần thêm worker/scheduler riêng nếu bật; image Web này không tự chạy worker. Thanh toán thật cần DINEFLOW_BANK_BIN, DINEFLOW_BANK_ACCOUNT, DINEFLOW_BANK_NAME đúng nhà hàng. File upload cục bộ trên Render không bền vững; không lưu dữ liệu nghiệp vụ ở đó.

## 5. Nối Vercel

Vercel → DineFlow → Settings → Environment Variables:

- VITE_API_URL = URL Laravel thật + /api/v1.
- VITE_ORDER_WEB_URL = URL HTTPS giao diện Web.
- Giữ cấu hình VITE_FIREBASE_* đúng Firebase hiện tại; không đưa service-account JSON vào biến VITE_*.

Chọn Preview cho Hoang-Lam; chỉ áp dụng Production khi sẵn sàng phát hành. Deployments → Redeploy sau khi đổi biến vì Vite đóng gói chúng lúc build. Kiểm tra menu, đăng nhập, auth/me, quyền Admin, cấp/thu hồi workspace, tạo đơn và thanh toán với dữ liệu nghiệm thu.

Tài liệu chính thức: https://render.com/docs/deploy-php-laravel-docker ; https://render.com/docs/docker-secrets ; https://vercel.com/docs/environment-variables/managing-environment-variables .
