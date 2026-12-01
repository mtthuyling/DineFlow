# Đăng nhập Firebase cho DineFlow

Phần dưới mô tả bản React cũ. Flutter hiện sử dụng project `dineflow-676d8`, Firebase Auth xác minh danh tính và Laravel cấp quyền/workspace. Thiết lập hiện hành, dịch vụ Firebase và quy trình duyệt nhân sự có trong [kiểm toán Firebase](firebase-integration-audit.md).

DineFlow dùng Firebase Authentication (email/mật khẩu) để xác thực, Cloud Firestore để đọc vai trò. Trang `/login` có hai lối vào:

- **Khách hàng**: xem thực đơn và gọi món ngay, không cần đăng nhập. Nút **Đăng nhập thành viên** dành cho tài khoản đã được tạo.
- **Bên quán**: chọn **Phục vụ**, **Bếp** hoặc **Admin**, rồi đăng nhập. Tài khoản chỉ vào được vai trò được gán trong Firestore. `manager` dùng lối vào Admin và giao diện quản lý hiện có.

## 1. Tạo project và bật đăng nhập

1. Vào [Firebase Console](https://console.firebase.google.com/), chọn project hiện có **dineflow-676d8**.
2. Trong **Project settings → General → Your apps**, thêm ứng dụng **Web** (`</>`). Không bắt buộc bật Firebase Hosting.
3. Lấy `firebaseConfig` ở mục SDK setup. Tạo `.env.local` ở thư mục gốc DineFlow bằng cách sao chép `.env.example`, rồi điền:

   ```dotenv
   VITE_FIREBASE_API_KEY=giá_trị_apiKey
   VITE_FIREBASE_AUTH_DOMAIN=tên_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=tên_project
   VITE_FIREBASE_APP_ID=giá_trị_appId
   ```

   Đây là cấu hình Web công khai, được đưa vào bundle trình duyệt. Không dùng service account, private key hoặc mật khẩu trong các biến `VITE_*`. `.env.local` đã được Git bỏ qua.
4. Trong **Build → Authentication → Get started → Sign-in method**, bật **Email/Password**. Không cần bật email link.
5. Trong **Authentication → Settings → Authorized domains**, thêm hostname bạn dùng khi triển khai. Project mới có thể chưa có `localhost`; thêm nếu phát triển tại máy cá nhân.

## 2. Tạo Firestore và áp dụng quyền đọc hồ sơ

1. Vào **Build → Firestore Database → Create database**, chọn vị trí phù hợp và **Production mode**.
2. Trong tab **Rules**, dán nội dung tệp [firestore.rules](../firestore.rules) rồi chọn **Publish**.
3. Quy tắc chỉ cho người đã đăng nhập đọc đúng tài liệu `users/{uid}` của mình. Trình duyệt không được tạo, sửa, liệt kê hoặc xóa hồ sơ; người dùng không thể tự cấp quyền Admin. Mọi đường dẫn khác bị từ chối.

Nếu dùng Firebase project đã có dữ liệu khác, hãy hợp nhất quy tắc một cách có chủ đích trước khi xuất bản; tệp này chỉ dành cho hồ sơ đăng nhập của DineFlow.

## 3. Thêm tài khoản trong Firebase Console

1. Vào **Authentication → Users → Add user**.
2. Nhập email và mật khẩu riêng cho người dùng, rồi **Add user**. Gửi thông tin đăng nhập trực tiếp cho người đó; không đưa vào mã nguồn hoặc chat.
3. Sao chép **User UID** của tài khoản vừa tạo.
4. Vào **Firestore Database → Data → Start collection**, đặt Collection ID là **users**. Document ID phải là **UID vừa sao chép**, không phải email.
5. Thêm các trường bên dưới, chọn kiểu **string**:

   | Trường | Ví dụ | Ý nghĩa |
   | --- | --- | --- |
   | `name` | `Nguyễn Minh` | Tên hiển thị |
   | `role` | `staff` | `customer`, `staff`, `kitchen`, `admin` hoặc `manager` |
   | `status` | `active` | `active` để cho phép; `locked` để từ chối ở lần xác thực/khôi phục phiên tiếp theo |
   | `branchId` | `b-q1` | Chi nhánh; bắt buộc cho phục vụ, bếp và quản lý |
   | `phone` | số điện thoại thành viên | Không bắt buộc |

   Mã chi nhánh mẫu hiện có: `b-q1`, `b-q3`, `b-bt`. Dùng đúng ID trong `src/data/duLieuKhoiTao.ts` nếu thay dữ liệu mẫu.

   Ví dụ nhân viên bếp:

   ```json
   { "name": "Minh — Bếp", "role": "kitchen", "status": "active", "branchId": "b-q1" }
   ```

   Thành viên có thể chỉ được tạo trong Authentication: nếu không có tài liệu `users/{uid}`, quyền mặc định là **customer**, không có quyền nhân viên. Tạo thêm hồ sơ `role: customer` để đặt tên/số điện thoại hoặc khóa truy cập.
6. Thêm lần lượt tài khoản phục vụ, bếp, admin và thành viên mà bạn cần. Không có tài khoản Admin mặc định, mật khẩu mẫu hay tự đăng ký trên trang đăng nhập.

## 4. Chạy và kiểm tra

```bash
npm ci
npm run dev
```

Sau mỗi lần thay `.env.local`, khởi động lại Vite. Khi triển khai, cung cấp các biến môi trường trước **build** và cấu hình web host trả `index.html` cho `/login` (SPA fallback).

Kiểm tra thực tế sau khi tạo Firebase:

1. Mở `/login`, vào Khách hàng → Khám phá thực đơn: không yêu cầu tài khoản.
2. Khách hàng → Đăng nhập thành viên: dùng tài khoản thành viên đã tạo.
3. Bên quán → Phục vụ/Bếp/Admin: dùng đúng tài khoản cho mỗi vai trò.
4. Chọn sai vai trò hoặc nhập sai mật khẩu: phải bị từ chối.
5. Tải lại trang: Firebase khôi phục phiên, ứng dụng đọc lại hồ sơ từ máy chủ; không tin vai trò trong localStorage cũ.
6. Đăng xuất: quay lại trang đăng nhập. Thử Quên mật khẩu bằng email đã nhập; Firebase gửi thư đặt lại mật khẩu.
7. Khi cần vô hiệu hóa nhân sự, dùng Authentication → Users → Disable account và cập nhật hồ sơ `status: locked`. Phiên đang mở cần đăng xuất hoặc tải lại để đọc lại quyền. Nếu cần thu hồi ngay mọi phiên/dữ liệu API, phải bổ sung cơ chế thu hồi token và kiểm tra quyền ở backend.

## Giới hạn hiện tại

Phần tích hợp này xác thực tài khoản thật và kiểm soát giao diện theo hồ sơ Firestore. Thực đơn, đơn hàng, điểm hội viên và danh sách nhân sự của ứng dụng vẫn là dữ liệu mẫu/localStorage, chưa được chuyển thành backend Firebase. Tạo/khóa nhân sự trong giao diện quản trị hiện tại **không** tạo/khóa tài khoản Firebase; hãy quản lý tài khoản trong Console như hướng dẫn trên. Thành viên xác thực bắt đầu với thẻ Bronze/0 điểm hiển thị, chưa đồng bộ chương trình tích điểm.

Không coi localStorage hay plugin đồng bộ LAN của Vite là nơi lưu dữ liệu hoặc kiểm soát quyền an toàn cho sản phẩm thật. Khi chuyển dữ liệu nhà hàng lên Firestore/API, cần thêm quy tắc phân quyền theo vai trò/chi nhánh ở phía máy chủ.

Khi chưa điền cấu hình, trang đăng nhập vẫn hiển thị đầy đủ và lối vào khách vẫn hoạt động; đăng nhập và đặt lại mật khẩu chưa được bật. Chưa thể xác minh đăng nhập với Firebase thật trước khi bạn tạo project.
