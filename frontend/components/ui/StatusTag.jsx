import { Tag } from 'antd';

// Tông trạng thái -> màu preset của antd Tag. Nhãn do từng màn hình tự đặt,
// nên cùng một trạng thái có thể mang nhãn khác nhau mà vẫn cùng màu.
const TONE_PRESETS = {
  success: 'green',
  warning: 'orange',
  error: 'red',
  pending: 'gold',
  info: 'blue',
  default: 'default',
};

// Trạng thái hóa đơn.
export const ORDER_STATUS_TONE = { COMPLETED: 'success', CANCELLED: 'error' };
export const orderStatusTone = (status) => ORDER_STATUS_TONE[status] || 'error';

// Trạng thái đề xuất nhập hàng từ Quầy.
export const RESTOCK_STATUS_TONE = { PENDING: 'pending', FULFILLED: 'success', REJECTED: 'error' };
export const restockStatusTone = (status) => RESTOCK_STATUS_TONE[status] || 'error';

// Mức tồn so với định mức: hết hàng / chạm-dưới định mức / đủ hàng.
export const stockTone = (stock, minStock) =>
  stock === 0 ? 'error' : stock <= minStock ? 'warning' : 'success';

// Nhãn trạng thái. tone: success | warning | error | pending | info | default.
export default function StatusTag({ tone = 'default', children, style }) {
  return (
    <Tag color={TONE_PRESETS[tone] || 'default'} style={style}>
      {children}
    </Tag>
  );
}
