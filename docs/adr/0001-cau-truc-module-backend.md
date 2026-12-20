# ADR 0001: Backend chia theo module + `src/core`, kiểm tra đầu vào bằng Zod

- Trạng thái: Đã chốt (v1.3, issue #11–#15)
- Ngày: 20/12/2026

## Bối cảnh

Ban đầu backend chia theo loại file: `controllers/`, `routes/`, `models/`, `middleware/`. Cách chia này gây ba vấn đề:

- **Logic dồn vào controller.** Mỗi controller vừa đọc request, vừa kiểm tra dữ liệu bằng `if` thủ công, vừa xử lý nghiệp vụ, vừa trả lỗi. Ví dụ `order.controller.js` dài hơn 600 dòng.
- **Lỗi trả về không thống nhất.** Mỗi chỗ tự `res.status(...).json(...)`; có chỗ trả 400 cho cả lỗi máy chủ (#15).
- **Logic dùng chung khó tái sử dụng.** Phần tính tồn khả dụng và FEFO bị lặp ở sản phẩm, kho và đơn hàng.

## Quyết định

```
backend/src/
├── core/            # config (đọc và kiểm tra env), db, AppError, asyncHandler,
│                    # errorHandler, http (gửi response), middlewares (auth, role), validate
├── modules/<tên>/   # auth, user, category, product, inventory, restock, order, payment
│   ├── <tên>.routes.js      # khai báo route + middleware quyền + validate(schema)
│   ├── <tên>.controller.js  # đọc req, gọi service, trả response; không có nghiệp vụ
│   ├── <tên>.service.js     # nghiệp vụ, transaction; ném AppError khi sai nghiệp vụ
│   ├── <tên>.validator.js   # schema Zod cho body/query/params
│   └── <tên>.model.js       # Mongoose model
├── shared/          # model và tiện ích dùng chung (counter, xử lý chuỗi tiếng Việt)
├── app.js           # tạo Express app (test import trực tiếp, không mở cổng)
└── server.js        # kết nối DB và mở cổng
```

- **Lỗi:**
  - Lỗi nghiệp vụ là `AppError(status, message)`.
  - Lỗi bất ngờ đi tới `errorHandler`, trả 500 với thông báo chung và ghi log ở server.
  - Controller bọc bằng `asyncHandler`, không tự `try/catch`.
- **Kiểm tra đầu vào:** dùng Zod qua middleware `validate(schema, 'body'|'query'|'params')`. Thông báo lỗi giữ nguyên tiếng Việt như trước.
- **Phụ thuộc giữa các module:** chỉ gọi qua service. Ví dụ `product.service` dùng `availableStockByProduct` của `inventory.service`, không truy vấn thẳng model của module khác khi đã có hàm sẵn.
- Giữ JavaScript (ESM), không chuyển TypeScript, để không đổi công cụ giữa chừng đồ án.

## Hệ quả

- Mỗi module tự chứa đủ phần của nó. Thêm tính năng mới thì thêm module, không phải sửa file chung.
- Service test được qua API bằng Supertest mà không cần mở cổng, vì `app.js` tách khỏi `server.js`.
- Chuyển module theo từng bước: mỗi PR chuyển 1–2 module, giữ nguyên API (đường dẫn, body, thông báo). Bộ test API chạy xanh ở mọi bước.
- Kích thước file vừa đọc: service lớn nhất là `order.service.js`, đã tách thành `priceItems` / `allocateFefo` / `verifyPaidSession` / `cashChange` / `nextOrderNo`.
