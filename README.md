# MiniMall Management System (MiniPOS)

Hệ thống quản lý bán hàng và kho cho chuỗi cửa hàng tiện lợi MiniMall, gồm 2 phân hệ:
- **Backend:** Node.js, Express, MongoDB Atlas (Replica Set cho Transaction ACID), JWT Authentication.
- **Frontend:** Next.js (App Router), Ant Design, `react-to-print` (in hóa đơn nhiệt 80mm).

Xem tài liệu phân tích Use Cases tại: [`docs/USE_CASES.md`](docs/USE_CASES.md)

---

## Cấu trúc dự án

```text
.
├── backend/
│   ├── config/              # Kết nối MongoDB
│   ├── controllers/         # Xử lý nghiệp vụ Auth, Danh mục, Sản phẩm, Kho FEFO, Đơn hàng
│   ├── middleware/          # verifyToken (check JWT + isActive), isAdmin, loginRateLimiter
│   ├── models/              # Schema Mongoose (User, Category, Product, Inventory, Order, OrderDetail)
│   ├── routes/              # Định tuyến API có phân quyền
│   ├── scripts/             # Script khởi tạo tài khoản Admin gốc (seedAdmin.js)
│   ├── test/                # Kịch bản kiểm thử tự động (test-auth, test-api, test-order)
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── app/                 # Next.js App Router (layout.js, page.js phân quyền & logout)
│   ├── components/          # LoginScreen, AdminScreen, PosScreen (POS + QR + In hóa đơn)
│   └── package.json
├── docs/
│   └── USE_CASES.md         # Tài liệu đặc tả Use Case & Sơ đồ Mermaid
├── .gitignore
└── README.md
```

---

## Hướng dẫn cài đặt và chạy ở Local

> **Lưu ý MongoDB:** Chức năng tạo đơn hàng và hủy đơn sử dụng MongoDB Multi-Document Transaction nên yêu cầu kết nối tới **MongoDB Atlas** hoặc **MongoDB Replica Set** (và nhớ thêm IP của máy vào Network Access / IP Whitelist trên Atlas).

### Bước 1: Cài đặt & chạy Backend

```bash
cd backend
npm install
```

Tạo file `backend/.env` (copy từ `backend/.env.example`):

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/minipos?retryWrites=true&w=majority
JWT_SECRET=minipos_super_secret_jwt_key_2026
ADMIN_USERNAME=admin
ADMIN_PASSWORD=123
```

Khởi tạo tài khoản **Admin** đầu tiên vào Database:

```bash
npm run seed:admin
```

Khởi động máy chủ Backend (mặc định tại `http://127.0.0.1:5000`):

```bash
npm run dev
```

*(Tùy chọn)* Chạy kiểm thử tự động Backend ở một terminal khác (khi server đang chạy):

```bash
cd backend
npm run test:auth
npm run test:catalog
npm run test:order
```

---

### Bước 2: Cài đặt & chạy Frontend

Mở một terminal mới tại thư mục gốc dự án:

```bash
cd frontend
npm install
npm run dev
```

Truy cập giao diện tại: **http://localhost:3000**

---

## Tài khoản kiểm thử mặc định

Sau khi chạy `npm run seed:admin`:
- **Admin:** `username: admin` / `password: 123` (vào màn hình Quản lý Hàng hóa).
- **Cashier:** Tạo tài khoản nhân viên thu ngân mới bằng API `POST /api/auth/register` (sử dụng JWT Token của Admin) hoặc chạy `npm run test:auth` để tự động tạo tài khoản mẫu `cashier` / `123` (vào màn hình Thu ngân POS).
