> Hồ sơ lịch sử trước migration React + Capacitor (02/12/2026). Hướng dẫn chạy và trạng thái hiện tại ở [README](../../README.md); các đường dẫn Flutter bên dưới không còn dùng cho bản đang phát triển.

# Đối chiếu giao diện DineFlow React và Flutter Web

## Bản thiết kế thương mại ngày 21/11/2026

Yêu cầu thiết kế thương mại mới đưa xanh #17765A vào hành động chính, bổ sung thanh điều hướng cố định và ảnh demo riêng. Bố cục đăng nhập khách/bên quán, danh mục, thẻ món, thông tin bàn và phiếu bếp vẫn có điểm đối chiếu với React trong các mục lịch sử bên dưới. Flutter triển khai QR theo phiên, tab Đơn của bàn, Thanh toán, Hỗ trợ và các workspace dùng dữ liệu Laravel thật. Nguồn thiết kế và phạm vi kiểm chứng hiện hành có trong [kiến trúc trải nghiệm](../product/UX_ARCHITECTURE.md), [hệ thống thiết kế](../design/DESIGN_SYSTEM.md) và [nghiệm thu UI](../testing/UI_UX_ACCEPTANCE.md).

## Nguồn tham chiếu

React tại commit `77ef2ae` là mốc đối chiếu. Dùng [CSS chung](../../src/index.css), [màn hình đăng nhập](../../src/components/auth/TrangDangNhap.tsx), [CSS đăng nhập](../../src/components/auth/TrangDangNhap.css), [thanh điều hướng](../../src/components/common/ThanhDieuHuong.tsx) và các màn hình theo vai trò. Khi đối chiếu bố cục, dùng cùng kích thước viewport và cùng trạng thái dữ liệu. Tài liệu này đối chiếu mã nguồn và luồng giao diện hiện có.

Ở lần audit đầu, `TrangDangNhap.tsx` đã có thay đổi lời trên thẻ minh họa và nút Google ở màn chào khách, còn `src/lib/firebase.ts` có thay đổi Analytics. Giai đoạn 2 sử dụng React tại mốc `77ef2ae` để tham chiếu bố cục và nhận diện. Working tree React giữ nguyên so với commit `9350244` trong đợt Flutter này.

## Phần giữ theo thiết kế gốc

| Thành phần | Nguồn React | Quy tắc khi tái hiện |
| --- | --- | --- |
| Nhận diện | Cam chính `#F97316`, gradient đến `#EA580C`, nền app `#F8FAFC`, thẻ trắng, chữ `#0F172A`, viền `#E2E8F0` | Giữ đúng giá trị màu trên các màn có đối chiếu. Giữ nền kem và xanh đậm riêng ở đăng nhập, khu vận hành và bếp. |
| Typography | Plus Jakarta Sans cho nội dung, Outfit cho heading, giá và chữ thương hiệu | Dùng đúng hai font có dấu tiếng Việt, giữ cấp bậc tiêu đề, trọng lượng và khoảng cách. |
| Icon và nút | Lucide nét viền, ô logo cam, bo góc `6/10/16px`, pill, nút cam gradient | Dùng cùng hình icon và trạng thái hover, focus, disabled. Nút thêm món tiếp tục có dấu cộng và chữ “Thêm”. |
| Điều hướng | Navbar trắng cố định 64px, thương hiệu trái, chi nhánh và tác vụ theo ngữ cảnh | Giữ logo, thứ tự thông tin và vị trí thao tác trên màn rộng. Chỉ hiện tác vụ người dùng có quyền. |

## Chênh lệch và phương án chỉnh

| Màn hình | React gốc | Flutter Web hiện tại | Phương án |
| --- | --- | --- | --- |
| Đăng nhập | Hai cột. Cột thương hiệu xanh `#123E32` có minh họa đĩa và thẻ. Cột nền `#FFFCF8` có lựa chọn Khách hàng/Bên quán, thẻ Phục vụ/Bếp/Admin, CTA cam `#ED873E` và form nền sáng. React xếp một cột từ 760px. | Form Material 3 giữa màn hình, rộng tối đa 440px. Logo và nút khách nằm chung cột với email/mật khẩu. Chưa có cột thương hiệu và thẻ chọn lối vào. | Dựng lại bố cục, hình minh họa và các bước chọn lối vào. Dùng các handler Firebase hiện tại cho email, Google, đăng ký, xác minh, đặt lại mật khẩu. Thẻ vai trò là lựa chọn giao diện. Laravel tiếp tục quyết định quyền và chi nhánh. |
| Khách hàng / E‑Menu | Header thương hiệu và ngữ cảnh chi nhánh/bàn. Thanh tìm kiếm, lọc giá và danh mục dạng pill cuộn ngang. Lưới thẻ ảnh cao 170px, nhãn món, giá cam và nút thêm. Thanh giỏ bám đáy có số món và tổng tạm tính. | AppBar tiêu đề chung, khung tối đa 720px, dropdown chi nhánh và danh mục, danh sách `Card/ListTile` thiếu ảnh và nhãn, nút thêm chỉ có icon. | Khôi phục header, thanh tìm kiếm và danh mục pill, lưới món, thẻ ảnh và thanh giỏ. Đọc ảnh từ API, có trạng thái thiếu ảnh và lỗi tải. Nhãn, lọc giá và trạng thái hết món cần hợp đồng API tương ứng. Giá xác nhận, phiên bàn và chống trùng tiếp tục qua Laravel. |
| Nhân viên | Nền kem `#FAF7F2`, thanh tab Sơ đồ bàn/Đơn hàng, chú giải trạng thái, lọc khu vực và lưới bàn. Bàn được chọn mở chi tiết bên phải trên desktop. | AppBar và danh sách bàn hẹp dùng `ListTile`, hành động mở/đóng phiên bằng icon. | Dựng lưới và chi tiết bàn theo React bằng dữ liệu thật. Phạm vi hiện có gồm bàn trống, có phiên và ngừng sử dụng. Tab đơn hàng, lọc khu vực và trạng thái còn lại dùng khi dữ liệu tương ứng sẵn sàng. |
| Bếp | Nền `#09130E`, panel xanh đậm `#13281D`, ticket slate, hai luồng Chờ chế biến/Đang chế biến, tab lịch sử, bộ đếm và nút trạng thái có màu. | Route bếp hiển thị trạng thái tính năng đang phát triển. | Dùng React làm đặc tả KDS cho Milestone 3. Dựng ticket, cột và trạng thái khi API hàng đợi và chuyển trạng thái có dữ liệu thực. |
| Admin / Quản lý | Sidebar xanh `#133E2C` rộng 260px, nhóm menu có Lucide và mục chọn gradient cam, nền nội dung `#FAF7F2`. | Route Admin/Quản lý dùng chung trang danh sách bàn và AppBar. Chưa có sidebar hoặc nhóm quản trị. | Dựng khung sidebar và áp dụng cho quản lý bàn trước. Mỗi mục tiếp theo đi cùng API và quyền tương ứng. |

## Responsive và phạm vi nghiệp vụ

- Dùng bố cục React trên màn rộng. Trên điện thoại, đăng nhập chuyển thành một cột theo mẫu React. Lưới món và bàn tự đổi số cột. Danh mục cuộn ngang, chi tiết bàn chuyển thành sheet và sidebar quản trị chuyển thành drawer có thể mở bằng bàn phím.
- Giữ thứ tự thao tác và chữ trên nút, để ảnh và mô tả thích ứng khi chiều rộng giảm. Giữ trạng thái loading, empty, offline và lỗi. Mã phiên và xác nhận đơn vẫn rõ ràng trong luồng giỏ hàng.
- Màn React có một số thao tác chạy trên dữ liệu demo, như chuyển/gộp bàn, KDS và báo cáo. Chỉ mở thao tác tương ứng trong Flutter khi có API thật và quy tắc phân quyền. Không đưa số liệu demo vào màn vận hành thật. Đặc biệt, chọn chi nhánh hoặc thẻ vai trò không cấp quyền.

## Trình tự cần duyệt

1. Chuẩn hóa màu, font, icon và các thành phần chung. Tái hiện **Đăng nhập + E‑Menu** trước để duyệt ở 1440px và 390px, kiểm tra thêm ở 360px khi chữ dài.
2. Áp dụng cùng bộ nhận diện cho **Phục vụ + Admin/Quản lý bàn**. Kiểm tra chọn chi nhánh, mở/đóng phiên và từ chối khi không có quyền.
3. Tái hiện **KDS và các khu quản trị tiếp theo** cùng API của từng màn. Dùng mốc React để đối chiếu trạng thái thực tế.
4. Sau mỗi phần chạy Flutter analyze/test, Web build và Laravel feature tests. Trên Chrome đối chiếu đăng nhập, menu, giỏ và phiên bàn, rồi kiểm tra thao tác bàn phím, cỡ chữ và cuộn ở hai kích thước chính.

## Kết quả giai đoạn 2 · 15/11/2026

Bảng phía trên ghi lại chênh lệch ở mốc trước tích hợp. Giai đoạn 2 giữ Outfit, Plus Jakarta Sans, Lucide, cam gradient và nền bề mặt của React. Đăng nhập tiếp tục dùng bố cục xanh/kem, hai cột hoặc một cột theo chiều rộng. Hợp đồng nghiệp vụ và sơ đồ màn hình nằm trong [báo cáo tích hợp](../REACT_CAPACITOR_MIGRATION.md).

| Màn hình | Đã tái hiện trong Flutter | Điều chỉnh trên mobile và giới hạn API |
| --- | --- | --- |
| E‑Menu | Header DineFlow, chọn chi nhánh, tìm kiếm, pill danh mục, lưới thẻ món, nhãn, giá cam, giỏ cố định đáy | Một cột ở viewport nhỏ, điều chỉnh thanh giỏ cho nhãn dài. Chi tiết món và theo dõi đơn qua sheet. Thiếu ảnh dùng placeholder. Lọc giá và voucher chờ API. |
| Phục vụ | Nền kem, sơ đồ bàn, trạng thái màu và tab đơn | Chạm cả thẻ bàn để mở thao tác. Các trạng thái bàn nâng cao, khu vực, chuyển/gộp và gọi phục vụ chờ API. |
| Bếp | Nền xanh đậm, phiếu slate, nhóm chờ/đang/xong, tab lịch sử, nút xanh lam và xanh lục | Các nhóm xếp theo cột ở desktop và xếp dọc ở mobile. Dữ liệu làm mới qua REST. |
| Admin | Sidebar xanh, mục chọn cam, thẻ số liệu, nhóm quản trị và báo cáo | Mobile thay sidebar bằng bộ chọn mục. Form cuộn; số liệu dashboard là doanh thu tiền mặt, đơn đã trả và trạng thái bàn từ API, theo chi nhánh. |

Kiểm tra bố cục bằng widget test 360px và kiểm tra thực đơn/chi tiết món trên Chrome ở 1440px và 390px. Đối chiếu React dựa trên mã nguồn và token thiết kế. Nghiệm thu trực quan các workspace đăng nhập trên thiết bị thật còn cần dữ liệu và tài khoản test.
## Đối chiếu Chrome và QR · 15/11/2026

Phần [báo cáo chỉnh giao diện](../DINEFLOW_UX_REDESIGN_REPORT.md) ghi lại logo JSX, màu đối chiếu và ảnh Chrome. E‑Menu dùng nền sáng như React, KDS dùng nền tối riêng. CTA đăng nhập dùng màu `#ED873E` như CSS gốc, sidebar Admin 260 px, thẻ món có ảnh cao 170 px. Luồng bàn dùng QR phiên và Thu ngân có danh sách chờ tiền.

## Điều chỉnh UX theo yêu cầu ngày 20/11/2026

Yêu cầu mới cho phép cải thiện trải nghiệm theo tham khảo ShopeeFood, Uber Eats và danh sách phần mềm FPT, ưu tiên LIVE ORDER QUEUE. Nhận diện cam/xanh, font và icon đang có được sử dụng trong các màn cập nhật.

- E‑Menu điện thoại có list card với ảnh, giá và nút thêm để xem nhiều món hơn trong cùng màn hình. Màn rộng vẫn dùng grid, Remote Config có thể đổi biến thể trên điện thoại sau khi nghiệm thu.
- Chọn workspace có mô tả chức năng, card responsive và nút đổi workspace dễ thấy trên desktop.
- Tracking hiển thị số thứ tự nổi bật, số đơn phía trước, ETA, giờ cập nhật, trạng thái và đăng ký push. Có danh sách mở lại đơn trên cùng thiết bị.
- Staff có tab queue và hẹn giờ chế biến, KDS có số trên phiếu, Admin có mục duyệt nhân sự.
