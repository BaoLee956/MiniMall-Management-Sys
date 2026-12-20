# MiniMall Management System (MiniPOS)

[![CI](https://github.com/BaoLee956/MiniMall-Management-Sys/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/BaoLee956/MiniMall-Management-Sys/actions/workflows/ci.yml)

Hệ thống quản lý bán hàng và kho cho cửa hàng tiện lợi MiniMall, phân tách 3 vai trò chuyên biệt (**Admin**, **Thu ngân**, **Kiểm kho**) với giao diện **responsive** trên Desktop, Tablet và Mobile:
- **Backend:** Node.js (ES Modules), Express 4, Mongoose 8 (MongoDB Atlas Replica Set cho Transaction ACID), JWT Authentication & `bcryptjs`.
- **Frontend:** Next.js 16 (App Router), React 19, Ant Design 6, `react-to-print` (in hóa đơn & tem mã vạch), `@zxing/browser` (quét mã vạch bằng camera), `jsbarcode` & `qrcode`.

Xem tài liệu phân tích Use Cases chi tiết tại: [`docs/USE_CASES.md`](docs/USE_CASES.md)

---

## Cấu trúc dự án

```text
.
├── backend/
│   ├── src/
│   │   ├── server.js                  # Kiểm tra biến môi trường, kết nối DB, listen
│   │   ├── app.js                     # Express app (không kết nối DB, test import trực tiếp)
│   │   ├── core/                      # Hạ tầng dùng chung
│   │   │   ├── config/env.js          # Bắt buộc MONGODB_URI, JWT_SECRET
│   │   │   ├── db.js
│   │   │   ├── errors.js              # AppError, asyncHandler, errorHandler (định dạng lỗi thống nhất)
│   │   │   ├── http.js                # sendSuccess / sendError
│   │   │   ├── validate.js            # Middleware validate bằng Zod
│   │   │   └── middlewares/auth.js    # verifyToken (JWT + isActive), phân quyền theo vai trò, loginRateLimiter
│   │   ├── shared/                    # Counter (bộ đếm), chuẩn hóa tiếng Việt không dấu
│   │   └── modules/                   # Mỗi module: *.routes → *.controller → *.service, *.validator, *.model
│   │       ├── auth/                  # Đăng nhập, tạo nhân viên (Cashier/Inventory), đổi mật khẩu
│   │       ├── user/                  # Danh sách nhân viên, khóa/mở khóa, reset mật khẩu
│   │       ├── category/              # Danh mục (chống trùng tên)
│   │       ├── product/               # Sản phẩm, tự sinh EAN-13, tìm kiếm không dấu
│   │       ├── inventory/             # Nhập lô, FEFO, cảnh báo tồn thấp, kiểm kê, xuất hủy, thẻ kho
│   │       ├── restock/               # Đề xuất nhập hàng Quầy (Cashier) <-> Kiểm kho
│   │       ├── order/                 # Bán hàng ACID + FEFO, số hóa đơn HD-YYYYMMDD-0001, báo cáo, hủy đơn
│   │       └── payment/               # Phiên thanh toán MoMo & Banking Sandbox qua LAN/QR
│   ├── scripts/
│   │   ├── seedAdmin.js               # Khởi tạo tài khoản Admin gốc duy nhất
│   │   ├── seedStaff.js               # Tài khoản demo Thu ngân (cashier) & Kiểm kho (inventory)
│   │   ├── seedCatalog.js             # Seed 6 danh mục, 29 sản phẩm mẫu & tồn kho ban đầu
│   │   └── checkDuplicateBatches.js   # Kiểm tra mã lô trùng trước khi tạo unique index
│   ├── tests/                         # Vitest + Supertest + MongoDB replica set trong bộ nhớ
│   │   ├── auth*.test.js              # Đăng nhập, JWT, khóa user, phân quyền, validate
│   │   ├── catalog*.test.js           # Danh mục, sản phẩm, EAN-13, tìm kiếm không dấu, cập nhật
│   │   ├── order*.test.js             # FEFO, transaction, idempotency, hủy đơn, báo cáo, phân quyền, validate
│   │   ├── payment.test.js            # MoMo & Banking Sandbox QR
│   │   ├── restock*.test.js           # Đề xuất nhập hàng, xử lý đồng thời
│   │   ├── inventory*.test.js · batch-code.test.js  # Kiểm kê/xuất hủy đồng thời, mã lô trùng, validate
│   │   ├── core.test.js · env.test.js · infra.test.js
│   │   └── helpers/ · setup/          # Tạo dữ liệu test, khởi động replica set
│   ├── .env.example
│   ├── package.json
│   └── vitest.config.js
├── frontend/
│   ├── app/
│   │   ├── momo-sandbox/page.js       # Trang web thanh toán mô phỏng MoMo/Banking khi quét QR từ điện thoại
│   │   ├── layout.js
│   │   └── page.js                    # Điều hướng theo vai trò (Admin / Cashier / Inventory)
│   ├── components/
│   │   ├── AdminScreen.jsx            # Giao diện Quản trị (Hàng hóa, Danh mục, Giám sát kho, Nhân viên, Báo cáo)
│   │   ├── BarcodeLabelModal.jsx      # Tạo & in tem mã vạch EAN-13 cho sản phẩm
│   │   ├── CameraScannerModal.jsx     # Quét mã vạch bằng camera thiết bị
│   │   ├── CategoriesTab.jsx          # Quản lý danh mục
│   │   ├── ChangePasswordModal.jsx    # Đổi mật khẩu dùng chung cho cả 3 actor
│   │   ├── InventoryScreen.jsx        # Giao diện riêng cho Kiểm kho (Đề xuất quầy, Tồn thấp, Nhập/Kiểm kê/Xuất hủy, Thẻ kho)
│   │   ├── InventoryTab.jsx           # Giao diện giám sát kho chỉ xem dành cho Admin + KPI phối hợp Quầy-Kho
│   │   ├── LoginScreen.jsx            # Màn hình đăng nhập
│   │   ├── PosScreen.jsx              # Màn hình Thu ngân (Tìm không dấu, Quét mã, Giỏ hàng, QR/Tiền thối, Đơn của tôi, In lại, Báo nhập)
│   │   ├── ReportsTab.jsx             # Báo cáo doanh thu, lãi gộp, top sản phẩm, chi tiết & hủy hóa đơn
│   │   └── UsersTab.jsx               # Quản lý nhân viên (vai trò cố định khi tạo, không khóa Admin)
│   ├── lib/
│   │   └── api.js                     # Cấu hình API base & Authorization header
│   ├── .env.example
│   ├── next.config.mjs
│   └── package.json
├── docs/
│   └── USE_CASES.md                   # Tài liệu đặc tả Use Case & Sơ đồ Mermaid
├── .gitignore
└── README.md
```

---

## Tính năng nổi bật theo 3 tác nhân (Actors)

1. **Quản trị viên (`Admin` — duy nhất 1 tài khoản, không thể khóa):**
   - Quản lý danh mục và sản phẩm (tự sinh mã vạch chuẩn EAN-13 nếu bỏ trống, chống trùng tên/mã vạch, bật/ẩn sản phẩm, in tem mã vạch).
   - Quản lý tài khoản nhân viên (`Thu ngân` và `Kiểm kho`), cố định vai trò ngay khi tạo, khóa/mở khóa và đặt lại mật khẩu cho nhân viên.
   - Giám sát kho (chế độ chỉ xem): theo dõi tổng tồn, sản phẩm dưới định mức, lô sắp hết hạn FEFO, nhật ký thẻ kho và hiệu suất phối hợp `Thu ngân ↔ Kiểm kho`.
   - Xem báo cáo doanh thu, lợi nhuận gộp (tính theo giá vốn từng lô đã xuất), phân tích phương thức thanh toán, top sản phẩm và hủy hóa đơn hoàn kho đúng lô.

2. **Thu ngân (`Cashier` — bán hàng quầy POS):**
   - Tìm kiếm sản phẩm tiếng Việt không dấu (VD: gõ `dau` tìm ra *Dầu Gội*, *Dầu Ăn*...), lọc theo danh mục hoặc bấm **Quét mã** (phím tắt `F2`) dùng camera thiết bị.
   - Giỏ hàng bảo lưu qua `sessionStorage`, chặn thêm vượt tồn khả dụng, khóa nút và dùng `idempotencyKey` chống bấm đúp thanh toán.
   - Thanh toán **Tiền mặt** (gợi ý mệnh giá & tính tiền thối), **Ngân hàng** (`VietQR` hoặc `QR Sandbox`), và **Ví MoMo** (`QR Sandbox` quét trên điện thoại cùng Wi-Fi).
   - Sinh số hóa đơn tuần tự `HD-YYYYMMDD-0001`, xem danh sách **Đơn của tôi** theo ngày và **In lại** hóa đơn nhiệt 80mm.
   - Gửi yêu cầu **Báo nhập** trực tiếp tới Kiểm kho khi sản phẩm tại quầy chạm ngưỡng hoặc hết hàng, và theo dõi phản hồi ở mục **Đề xuất kho**.

3. **Kiểm kho (`Inventory` — vận hành kho hàng):**
   - Nhận cảnh báo tự động khi có sản phẩm chạm/dưới định mức `minStock` (mặc định `10`) hoặc có **Đề xuất từ Quầy** do Thu ngân gửi.
   - Xử lý đề xuất từ quầy (**Nhập hàng ngay** tạo lô + tự đóng yêu cầu, hoặc **Từ chối** kèm lý do).
   - Thực hiện toàn bộ nghiệp vụ kho: **Nhập kho theo lô** (chặn lô đã hết hạn), **Kiểm kê điều chỉnh tồn** có lý do, **Xuất hủy** hàng hết hạn/hư hỏng, thiết lập **Định mức tồn tối thiểu**, và tra cứu **Thẻ kho**.

---

## Hướng dẫn cài đặt và chạy ở Local

> **Lưu ý MongoDB:** Chức năng tạo đơn hàng và hủy đơn sử dụng MongoDB Multi-Document Transaction nên yêu cầu kết nối tới **MongoDB Atlas** hoặc **MongoDB Replica Set** (thêm IP máy vào Network Access trên Atlas).

### Bước 1: Cài đặt & chạy Backend

```bash
cd backend
npm install
```

Tạo file `backend/.env` (dựa theo `backend/.env.example`). `MONGODB_URI` và `JWT_SECRET` là **bắt buộc**: thiếu một trong hai (hoặc `JWT_SECRET` vẫn để giá trị mẫu) thì server dừng ngay khi khởi động. Có thể sinh chuỗi `JWT_SECRET` ngẫu nhiên bằng lệnh:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Nội dung mẫu `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/minipos?retryWrites=true&w=majority
JWT_SECRET=<chuoi_ngau_nhien_64_ky_tu_hex>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=123
```

Khởi tạo tài khoản **Admin** gốc, tài khoản demo **Thu ngân** và **Kiểm kho**, cùng dữ liệu danh mục/sản phẩm/tồn kho mẫu:

```bash
npm run seed:admin
npm run seed:staff
npm run seed:catalog
```

Khởi động máy chủ Backend (mặc định tại `http://127.0.0.1:5000`):

```bash
npm run dev
```

*(Tùy chọn)* Chạy bộ kiểm thử tự động (Vitest + Supertest). Không cần Backend đang chạy và không cần Atlas: test tự dựng MongoDB replica set trong bộ nhớ (lần đầu sẽ tải binary MongoDB):

```bash
cd backend
npm test
```

---

### Bước 2: Cài đặt & chạy Frontend

Mở một terminal mới tại thư mục gốc dự án:

```bash
cd frontend
npm install
```

Tạo file `frontend/.env.local` (copy từ `frontend/.env.example`):

```env
NEXT_PUBLIC_VIETQR_BANK=970436
NEXT_PUBLIC_VIETQR_ACCOUNT=123456789
NEXT_PUBLIC_VIETQR_NAME=MINIPOS STORE
```

*(Tùy chọn)* Nếu Backend chạy ở máy chủ hoặc cổng khác, thêm `NEXT_PUBLIC_API_URL=http://<host>:5000/api` vào `frontend/.env.local` (mặc định tự nhận theo hostname hiện tại ở cổng `5000`).

Khởi động Frontend:

```bash
npm run dev
```

Truy cập giao diện tại: **http://localhost:3000** (hoặc `http://<IP-LAN>:3000` khi demo quét QR Sandbox từ điện thoại cùng Wi-Fi).

Kiểm tra build production:

```bash
npm run build
```

---

## Tài khoản kiểm thử mặc định

Sau khi chạy `npm run seed:admin` và `npm run seed:staff`:
- **Admin:** `username: admin` / `password: 123` → Màn hình Quản trị (`AdminScreen`).
- **Thu ngân (Cashier):** `username: cashier` / `password: 12345678` → Màn hình Bán hàng (`PosScreen`).
- **Kiểm kho (Inventory):** `username: inventory` / `password: 12345678` → Màn hình Kiểm kho (`InventoryScreen`).

Admin cũng có thể tạo thêm tài khoản `Thu ngân` hoặc `Kiểm kho` mới trong tab **Nhân viên** của `AdminScreen`.
