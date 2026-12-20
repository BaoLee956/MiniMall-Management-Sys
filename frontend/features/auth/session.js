import { useSyncExternalStore } from 'react';

// Phiên đăng nhập lưu trong localStorage, đọc qua useSession().
// Giá trị: undefined = chưa biết (server render / đang hydrate), null = chưa đăng nhập,
// { token, role, username } = đã đăng nhập.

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

export const getServerSession = () => undefined;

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

export const useSession = () => useSyncExternalStore(subscribeSession, getSession, getServerSession);
