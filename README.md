# DineFlow - Hệ Thống E-Menu & Quản Lý Nhà Hàng Thông Minh (F&B Management System)

DineFlow là giải pháp phần mềm khép kín phục vụ ngành F&B (Nhà hàng, quán ăn, quán cà phê, chuỗi chi nhánh ẩm thực vừa và lớn). Hệ thống kết nối liền mạch từ lúc thực khách quét mã QR tại bàn, xem thực đơn, gọi món, theo dõi tiến độ món ăn theo thời gian thực đến khi bếp tiếp nhận, bồi bàn phục vụ, thanh toán và quản trị doanh thu.

---

## 📁 Cấu Trúc Thư Mục Dự Án (Frontend, Backend & Mobile)

Dự án được phân chia rõ ràng thành 3 phân hệ độc lập tại thư mục gốc:
- **`frontend/`**: Ứng dụng Web React 19 + TypeScript + Vite (Giao diện Thực khách E-Menu, Nhân viên, Bếp KDS, Quản trị viên).
- **`backend/`**: Hệ thống REST API viết bằng Laravel 12 / PHP 8.3 (Quản lý danh mục, đơn hàng, bàn ăn, xác thực Firebase token).
- **`mobile/`**: Ứng dụng di động đa nền tảng viết bằng Flutter / Dart.

Toàn bộ các file giao diện trong thư mục `frontend/src/` đã được đặt tên bằng tiếng Việt trực quan, chuẩn PascalCase để bạn có thể mở ra và chỉnh sửa ngay mà không mất thời gian tìm kiếm:

```
DineFlow/
├── frontend/                       # PHÂN HỆ WEB FRONTEND (React + TypeScript + Vite)
│   ├── public/                     # Tài nguyên tĩnh của Web
│   ├── tests/                      # Bài kiểm thử đơn vị (Unit tests) của Frontend
│   ├── index.html                  # Trang HTML gốc của Vite
│   ├── package.json                # Cấu hình thư viện & scripts cho Web Frontend
│   ├── vite.config.ts              # Cấu hình máy chủ phát triển Vite & đồng bộ LAN
│   └── src/
│       ├── components/
│       │   ├── common/             # CÁC THÀNH PHẦN DÙNG CHUNG
│       │   │   └── ThanhDieuHuong.tsx      # Thanh menu điều hướng trên cùng, đổi vai trò 1-click & chọn chi nhánh
│       │   ├── auth/               # GIAO DIỆN ĐĂNG NHẬP & XÁC THỰC
│       │   │   ├── TrangDangNhap.tsx       # Trang đăng nhập & đăng ký thành viên / nhân sự
│       │   │   └── TrangDangNhap.css
│       │   ├── customer/           # GIAO DIỆN THỰC KHÁCH (QUÉT QR TẠI BÀN)
│       │   │   ├── GiaoDienKhachHang.tsx   # Khung giao diện chính của khách (kèm nút giả lập khung điện thoại Mobile)
│       │   │   ├── ThanhDanhMucMon.tsx     # Thanh trượt chọn danh mục món, thanh tìm kiếm & lọc giá
│       │   │   ├── TheMonAn.tsx            # Thẻ hiển thị từng món ăn (ảnh, tên, giá, nhãn Best-seller, nút Gọi món)
│       │   │   ├── TuyChonMonAnModal.tsx   # Cửa sổ tùy biến món (chọn Size, Topping, bỏ hành/dị ứng, ghi chú bếp)
│       │   │   ├── GioHangModal.tsx        # Giỏ hàng gọi món, tăng giảm số lượng, nhập mã voucher ưu đãi
│       │   │   ├── TheoDoiDonHang.tsx      # Màn hình theo dõi STT #025, tiến trình từng bước, trạng thái từng món
│       │   │   ├── GoiPhucVuModal.tsx      # Nút gọi phục vụ (xin thêm nước lọc, thìa đũa, gọi thanh toán hóa đơn)
│       │   │   ├── ThanhToanDonHangModal.tsx # Cửa sổ thanh toán (Quét VietQR tự động, Tiền mặt tại bàn, Quẹt thẻ POS)
│       │   │   ├── DanhGiaDichVuModal.tsx  # Cửa sổ đánh giá sao và nhận xét phản hồi chất lượng món ăn
│       │   │   └── HoiVienModal.tsx        # Đăng nhập tích điểm hội viên DineFlow Club theo số điện thoại
│       │   ├── staff/              # GIAO DIỆN NHÂN VIÊN PHỤC VỤ (BỒI BÀN)
│       │   │   ├── GiaoDienNhanVien.tsx    # Khung giao diện điều hướng của nhân viên
│       │   │   ├── SoDoBanAn.tsx           # Sơ đồ bàn trực quan (Floor Plan), 6 trạng thái màu, chuyển bàn, gộp bàn
│       │   │   ├── DanhSachDonHang.tsx     # Danh sách đơn hàng phục vụ, bấm chuyển tiến độ 1-click
│       │   │   └── YeuCauGoiPhucVu.tsx     # Hộp thư nhận thông báo chuông gọi phục vụ từ các bàn
│       │   ├── kitchen/            # GIAO DIỆN MÀN HÌNH BẾP (KDS)
│       │   │   └── ManHinhBepKDS.tsx       # Màn hình KDS 3 cột (Chờ nấu, Đang nấu, Đã xong), bấm trạng thái từng món
│       │   └── admin/              # GIAO DIỆN QUẢN TRỊ VIÊN (ADMIN & MANAGER)
│       │       ├── GiaoDienQuanTri.tsx     # Khung trang quản trị với Sidebar sang trọng
│       │       ├── BaoCaoDoanhThu.tsx      # Báo cáo doanh thu KPI hôm nay, giờ cao điểm, top món bán chạy
│       │       ├── QuanLyChiNhanh.tsx      # Thêm/sửa/xóa chuỗi chi nhánh, giờ mở cửa, số hotline
│       │       ├── QuanLyBanVaMaQR.tsx     # Quản lý số bàn, khu vực, tải ảnh PNG và in mã QR gọi món cho từng bàn
│       │       ├── QuanLyMonAn.tsx         # Quản lý menu món, đổi giá, đổi ảnh, bật/tắt Còn hàng/Hết hàng
│       │       ├── QuanLyVoucher.tsx       # Tạo voucher giảm giá % hoặc số tiền cố định, giới hạn lượt dùng
│       │       ├── QuanLyNhanSu.tsx        # Phân quyền tài khoản (Admin, Quản lý, Phục vụ, Bếp), khóa tài khoản
│       │       ├── QuanLyKhachHang.tsx     # Danh sách hội viên CRM, tích điểm thưởng và xem các đánh giá của khách
│       │       └── NhatKyHoatDong.tsx      # Nhật ký audit log ghi vết mọi hành vi thay đổi giá, đổi trạng thái
│       ├── utils/                  # Hàm định dạng tiền VNĐ, STT, ngày giờ & hiệu ứng âm thanh
│       ├── data/                   # Dữ liệu mẫu ban đầu
│       ├── context/                # Quản lý phiên đăng nhập (AuthContext) & trạng thái nhà hàng (RestaurantContext)
│       ├── lib/                    # Cấu hình Firebase & kiểm tra phân quyền
│       ├── types/                  # Định nghĩa kiểu dữ liệu TypeScript
│       ├── App.tsx                 # Thành phần gốc của ứng dụng React
│       └── main.tsx                # Điểm khởi chạy của Vite
│
├── backend/                        # PHÂN HỆ BACKEND REST API (Laravel 11 / PHP 8.3)
│   ├── app/                        # Controllers, Models, Middleware, Firebase Auth Verifier
│   ├── config/                     # Cấu hình ứng dụng, CORS, Database
│   ├── database/                   # Migrations & Seeders (DemoMenuSeeder)
│   ├── routes/api.php              # Định tuyến các endpoint REST API (/api/v1/...)
│   └── tests/                      # Bài kiểm thử Feature API của Laravel
│
├── mobile/                         # PHÂN HỆ ỨNG DỤNG DI ĐỘNG (Flutter / Dart)
│   ├── lib/                        # Mã nguồn Dart (auth, menu, tables, core theme & network)
│   ├── test/                       # Bài kiểm thử Widget & Smoke test
│   └── pubspec.yaml                # Cấu hình dependencies của Flutter
│
├── firebase/                       # Cấu hình bổ trợ Firebase
├── docs/                           # Tài liệu kiến trúc & hướng dẫn cấu hình
├── dineflow.sql                    # Tệp cơ sở dữ liệu SQL
└── firestore.rules                 # Quy tắc bảo mật Cloud Firestore
```

---

## 🎯 4 Nhóm Vai Trò Người Dùng

### 1. Thực Khách (Customer) - Gọi Món Qua QR Tại Bàn
- **Quét QR thông minh**: Tự động nhận diện chi nhánh và số bàn (ví dụ: *Chi nhánh Quận 1 → Bàn 08*) mà không cần nhập tay.
- **E-Menu trực quan**:
  - Phân loại món: Khai vị, Món chính, Đồ uống, Tráng miệng, Combo, Đặc sản.
  - Tìm kiếm món ăn theo tên, lọc theo mức giá (Dưới 50k, 50k - 100k, Trên 100k).
  - Huy hiệu món bán chạy (Best Seller 🥇), Món mới (New 🌿).
- **Tùy biến món ăn chi tiết**:
  - Chọn kích cỡ / khẩu phần (Size Vừa, Lớn, Đặc biệt) kèm phụ phí.
  - Thêm topping / món ăn kèm phong phú.
  - Tùy chỉnh nguyên liệu (Bấm bỏ hành lá, không cay, ít ngọt, chống dị ứng).
  - Ghi chú riêng cho đầu bếp.
- **Giỏ hàng & Khuyến mãi**:
  - Tăng giảm số lượng, xem tạm tính chi tiết.
  - Áp dụng mã giảm giá / Voucher (VD: `WELCOME20`, `DINEFLOW10K`, `VIPDINE`).
- **Số thứ tự STT & Theo dõi tiến độ đơn hàng thời gian thực (Order Tracking)**:
  - Sinh số thứ tự STT tuần tự (ví dụ: `#025` – Bàn 08).
  - Hiển thị hàng đợi số thứ tự: *Số của bạn: #025 | Đang phục vụ: #023 | Tiếp theo: #024*.
  - Tiến trình từng bước: *Đã đặt đơn → Bếp tiếp nhận → Đang nấu → Đã xong món → Đem ra bàn → Phục vụ đủ*.
  - **Theo dõi tiến độ từng món lẻ trong đơn**: Bếp làm xong món nào, khách biết ngay món đó (🟢 Đã xong, 🔵 Đang nấu).
- **Tiện ích gọi nhân viên**: 🔔 Nút gọi phục vụ tại bàn (Xin thêm nước đá, chén đũa, gọi tính tiền, yêu cầu khác).
- **Thanh toán đa phương thức**:
  - Sinh mã VietQR chuyển khoản tự động kèm thông tin bàn và số tiền chính xác.
  - Tiền mặt tại bàn / quầy thu ngân.
  - Quẹt thẻ POS cầm tay.
  - Pháo hoa ăn mừng và âm thanh khi hoàn tất.
- **Đánh giá & Khách hàng thân thiết**: Chấm điểm 1-5 sao, nhận xét chất lượng món, tích điểm hội viên DineFlow Club.

---

### 2. Nhân Viên Phục Vụ (Waitstaff)
- **Sơ đồ bàn trực quan (Floor Plan)**:
  - 6 trạng thái hiển thị màu sắc rõ nét:
    - 🟢 Trống (Available)
    - 🟡 Có khách (Occupied)
    - 🔵 Đang gọi món (Ordering)
    - 🟠 Đang phục vụ (Serving)
    - 🔴 Chờ thanh toán (Pending Payment)
    - ⚫ Bảo trì (Maintenance)
  - Lọc theo tầng / khu vực (Tầng 1 Sảnh chính, Tầng 2 Ban công, Phòng VIP).
  - Thao tác bàn: Chuyển bàn (chuyển sang bàn trống), Gộp bàn (gộp khách và đơn hàng), Đổi trạng thái bàn, Xem nhanh hóa đơn.
- **Quản lý danh sách đơn hàng**:
  - Lọc đơn theo tiến độ: Chờ tiếp nhận, Bếp đang nấu, Đã xong món, Chờ ra bàn, Chờ thu tiền.
  - Bấm chuyển tiếp tiến độ nhanh chỉ với 1 click.
- **Hộp thư gọi phục vụ (Waiter Call Inbox)**: Chuông báo rung/âm thanh khi khách bấm gọi nước hoặc gọi tính tiền.

---

### 3. Đầu Bếp (Kitchen Display System - KDS)
- **Giao diện KDS chuyên dụng**: Tông màu tối có độ tương phản cao, tối ưu cho màn hình cảm ứng nhà bếp.
- **Tổ chức phiếu theo 3 cột tiến trình**:
  - 🟡 **Chờ chế biến**: Vé gọi món mới chuyển vào.
  - 🔵 **Đang nấu**: Đầu bếp đang nấu trên chảo/bếp.
  - 🟢 **Đã xong món**: Chuông rung báo phục vụ mang ra bàn.
- **Kiểm soát từng món lẻ**: Bấm trực tiếp vào từng món trong phiếu (*Ví dụ: Đã nấu xong đĩa Rau xào, đang chờ nướng Thăn bò*).
- **Cảnh báo đơn trễ**: Tự động chuyển màu đỏ khi khách đợi quá 15 phút.
- **Hiển thị dị ứng rõ nét**: Bôi đỏ các dòng khách yêu cầu bỏ nguyên liệu hoặc ghi chú đặc biệt.

---

### 4. Quản Trị Viên & Chủ Chuỗi (Admin / Manager)
- **Báo cáo & Phân tích chuyên sâu**:
  - Doanh thu theo ngày/tháng/năm, giá trị đơn trung bình (AOV), lượt khách ghé thăm.
  - Biểu đồ giờ cao điểm (Peak hours) phân tích thời điểm đông khách nhất.
  - Top món bán chạy nhất (Best Sellers) theo số lượng và doanh thu.
  - So sánh doanh số chuỗi chi nhánh trên 1 màn hình.
- **Quản lý thực đơn linh hoạt**: Thêm/sửa/xóa món, upload ảnh, đổi giá, gắn nhãn Bán chạy / Món mới, 1-click chuyển món thành "Tạm hết hàng".
- **Quản lý bàn & Tạo mã QR**: Sinh mã QR riêng biệt cho từng bàn, tải ảnh PNG chất lượng cao, tính năng in ấn trực tiếp (Print Table Card).
- **Quản lý khuyến mãi**: Thiết lập mã Voucher giảm %, giảm tiền cố định, số lượt tối đa, hạn sử dụng.
- **Phân quyền nhân sự (RBAC)**: Quản lý nhân viên theo vai trò và chi nhánh, có thể khóa tài khoản bất cứ lúc nào.
- **Quản lý khách hàng (CRM)**: Danh sách hội viên, tích điểm, phân hạng (Silver, Gold, Diamond), quản lý đánh giá 1-5 sao.
- **Nhật ký hoạt động (Audit Logs)**: Ghi lại từng thao tác ai vừa đổi giá món, chuyển bàn nào, tạo đơn gì.

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Dự Án

### 1. Yêu cầu môi trường
- Node.js 24 LTS (khuyến nghị), hoặc 22.18 trở lên
- Trình duyệt Chrome / Edge / Safari / Firefox hiện đại

### 2. Cài đặt & Khởi chạy Web Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Truy cập hệ thống tại: `http://localhost:5173/`

### 3. Biên dịch đóng gói Web Frontend (Production Build)
```bash
cd frontend
npm run build
```
Kết quả đóng gói sẽ nằm trong thư mục `frontend/dist/`.

### 4. Khởi chạy Backend REST API (`backend/`)
Xem chi tiết tại [backend/README.md](backend/README.md):
```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve --host=127.0.0.1 --port=8000
```

### 5. Khởi chạy Ứng dụng Mobile (`mobile/`)
```bash
cd mobile
flutter pub get
flutter run
```


## Đăng nhập và phân quyền Firebase

- **Tài liệu danh sách tài khoản phân quyền (RBAC)**: Xem chi tiết toàn bộ tài khoản giả lập (Admin, Quản lý Chi nhánh, Nhân viên Phục vụ, Đầu bếp KDS, Hội viên) tại [docs/TAI_KHOAN_PHAN_QUYEN.md](docs/TAI_KHOAN_PHAN_QUYEN.md) (không hiển thị trực tiếp trên giao diện Web để giữ màn hình đăng nhập thực tế).
- Trang `/login` có lối vào khách không cần tài khoản, đăng nhập thành viên và đăng nhập bên quán theo ba vai trò Phục vụ, Bếp, Admin. Xem [hướng dẫn cấu hình Firebase và thêm tài khoản trong Console](docs/FIREBASE.md). Sao chép `.env.example` thành `.env.local`, điền cấu hình Web app và khởi động lại Vite.

Chạy `npm test` (Node.js 22.18+ hoặc 24+) để kiểm tra ánh xạ hồ sơ và quyền đăng nhập; `npm run build` để kiểm tra TypeScript và bản dựng.
