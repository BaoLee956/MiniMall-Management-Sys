# Kế hoạch kiểm thử (Test Plan)

Kiểm thử theo từng use case trong [`USE_CASES.md`](USE_CASES.md). Mỗi case ghi rõ được kiểm tra bằng cách nào:

| Ký hiệu | Cách kiểm tra |
|---|---|
| **API** | Test tự động ở backend: Vitest + Supertest + MongoDB trong bộ nhớ (`backend/tests/<file>`). Chạy trên CI cho mọi PR. |
| **FE** | Test tự động ở frontend: Vitest (`frontend/tests/<file>`). Chạy trên CI. |
| **E2E** | Kiểm thử đầu–cuối trên giao diện thật: Edge headless điều khiển qua DevTools Protocol, backend dùng MongoDB trong bộ nhớ có dữ liệu seed. Chạy trên máy trước khi merge PR frontend; kết quả ghi trong PR. Chưa chạy trên CI. |
| **TC** | Kiểm tra thủ công bằng tay (cần thiết bị hoặc thao tác không tự động được). |

## 1. Môi trường

- **Backend test:** `cd backend && npm test`. MongoDB trong bộ nhớ (replica set, có transaction), không cần cài MongoDB.
- **Frontend test:** `cd frontend && npm test`, sau đó `npm run lint` và `npm run build`.
- **E2E / thủ công:**
  - backend chạy với MongoDB trong bộ nhớ và dữ liệu seed (`seed:admin`, `seed:staff`, `seed:catalog`);
  - frontend chạy `next dev`;
  - trình duyệt Edge/Chrome ở cỡ 1440×900, kiểm tra thêm 820×1180 (tablet) và 390×844 (mobile).
- **Tài khoản demo:** `admin`, `cashier`, `inventory`, mật khẩu lấy từ biến môi trường khi seed (xem README).

## 2. Test case theo use case

### UC01: Quản lý tài khoản nhân viên

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC01-01 | Tạo Thu ngân, Kiểm kho | Admin `POST /api/auth/register` với role Cashier / Inventory | 201, vai trò cố định | API `auth.test.js` |
| UC01-02 | Trùng tên đăng nhập | Tạo lại cùng `username` | 409 | API `auth.test.js` |
| UC01-03 | Tạo Admin thứ hai | role = Admin | 400 | API `auth.test.js` |
| UC01-04 | Vai trò khác tạo tài khoản | Thu ngân gọi register | 403 | API `auth.test.js` |
| UC01-05 | Đổi vai trò sau khi tạo | `PATCH /api/users/:id` với role mới | 400 | API `auth.test.js` |
| UC01-06 | Admin tự khóa mình | `PATCH` isActive=false cho Admin | 400 | API `auth.test.js` |
| UC01-07 | Khóa nhân viên | Khóa rồi dùng token cũ / đăng nhập lại | Token cũ 401, đăng nhập bị chặn | API `auth.test.js` |
| UC01-08 | Đặt lại mật khẩu | Admin reset, nhân viên đăng nhập bằng mật khẩu mới | Đăng nhập được | API `auth.test.js` |
| UC01-09 | Dữ liệu không hợp lệ | ID sai định dạng; nhân viên không tồn tại; isActive không phải boolean | 400 / 404 / 400 | API `auth-validation.test.js` |
| UC01-10 | Không lộ mật khẩu | Danh sách nhân viên; kiểm tra DB | Không trả và không lưu mật khẩu dạng rõ | API `auth.test.js`, `auth-validation.test.js` |
| UC01-11 | Tab Nhân viên trên giao diện | Admin mở `/admin/users` | Hiện danh sách nhân viên | E2E |

### UC02: Đăng nhập, điều hướng, đổi mật khẩu

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC02-01 | Đăng nhập đúng | `POST /api/auth/login` | 200, token + vai trò | API `auth.login.test.js`; E2E |
| UC02-02 | Sai mật khẩu | Mật khẩu sai | 401; giao diện báo lỗi, không coi là hết phiên | API `auth.login.test.js`; FE `api.test.js`; E2E |
| UC02-03 | Tài khoản bị khóa | Đăng nhập bằng tài khoản đã khóa | Bị chặn | API `auth.test.js` |
| UC02-04 | Vượt ngưỡng thử sai | Đăng nhập sai quá 15 lần trong 1 phút | 429 | TC (chưa có test tự động) |
| UC02-05 | Đổi mật khẩu | Đúng mật khẩu cũ / sai mật khẩu cũ / mật khẩu mới < 8 ký tự | Đổi được / 400 / 400 | API `auth.test.js`, `auth-validation.test.js` |
| UC02-06 | Điều hướng theo vai trò | Đăng nhập từng vai trò | Admin → `/admin/products`, Thu ngân → `/pos`, Kiểm kho → `/inventory` | E2E |
| UC02-07 | Chưa đăng nhập vào trang có quyền | Mở `/pos`, `/admin/users` | Chuyển về `/login` | E2E |
| UC02-08 | Sai vai trò | Thu ngân mở `/admin/products`, `/inventory`; Kiểm kho mở `/pos`; Admin mở `/pos` | Chuyển về trang của vai trò | E2E |
| UC02-09 | Hết phiên | Token hỏng hoặc hết hạn, thao tác bất kỳ | Xóa phiên, về `/login`, chỉ một thông báo | FE `api.test.js`; E2E |
| UC02-10 | Đăng xuất | Bấm Đăng xuất | Về `/login`, xóa giỏ hàng đang lưu | E2E |
| UC02-11 | Server thiếu cấu hình | Thiếu `JWT_SECRET` / `MONGODB_URI`; token ký bằng secret mặc định cũ | Server dừng khởi động; token giả 401 | API `env.test.js` |
| UC02-12 | URL không tồn tại | `/admin/khong-co` | Trang 404 | E2E |

### UC03: Danh mục, sản phẩm, tem mã vạch

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC03-01 | Tạo danh mục | Admin tạo; tạo trùng tên khác hoa/thường; Thu ngân tạo | 201 / 409 / 403 | API `catalog.test.js` |
| UC03-02 | Tạo sản phẩm | Có mã vạch; trùng tên; trùng mã vạch; tên < 2 ký tự | 201 / 409 / 409 / 400 | API `catalog.test.js` |
| UC03-03 | Tự sinh EAN-13 | Bỏ trống mã vạch | Mã EAN-13 hợp lệ | API `catalog.test.js` |
| UC03-04 | Dữ liệu giá, định mức, danh mục | Giá dạng chuỗi số; giá âm; minStock lẻ; danh mục không tồn tại | Chấp nhận / 400 / 400 / 400 | API `catalog-update.test.js` |
| UC03-05 | Sửa sản phẩm | Đổi tên; đổi sang tên/mã đã có; giữ tên cũ | Tìm được theo tên mới / 409 / không báo trùng | API `catalog-update.test.js` |
| UC03-06 | Ẩn sản phẩm | Ẩn rồi xem danh sách | Không hiện mặc định; hiện khi `includeInactive=true` | API `catalog-update.test.js` |
| UC03-07 | Tìm không dấu | Gõ "dau" | Ra "Dầu Gội", "Dầu Ăn"…; không khớp theo mã vạch | API `catalog.test.js`; E2E (Admin) |
| UC03-08 | Lọc theo mã vạch | `?barcode=` | Chỉ khớp chính xác | API `catalog.test.js` |
| UC03-09 | Danh sách sản phẩm Admin | Mở `/admin/products` | Bảng có dữ liệu, phân trang | E2E |
| UC03-10 | In tem mã vạch | Bấm "Tem mã vạch", in | Tem EAN-13 đọc được bằng máy quét | TC |

### UC04: Nhập kho theo lô, FEFO

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC04-01 | Nhập lô hợp lệ | Kiểm kho nhập lô | Tồn tăng, thẻ kho có dòng IMPORT | API `order.test.js`; E2E (kho) |
| UC04-02 | Hạn dùng trong quá khứ | `expirationDate` đã qua | 400 | API `order.test.js` |
| UC04-03 | Sai vai trò | Admin / Thu ngân gọi nhập kho | 403 | API `auth.test.js` |
| UC04-04 | Trùng mã lô | Cùng sản phẩm, cùng mã (kể cả có khoảng trắng thừa); cùng mã ở sản phẩm khác | 409 / 409 / cho phép | API `batch-code.test.js` |
| UC04-05 | Dữ liệu đầu vào | Số lượng dạng chuỗi số; không có hạn dùng; sản phẩm không tồn tại | Nhận / lưu null / 404 | API `inventory-validation.test.js` |
| UC04-06 | Danh sách FEFO | Mở mục Cảnh báo FEFO | Lô hết hạn tô đỏ, sắp hết hạn ≤ 7 ngày tô vàng | E2E (kho: so khớp cấu trúc); TC (màu) |
| UC04-07 | Admin chỉ xem | Admin mở `/admin/inventory` | Đủ bảng, không có nút thao tác | E2E (kho) |
| UC04-08 | Nhập lô khi có đề xuất đang chờ (lỗi 5) | Đề xuất 50; nhập 1 / nhập 50 / nhập thiếu rồi nhập đủ; nhập trùng mã lô | Vẫn PENDING / FULFILLED gắn lô vừa nhập / đóng ở lần nhập đủ / không ghi gì (transaction) | API `restock-auto-close.test.js` |

### UC05: Bán hàng tại quầy

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC05-01 | Chỉ Thu ngân bán | Thu ngân / Kiểm kho / Admin tạo đơn hoặc phiên thanh toán | Chỉ Thu ngân được (vai trò khác 403) | API `order-permissions.test.js` |
| UC05-02 | Giá do server tính | Gửi giá sai từ client | Đơn dùng giá trong DB | API `order.test.js` |
| UC05-03 | Tiền mặt | Khách đưa thiếu; đưa đủ | 400 / đúng tiền thối | API `order.test.js`, `order-validation.test.js`; E2E |
| UC05-04 | Vượt tồn | Đặt quá tồn khả dụng | 400, rollback, tồn không đổi | API `order.test.js` |
| UC05-05 | FEFO | 2 lô khác hạn | Lô hết hạn sớm trừ trước, lưu giá vốn từng lô | API `order.test.js` |
| UC05-06 | Số hóa đơn | Tạo nhiều đơn | `HD-YYYYMMDD-NNNN` tăng tuần tự (giờ VN) | API `order.test.js` |
| UC05-07 | Chống bấm đúp | Gửi lại cùng `idempotencyKey`; 2 request đồng thời | Trả đơn cũ 200; chỉ 1 đơn, trừ kho 1 lần | API `order.test.js` |
| UC05-08 | Lỗi máy chủ khi tạo đơn | Lỗi DB giữa chừng | 500, không trừ kho | API `order-validation.test.js` |
| UC05-09 | Dữ liệu giỏ | Số lượng dạng chuỗi; cùng sản phẩm nhiều dòng; phương thức CARD | 400 / gộp dòng / 400 | API `order-validation.test.js`, `order.test.js` |
| UC05-10 | MoMo / Banking sandbox | Tạo phiên; sai OTP; số dư thiếu; khách từ chối; trả đúng OTP | PENDING; bị từ chối; CANCELLED; PAID rồi tạo đơn, không dùng lại phiên | API `payment.test.js`; E2E (MoMo đầu–cuối) |
| UC05-11 | Tạo đơn khi chưa trả | Phiên PENDING | 400 | API `payment.test.js` |
| UC05-12 | VietQR thật | Chọn Ngân hàng → VietQR → "Đã nhận đủ" | Đơn BANKING được tạo | API `order.test.js`; E2E |
| UC05-13 | Giỏ hàng | Thêm món; tăng/giảm; Xóa hết; F5 | Đúng số món; giỏ còn sau F5 | E2E |
| UC05-14 | Đơn của tôi | Mở "Đơn của tôi" | Liệt kê đơn hôm nay của chính mình | API `order.test.js`; E2E |
| UC05-15 | Quét mã bằng camera | Bấm Quét mã (F2), đưa mã vạch vào camera | Thêm đúng sản phẩm | TC |
| UC05-16 | In / in lại hóa đơn 80 mm | Bấm In Hóa Đơn; In lại từ "Đơn của tôi" | Hóa đơn đúng nội dung | TC |
| UC05-17 | Trang sandbox | Mở `/momo-sandbox` thiếu ref / ref không tồn tại / ref sai định dạng | Báo lỗi rõ ràng / 400 | API `order-validation.test.js`; E2E |

### UC06: Báo cáo

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC06-01 | Báo cáo ngày | `GET /api/orders/daily` | Doanh thu, lãi gộp theo giá vốn lô, theo phương thức thanh toán | API `order.test.js`; E2E (thấy đơn vừa bán) |
| UC06-02 | Quyền xem | Thu ngân / Kiểm kho xem báo cáo | 403 | API `auth.test.js` |
| UC06-03 | Xem đơn | Thu ngân xem đơn mình / đơn người khác; Admin xem mọi đơn; Kiểm kho xem chi tiết | Được / 403 / được / 403 | API `order.test.js`, `order-permissions.test.js` |
| UC06-04 | Ngày sai định dạng | `?date=abc` | 400 | API `order-validation.test.js` |

### UC07: Hủy hóa đơn

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC07-01 | Hủy và hoàn kho | Admin hủy kèm lý do | CANCELLED, hoàn đúng lô | API `order.test.js` |
| UC07-02 | Hủy lần 2 | Hủy lại đơn đã hủy | 400, không hoàn kho 2 lần | API `order.test.js` |
| UC07-03 | Thiếu lý do | Không có lý do | 400, tồn không đổi | API `order-validation.test.js` |
| UC07-04 | Sai vai trò | Thu ngân hủy đơn | 403 | API `order.test.js` |
| UC07-05 | Hủy trên giao diện | Báo cáo → Xem chi tiết → Hủy hóa đơn | Đơn chuyển "Đã hủy" | TC |

### UC08: Kiểm kê, xuất hủy, thẻ kho

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC08-01 | Kiểm kê | Đổi số lượng lô kèm lý do | Lô cập nhật, thẻ kho ADJUST đúng trước/sau | API `order.test.js`, `inventory-concurrency.test.js`; E2E (kho) |
| UC08-02 | Kiểm kê không đổi số lượng | Số lượng như cũ | 400 | API `inventory-validation.test.js` |
| UC08-03 | Xuất hủy | Hủy một phần; không gửi số lượng; quá số còn lại | Giảm đúng / hủy cả lô / 400 | API `inventory-validation.test.js`, `inventory-concurrency.test.js`; E2E (kho) |
| UC08-04 | Đồng thời với bán hàng | Bán và xuất hủy/kiểm kê cùng lúc | Không ghi đè phần đã bán; tồn khớp thẻ kho | API `inventory-concurrency.test.js` |
| UC08-05 | Lô không tồn tại / ID sai | — | 404 / 400 | API `inventory-validation.test.js` |
| UC08-06 | Thẻ kho | Xem sau khi nhập lô | Có dòng IMPORT vừa tạo | E2E (kho) |

### UC09: Tồn thấp, định mức

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC09-01 | Danh sách tồn thấp | `GET /api/inventory/low-stock` | Sản phẩm `stock <= minStock`; Kiểm kho và Admin xem được | API `order.test.js`, `auth.test.js` |
| UC09-02 | Đặt định mức | Đặt minStock mới; minStock âm | Cập nhật / 400 | API `order.test.js`, `inventory-validation.test.js`; E2E (kho) |
| UC09-03 | Banner cảnh báo | Mở màn Kiểm kho | Banner đỏ/vàng, nút "Xem hàng cần nhập" | E2E (kho: so khớp cấu trúc) |

### UC10: Đề xuất nhập hàng

| ID | Case | Bước / dữ liệu | Kết quả mong đợi | Kiểm tra |
|---|---|---|---|---|
| UC10-01 | Gửi đề xuất | Thu ngân bấm "Báo nhập" | 201; POS hiện "Đã báo kho" | API `restock.test.js`; E2E (POS) |
| UC10-02 | Gửi trùng | Đang có PENDING; 2 request đồng thời | 409; chỉ 1 được tạo | API `restock.test.js`, `restock-concurrency.test.js` |
| UC10-03 | Sai vai trò | Vai trò khác gửi / xử lý | 403 | API `restock.test.js` |
| UC10-04 | Nhập hàng cho đề xuất | Kiểm kho "Nhập hàng ngay" | FULFILLED, có lô mới, quầy thấy tồn mới | API `restock.test.js`; E2E (kho) |
| UC10-05 | Từ chối | Có lý do ≥ 3 ký tự / thiếu lý do | REJECTED / 400 | API `restock.test.js`, `inventory-validation.test.js`; E2E (kho) |
| UC10-06 | Xử lý đồng thời | 2 lần xử lý; xử lý + từ chối; từ chối 2 lần | Chỉ 1 thao tác thành công, 1 lô, 1 dòng thẻ kho | API `restock-concurrency.test.js` |
| UC10-07 | Mã lô đã tồn tại khi xử lý | — | 409, đề xuất vẫn PENDING | API `batch-code.test.js` |
| UC10-08 | KPI | Admin xem summary; Thu ngân xem | Được / 403 | API `restock.test.js`; E2E (Admin) |
| UC10-09 | Lịch sử đề xuất trên POS | Mở "Đề xuất kho" | Có đề xuất vừa gửi | E2E (POS) |

### Ngoài use case

| Case | Kiểm tra |
|---|---|
| API không tồn tại → 404 JSON; body JSON hỏng → 400; lỗi bất ngờ → 500 không lộ chi tiết | API `core.test.js` |
| Transaction và rollback chạy trên replica set trong bộ nhớ | API `infra.test.js` |
| `apiRequest()`: gắn token, lỗi thống nhất, mất mạng, hủy request | FE `api.test.js` |
| Giao diện ở desktop / tablet / mobile | TC (chụp màn hình 1440 / 820 / 390 px) |

## 3. Kết quả lần chạy gần nhất

Ngày 20/12/2026, nhánh `develop` sau v1.5 (M5).

| Loại | Kết quả |
|---|---|
| Backend API (`npm test`) | 17 file, **145/145** test qua |
| Frontend (`npm test`, lint, build) | **11/11** test qua; lint sạch; build thành công |
| E2E: hồi quy chung (đăng nhập, bán tiền mặt, giỏ hàng, Admin, hết phiên, route/guard, sandbox) | **21/21** qua |
| E2E: luồng POS (báo nhập, lịch sử đề xuất, VietQR, giỏ hàng, đơn của tôi) | **5/5** qua |
| E2E: luồng kho (nhập lô, thẻ kho, kiểm kê, xuất hủy, định mức, từ chối/xử lý đề xuất, Admin chỉ xem, so khớp cấu trúc hiển thị) | **11/11** qua |
| E2E: MoMo sandbox đầu–cuối | **1/1** qua |
| Responsive (1440 / 820 / 390 px) | Desktop, tablet không lỗi. Mobile còn 3 điểm đã biết (xem `AUDIT.md` mục 4) |

**Chưa kiểm tra trong lần này:**
- UC02-04: giới hạn số lần đăng nhập sai.
- UC03-10: in tem mã vạch.
- UC05-15: quét mã bằng camera.
- UC05-16: in hóa đơn thật.
- UC07-05: hủy hóa đơn trên giao diện.

Các case này cần thiết bị thật hoặc thao tác tay; làm trước buổi demo.

**Lỗi đã biết, quyết định không sửa:** lỗi 6 (#23), xem [ADR 0005](adr/0005-tam-giu-loi-5-6.md). UC07 và UC08 chạy theo hành vi hiện tại. Lỗi 5 (#22) đã sửa sau lần chạy này; test mới ở `restock-auto-close.test.js`.
