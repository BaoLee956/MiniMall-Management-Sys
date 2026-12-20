// Phiên đăng nhập lưu trong localStorage, đọc qua useSyncExternalStore:
//   const session = useSyncExternalStore(subscribeSession, getSession, getServerSession);
// Server luôn thấy "chưa đăng nhập"; client đọc localStorage sau khi hydrate.

const CART_STORAGE_KEY = 'minipos_cart';
const listeners = new Set();
let cached;

const readSession = () => {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');
  return token && role ? { token, role, username: localStorage.getItem('username') || '' } : null;
};

const emit = () => {
  cached = readSession();
  listeners.forEach((listener) => listener());
};

export const getSession = () => {
  if (cached === undefined) cached = readSession();
  return cached;
};

export const getServerSession = () => null;

export const subscribeSession = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const saveSession = ({ token, role, username }) => {
  localStorage.setItem('token', token);
  localStorage.setItem('role', role);
  localStorage.setItem('username', username || '');
  emit();
};

// Đăng xuất hoặc hết phiên: xóa thông tin đăng nhập và giỏ hàng đang dở.
export const clearSession = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('role');
  localStorage.removeItem('username');
  sessionStorage.removeItem(CART_STORAGE_KEY);
  emit();
};
