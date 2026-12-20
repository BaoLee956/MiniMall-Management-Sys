export const CART_STORAGE_KEY = 'minipos_cart';
export const VIETQR_STORAGE_KEY = 'minipos_vietqr_config';

// Giỏ hàng đang dở được giữ trong sessionStorage để F5 không mất giỏ.
export const readSavedCart = () => {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(sessionStorage.getItem(CART_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    sessionStorage.removeItem(CART_STORAGE_KEY);
    return [];
  }
};

// Cấu hình VietQR: ưu tiên biến môi trường, thiếu thì dùng cấu hình thu ngân đã lưu trên máy.
export const readVietqrConfig = () => {
  const fromEnv = {
    bank: process.env.NEXT_PUBLIC_VIETQR_BANK || '',
    account: process.env.NEXT_PUBLIC_VIETQR_ACCOUNT || '',
    name: process.env.NEXT_PUBLIC_VIETQR_NAME || '',
  };
  if ((fromEnv.bank && fromEnv.account) || typeof window === 'undefined') return fromEnv;
  try {
    const saved = JSON.parse(localStorage.getItem(VIETQR_STORAGE_KEY) || 'null');
    if (saved?.bank && saved?.account) return saved;
  } catch {}
  return fromEnv;
};

export const generateIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};
