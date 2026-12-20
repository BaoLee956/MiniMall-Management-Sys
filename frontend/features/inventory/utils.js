export const ACTION_LABELS = {
  IMPORT: { label: 'Nhập kho', tone: 'success' },
  ADJUST: { label: 'Kiểm kê', tone: 'info' },
  DISPOSE: { label: 'Xuất hủy', tone: 'error' },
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

// Trạng thái hạn sử dụng của một lô (màn Kiểm kho). tone dùng cho StatusTag;
// highlight: tô nền cả dòng (đã hết hạn / sắp hết hạn).
export const getExpiryStatus = (expDate) => {
  if (!expDate) {
    return { label: 'Không có HSD', tone: 'default', highlight: false };
  }
  const now = Date.now();
  const expTime = new Date(expDate).getTime();
  if (expTime <= now) {
    return { label: 'Đã hết hạn', tone: 'error', highlight: true };
  }
  if (expTime <= now + SEVEN_DAYS_MS) {
    return { label: 'Sắp hết hạn (<= 7 ngày)', tone: 'warning', highlight: true };
  }
  return { label: 'Còn hạn sử dụng', tone: 'success', highlight: false };
};

// Bản của màn giám sát Admin: nhãn cuối theo số ngày cảnh báo FEFO, không xét lô thiếu HSD
// (API FEFO chỉ trả lô có HSD).
export const getFefoWindowStatus = (expDate, fefoDays) => {
  const now = Date.now();
  const expTime = new Date(expDate).getTime();
  if (expTime <= now) {
    return { label: 'Đã hết hạn', tone: 'error', highlight: true };
  }
  if (expTime <= now + SEVEN_DAYS_MS) {
    return { label: 'Sắp hết hạn (<= 7 ngày)', tone: 'warning', highlight: true };
  }
  return { label: `Hết hạn trong ${fefoDays} ngày`, tone: 'info', highlight: false };
};

export const formatProduct = (p) => (p ? `${p.name} (${p.barcode})` : '-');

export const formatDateTime = (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-');

// Màu nền dòng theo trạng thái HSD; token lấy từ theme.useToken() của component gọi.
export const expiryRowProps = (status, token) =>
  status.highlight
    ? { style: { backgroundColor: status.tone === 'error' ? token.colorErrorBg : token.colorWarningBg } }
    : {};
