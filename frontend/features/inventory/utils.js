export const ACTION_LABELS = {
  IMPORT: { label: 'Nhập kho', color: 'green' },
  ADJUST: { label: 'Kiểm kê', color: 'blue' },
  DISPOSE: { label: 'Xuất hủy', color: 'red' },
};

export const buildSuggestedBatchCode = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = Math.floor(100 + Math.random() * 900);
  return `LO-${y}${m}${d}-${suffix}`;
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// Trạng thái hạn sử dụng của một lô (màn Kiểm kho).
export const getExpiryStatus = (expDate) => {
  if (!expDate) {
    return { label: 'Không có HSD', color: 'default', bg: '' };
  }
  const now = Date.now();
  const expTime = new Date(expDate).getTime();
  if (expTime <= now) {
    return { label: 'Đã hết hạn', color: 'red', bg: '#fff1f0' };
  }
  if (expTime <= now + SEVEN_DAYS_MS) {
    return { label: 'Sắp hết hạn (<= 7 ngày)', color: 'orange', bg: '#fffbe6' };
  }
  return { label: 'Còn hạn sử dụng', color: 'green', bg: '' };
};

// Bản của màn giám sát Admin: nhãn cuối theo số ngày cảnh báo FEFO, không xét lô thiếu HSD
// (API FEFO chỉ trả lô có HSD).
export const getFefoWindowStatus = (expDate, fefoDays) => {
  const now = Date.now();
  const expTime = new Date(expDate).getTime();
  if (expTime <= now) {
    return { label: 'Đã hết hạn', color: 'red', bg: '#fff1f0' };
  }
  if (expTime <= now + SEVEN_DAYS_MS) {
    return { label: 'Sắp hết hạn (<= 7 ngày)', color: 'orange', bg: '#fffbe6' };
  }
  return { label: `Hết hạn trong ${fefoDays} ngày`, color: 'blue', bg: '' };
};

export const formatProduct = (p) => (p ? `${p.name} (${p.barcode})` : '-');

export const formatMoney = (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`;

export const formatDateTime = (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-');

export const expiryRowProps = (status) => (status.bg ? { style: { backgroundColor: status.bg } } : {});
