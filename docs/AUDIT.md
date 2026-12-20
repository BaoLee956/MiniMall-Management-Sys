# Rà soát mã nguồn (Audit)

Rà soát toàn bộ backend và frontend ngày 20/12/2026, trước khi refactor. Mỗi lỗi được mở thành issue, sửa theo quy trình branch → PR vào `develop` → CI xanh. Lỗi nào sửa được bằng test thì có test tái hiện chạy đỏ trước khi sửa.

## 1. Lỗi đã phát hiện

| # | Lỗi | Mức độ | Issue | PR | Trạng thái |
|---|---|---|---|---|---|
| 1 | Kiểm kho tạo được đơn bán và phiên thanh toán (route chỉ kiểm tra token, không kiểm tra vai trò), trái UC05 | Cao: sai quyền | #6 | #35 | Đã sửa (v1.2) |
| 2 | Xử lý/từ chối đề xuất nhập hàng chạy được 2 lần khi bấm đúp hoặc 2 người cùng xử lý: tạo 2 lô; tạo được 2 đề xuất PENDING cho cùng sản phẩm | Cao: sai tồn kho | #7 | #36 | Đã sửa (v1.2): chuyển trạng thái atomic, transaction, unique partial index |
| 3 | Không chặn trùng mã lô trong cùng sản phẩm (nhánh 409 không bao giờ chạy vì thiếu unique index) | Trung bình | #8 | #37 | Đã sửa (v1.2): unique index `{productId, batchCode}` + script kiểm tra dữ liệu cũ |
| 4 | Kiểm kê/xuất hủy đọc rồi ghi đè số lượng: nếu có đơn bán xen giữa thì phần đã bán bị ghi đè, tồn bị đội lên; lưu lô và ghi thẻ kho không cùng transaction | Cao: sai tồn kho | #9 | #38 | Đã sửa (v1.2): `$inc` theo chênh lệch, cùng transaction với thẻ kho |
| 5 | Nhập lô thường tự đóng mọi đề xuất đang chờ của sản phẩm, bất kể số lượng → sai KPI thời gian đáp ứng | Trung bình | #22 | (PR sửa lỗi 5) | Đã sửa theo phương án (a): chỉ đóng khi nhập đủ số lượng đề xuất, trong transaction ([ADR 0005](adr/0005-tam-giu-loi-5-6.md)) |
| 6 | Bán hàng và hủy đơn không ghi thẻ kho; hủy đơn cộng hàng vào lô đã hết hạn/xuất hủy | Trung bình | #23 | – | **Không sửa** (quyết định của nhóm): chấp nhận là giới hạn đã biết ([ADR 0005](adr/0005-tam-giu-loi-5-6.md)) |
| 7 | `JWT_SECRET` có giá trị mặc định `'secret_key'`: quên cấu hình là ai cũng giả mạo được token Admin | Cao: bảo mật | #10 | #39 | Đã sửa (v1.2): thiếu `JWT_SECRET`/`MONGODB_URI` thì server dừng khởi động |

### Lỗi phát hiện thêm trong lúc refactor

| Lỗi | Issue | PR | Ghi chú |
|---|---|---|---|
| Tạo đơn trả 400 cho mọi lỗi, kể cả lỗi máy chủ/DB, nên client hiểu nhầm là lỗi dữ liệu | #15 | #45 | Lỗi nghiệp vụ vẫn 400, lỗi bất ngờ trả 500; có test chứng minh tồn kho không đổi khi lỗi DB |
| Frontend tự viết `fetch` ở 47 chỗ, xử lý 401 không thống nhất (có chỗ không đăng xuất khi hết phiên) | #16 | #47 | Gom vào `apiRequest()`; hết phiên xử lý một chỗ, chỉ một thông báo |
| ESLint `react-hooks` báo lỗi nhưng CI bỏ qua (`continue-on-error`) | #16 | #48 | Sửa hết lỗi, lint chặn CI |
| Màn Kiểm kho render modal "Xử lý đề xuất" và "Từ chối" hai lần, chồng lên nhau | #19 | #51 | Còn một lần |

## 2. Điểm chấp nhận có chủ đích

Những điểm dưới đây **không phải lỗi**: chúng phục vụ mục đích demo của đồ án. Nếu đưa vào vận hành thật thì phải xử lý.

| Điểm | Lý do giữ | Khi chạy thật cần |
|---|---|---|
| Trang thanh toán sandbox MoMo/Banking dùng OTP cố định `123456` (`payment.service.js`) | Mô phỏng khách quét QR và xác nhận trên điện thoại mà không cần tài khoản MoMo/ngân hàng thật | Tích hợp cổng thanh toán thật, bỏ trang sandbox |
| VietQR thật: thu ngân tự xác nhận "đã nhận đủ tiền" | Không có API ngân hàng để tự đối soát | Đối soát qua webhook/API ngân hàng |
| `cors()` mở cho mọi origin (`src/app.js`) | Chạy demo trong mạng LAN, điện thoại mở trang sandbox bằng IP máy chủ | Giới hạn origin bằng biến môi trường |
| Script seed có mật khẩu mặc định cho Admin và nhân viên demo khi không đặt biến môi trường | Dựng dữ liệu demo nhanh | Bắt buộc đặt `ADMIN_PASSWORD`; README không ghi mật khẩu (xử lý ở #26) |

## 3. Cải tiến cấu trúc

Không đổi use case, luồng nghiệp vụ hay quyền. Chi tiết trong ADR:

- Backend chia theo module `src/modules/<tên>` + `src/core`, kiểm tra đầu vào bằng Zod (#11–#15, v1.3). Xem [ADR 0001](adr/0001-cau-truc-module-backend.md).
- Bộ test Vitest + Supertest + MongoDB trong bộ nhớ (replica set), chạy trên CI (#2–#5, #30). Xem [ADR 0002](adr/0002-bo-test-vitest-mongodb-memory.md).
- Mô hình branch `main` / `develop` / branch theo issue, phát hành theo milestone (#1). Xem [ADR 0003](adr/0003-mo-hinh-branch.md).
- Frontend: route riêng theo vai trò có guard, `apiRequest()` dùng chung, thư mục `features/` (#16–#19, v1.4). Xem [ADR 0004](adr/0004-route-theo-vai-tro.md).
- Design system: token trong `theme.js` và component dùng chung (#20–#21, v1.5). Xem [ADR 0006](adr/0006-design-system.md) và [DESIGN_TOKENS.md](DESIGN_TOKENS.md).

## 4. Việc còn mở

- Lỗi 6 (#23) được chấp nhận, không sửa: thẻ kho chưa có dòng bán/hoàn; hủy đơn có thể cộng lại vào lô đã hết hạn hoặc xuất hủy. Cần nêu khi demo.
- Giao diện mobile 390 px: tiêu đề card Kiểm kho bị cắt, bảng sản phẩm Admin phải cuộn ngang, nút ở header xuống dòng. Desktop và tablet không bị.
