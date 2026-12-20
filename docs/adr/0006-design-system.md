# ADR 0006: Design token qua `ConfigProvider` của Ant Design

- Trạng thái: Đã chốt (v1.5, issue #20–#21)
- Ngày: 20/12/2026

## Bối cảnh

Giao diện dùng Ant Design với màu mặc định (xanh dương), mã màu viết cứng rải rác (khoảng 30 mã hex khác nhau) và định dạng tiền mỗi chỗ một kiểu. POS và Kiểm kho dùng trên tablet hoặc màn cảm ứng nên cần nút lớn; Admin cần xem được nhiều dữ liệu.

## Quyết định

- **Một nguồn token:** `frontend/theme/theme.js`.
  - Màu chính xanh lá đậm; màu cảnh báo/lỗi theo chuẩn Ant Design.
  - Font Be Vietnam Pro (tải bằng `next/font`).
  - Không làm dark mode.
- **Áp token qua `ConfigProvider`:**
  - `baseTheme` áp cho toàn ứng dụng.
  - `AreaTheme` áp cỡ theo khu vực: `operator` (POS, Kiểm kho) cỡ lớn, `admin` cỡ gọn.
- **Component dùng chung** trong `components/ui/`: `PageHeader`, `StatCard`, `StatusTag`, `MoneyText`/`formatVnd`, `EmptyState`.
- Không viết mã màu trực tiếp trong component. Ngoại lệ: màu thương hiệu bên thứ ba (MoMo, ngân hàng) và hóa đơn in.

## Hệ quả

- Đổi màu hoặc cỡ chỉ cần sửa một file. Danh sách token ở `docs/DESIGN_TOKENS.md`.
- Không thêm thư viện CSS mới; tiếp tục dùng hệ token sẵn có của Ant Design.
