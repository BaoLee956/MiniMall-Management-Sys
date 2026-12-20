# Design tokens

Nguồn duy nhất: [`frontend/theme/theme.js`](../frontend/theme/theme.js). Token được áp qua `ConfigProvider` của Ant Design:

| Lớp | Áp ở đâu | Nội dung |
|---|---|---|
| `baseTheme` | `app/providers.js` (toàn bộ ứng dụng) | Màu, font, bo góc, màu thanh điều hướng |
| `operatorTheme` | `<AreaTheme area="operator">` trong `app/pos`, `app/inventory` | Cỡ lớn cho tablet / màn cảm ứng |
| `adminTheme` | `<AreaTheme area="admin">` trong `app/admin/layout.js` | Cỡ gọn, xem được nhiều dữ liệu |

Token khu vực được trộn lên `baseTheme`, nên chỉ cần khai báo phần khác biệt.

## Màu (`colors`)

| Token | Giá trị | Dùng cho |
|---|---|---|
| `primary` | `#15803d` | Nút chính, link, mục menu đang chọn (`colorPrimary`) |
| `primaryDark` | `#0f3d24` | Nền thanh điều hướng, header POS |
| `primaryDarker` | `#0a2b19` | Nút thu gọn menu, menu con |
| `pageBg` | `#f4f6f5` | Nền trang (`colorBgLayout`) |
| `success` / `warning` / `error` | `#389e0d` / `#d46b08` / `#cf1322` | Theo chuẩn Ant Design: còn hàng, sắp hết, lỗi/hết hàng |
| `textMuted` | `#8c8c8c` | Chữ phụ |

Không có dark mode.

## Chữ

Font **Be Vietnam Pro**, tải bằng `next/font/google` trong `app/layout.js`:
- weight 400 / 500 / 600 / 700;
- subset `latin` và `vietnamese`;
- tự host khi build, không gọi Google lúc chạy.

## Kích thước theo khu vực

| Token | POS / Kiểm kho (`operatorTheme`) | Admin (`adminTheme`) |
|---|---|---|
| `fontSize` | 15 | 14 |
| `controlHeight` (nút, ô nhập) | 40 | 32 |
| `controlHeightLG` | 48 | 40 |
| `controlHeightSM` | 32 | 24 |
| `Table.cellPaddingBlock` | 12 | 8 |

## Quy tắc

- Không viết mã màu trực tiếp trong component. Lấy từ `colors` (`import { colors } from '@/theme/theme'`) hoặc từ token của antd (`theme.useToken()`).
- Màn hình mới thuộc khu vực nào thì bọc bằng `AreaTheme` tương ứng.
- Màu thương hiệu bên ngoài là ngoại lệ (trang sandbox: MoMo `#a50064`, ngân hàng `#006837`): đó là màu của bên thứ ba, không phải token của MiniMall.
- Bản in (hóa đơn `ReceiptTemplate.jsx`, tem mã vạch `BarcodeLabelModal.jsx`) giữ chữ đen trên nền trắng.
- Màu trung tính (nền thẻ, viền, chữ phụ) lấy từ token antd: `colorBgContainer`, `colorBorderSecondary`, `colorBorder`, `colorFillAlter`, `colorTextSecondary`, `colorTextLightSolid` (chữ trên nền tối).

## Component dùng chung (`frontend/components/ui`)

Import từ `@/components/ui`.

| Component | API | Dùng cho |
|---|---|---|
| `PageHeader` | `title`, `onMenuClick?` (hiện nút "Menu" trên mobile), `extra?` | Thanh tiêu đề Admin, Kiểm kho |
| `StatCard` | `title`, `value`, `suffix?`, `tone?` (`success` / `warning` / `error`), `money?` | Thẻ KPI |
| `StatusTag` | `tone` (`success` / `warning` / `error` / `pending` / `info` / `default`), `children` = nhãn | Trạng thái đơn, tồn kho, đề xuất, HSD. Nhãn do màn hình tự đặt |
| `MoneyText` | `value`, `strong?`, `tone?` (`error` / `success` / `warning` / `muted`), `style?` | Số tiền VND (`1.234.567 đ`), không xuống dòng |
| `formatVnd(value)` | trả về chuỗi | Tiền trong chuỗi: cột bảng, `okText`, tiêu đề |
| `EmptyState` | `description?` (mặc định "Chưa có dữ liệu") | Trạng thái rỗng; là `renderEmpty` mặc định của mọi bảng/ô chọn (`app/providers.js`) |

Hàm chọn tông: `orderStatusTone(status)`, `restockStatusTone(status)`, `stockTone(stock, minStock)`.
