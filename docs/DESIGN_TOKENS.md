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
