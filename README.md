# MiniMall Management System (MiniPOS)

[![CI](https://github.com/BaoLee956/MiniMall-Management-Sys/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/BaoLee956/MiniMall-Management-Sys/actions/workflows/ci.yml)

Hệ thống quản lý bán hàng và kho cho cửa hàng tiện lợi MiniMall, phân tách 3 vai trò chuyên biệt (**Admin**, **Thu ngân**, **Kiểm kho**) với giao diện **responsive** trên Desktop, Tablet và Mobile:
- **Backend:** Node.js (ES Modules), Express 4, Mongoose 8 (MongoDB Atlas Replica Set cho Transaction ACID), JWT Authentication & `bcryptjs`.
- **Frontend:** Next.js 16 (App Router), React 19, Ant Design 6, `react-to-print` (in hóa đơn & tem mã vạch), `@zxing/browser` (quét mã vạch bằng camera), `jsbarcode` & `qrcode`.

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [`docs/USE_CASES.md`](docs/USE_CASES.md) | Đặc tả 10 use case, sơ đồ use case |
| [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md) | Test case theo từng use case, kết quả lần chạy gần nhất |
| [`docs/AUDIT.md`](docs/AUDIT.md) | Kết quả rà soát: lỗi đã phát hiện, issue/PR đã sửa, điểm chấp nhận có chủ đích |
| [`docs/adr/`](docs/adr/README.md) | Các quyết định kiến trúc (cấu trúc module, bộ test, mô hình branch, route theo vai trò, design system) |
| [`docs/DESIGN_TOKENS.md`](docs/DESIGN_TOKENS.md) | Màu, font, kích thước và component giao diện dùng chung |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Quy trình branch, commit, PR, phát hành |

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
│   ├── app/                           # Route (App Router); mỗi vai trò một route, có guard
│   │   ├── layout.js · providers.js   # Xử lý hết phiên dùng chung
│   │   ├── page.js                    # Điều hướng về màn của vai trò (hoặc /login)
│   │   ├── login/                     # Đăng nhập
│   │   ├── admin/                     # /admin/{products,categories,inventory,users,reports}
│   │   ├── pos/                       # Thu ngân
│   │   ├── inventory/                 # Kiểm kho
│   │   └── momo-sandbox/              # Trang thanh toán mô phỏng MoMo/Banking khi quét QR từ điện thoại (công khai)
│   ├── components/ui/                 # Component dùng chung: PageHeader, StatCard, StatusTag, MoneyText, EmptyState
│   ├── theme/                         # Design token (theme.js) + AreaTheme (cỡ POS/Kho và Admin)
│   ├── features/
│   │   ├── auth/                      # LoginScreen, ChangePasswordModal, RoleGuard, phiên đăng nhập, trang chủ theo vai trò
│   │   ├── admin/components/          # AdminScreen + các tab Danh mục, Giám sát kho, Nhân viên, Báo cáo; tem mã vạch
│   │   ├── pos/components|hooks/      # Màn Thu ngân (tìm không dấu, quét mã, giỏ hàng, QR/tiền thối, in lại, báo nhập)
│   │   └── inventory/components|hooks/ # Màn Kiểm kho (đề xuất quầy, tồn thấp, nhập/kiểm kê/xuất hủy, thẻ kho); bảng dùng chung với Admin
│   ├── lib/
│   │   ├── api.js                     # apiRequest(): token, lỗi thống nhất, xử lý 401
│   │   └── useAsync.js                # Hook tải dữ liệu (loading, reload, hủy request cũ)
│   ├── tests/                         # Vitest
│   ├── .env.example
│   ├── next.config.mjs
│   └── package.json
├── docs/                              # USE_CASES, TEST_PLAN, AUDIT, DESIGN_TOKENS, adr/
├── .github/                           # CI (GitHub Actions), mẫu PR và issue
├── CONTRIBUTING.md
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

Tạo file `backend/.env` (dựa theo `backend/.env.example`):

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `MONGODB_URI` | Có | Chuỗi kết nối MongoDB Atlas hoặc Replica Set (cần cho transaction) |
| `JWT_SECRET` | Có | Chuỗi ngẫu nhiên ký token. Thiếu, hoặc vẫn để giá trị mẫu, thì server dừng ngay khi khởi động |
| `PORT` | Không | Cổng backend, mặc định `5000` |
| `ADMIN_USERNAME` | Không | Tên tài khoản Admin gốc khi chạy `seed:admin`, mặc định `admin` |
| `ADMIN_PASSWORD` | Có, khi chạy `seed:admin` | Mật khẩu Admin gốc, tối thiểu 8 ký tự. Không có giá trị mặc định |
| `DEMO_STAFF_PASSWORD` | Không | Mật khẩu tài khoản demo `cashier` / `inventory` của `seed:staff` (chỉ dùng để demo) |

Sinh chuỗi `JWT_SECRET` ngẫu nhiên:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Nội dung mẫu `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/minipos?retryWrites=true&w=majority
JWT_SECRET=<chuoi_ngau_nhien_64_ky_tu_hex>
ADMIN_USERNAME=admin
ADMIN_PASSWORD=<mat_khau_admin_toi_thieu_8_ky_tu>
DEMO_STAFF_PASSWORD=<mat_khau_demo_cho_cashier_va_inventory>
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

Chạy bộ kiểm thử tự động: xem mục [Kiểm thử](#kiểm-thử).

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

## Kiểm thử

CI (GitHub Actions, `.github/workflows/ci.yml`) chạy toàn bộ bước dưới đây cho mọi PR; PR chỉ được merge khi xanh.

```bash
# Backend: Vitest + Supertest. Không cần backend đang chạy, không cần Atlas:
# test tự dựng MongoDB replica set trong bộ nhớ (lần đầu tự tải binary MongoDB).
cd backend
npm test

# Frontend: lint (chặn lỗi react-hooks), test, build
cd frontend
npm run lint
npm test
npm run build
```

Danh sách test case theo use case, case nào tự động / thủ công và kết quả lần chạy gần nhất: [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md).

---

## Tài khoản kiểm thử mặc định

Sau khi chạy `npm run seed:admin` và `npm run seed:staff`:

| Tài khoản | Mật khẩu | Vào trang |
|---|---|---|
| `admin` (hoặc `ADMIN_USERNAME`) | Giá trị `ADMIN_PASSWORD` đã đặt trong `backend/.env` | `/admin/products`: Quản trị |
| `cashier` | `DEMO_STAFF_PASSWORD` (nếu không đặt thì dùng mật khẩu demo mặc định trong `scripts/seedStaff.js`) | `/pos`: Bán hàng |
| `inventory` | Như trên | `/inventory`: Kiểm kho |

> Tài khoản `cashier` / `inventory` và mật khẩu demo **chỉ dùng để demo**. Khi chạy thật, hãy đặt `DEMO_STAFF_PASSWORD` hoặc đổi mật khẩu ngay sau lần đăng nhập đầu.

Admin cũng có thể tạo thêm tài khoản `Thu ngân` hoặc `Kiểm kho` mới trong tab **Nhân viên** của `AdminScreen`.
