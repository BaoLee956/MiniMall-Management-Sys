export const getApiBase = () => {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return `${window.location.protocol}//${window.location.hostname}:5000/api`;
  }
  return 'http://127.0.0.1:5000/api';
};

const getToken = () => (typeof window !== 'undefined' ? localStorage.getItem('token') : null);

// Lỗi từ API, mang theo mã HTTP và thông báo tiếng Việt từ backend.
// sessionExpired = true: phiên đã hết hạn và đã được xử lý chung (đăng xuất + thông báo),
// nơi gọi không cần báo lỗi thêm.
export class ApiError extends Error {
  constructor(status, message, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.sessionExpired = false;
  }
}

// Màn hình gốc đăng ký cách xử lý khi phiên hết hạn (xóa token, giỏ hàng, về màn đăng nhập).
let onSessionExpired = null;
export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler;
  return () => {
    if (onSessionExpired === handler) onSessionExpired = null;
  };
};

const buildUrl = (path, query) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
  }
  const qs = params.toString();
  return `${getApiBase()}${path}${qs ? `?${qs}` : ''}`;
};

/**
 * Gọi API backend. Trả về nguyên body `{ success, message, data, ... }` khi thành công,
 * ném ApiError khi thất bại (mạng, HTTP lỗi hoặc success = false).
 *
 * - path: đường dẫn sau /api, ví dụ '/products'
 * - query: object tham số, bỏ qua giá trị rỗng
 * - auth: false cho đăng nhập và trang sandbox công khai (401 khi đó không phải hết phiên)
 */
export async function apiRequest(path, { method = 'GET', body, query, auth = true, signal } = {}) {
  const token = auth ? getToken() : null;
  const headers = {
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError(0, 'Không thể kết nối tới máy chủ, vui lòng kiểm tra mạng');
  }

  let result = null;
  try {
    result = await response.json();
  } catch {
    // Body không phải JSON (lỗi proxy, server sập...): dùng thông báo chung bên dưới.
  }

  if (response.status === 401 && auth) {
    const error = new ApiError(401, result?.message || 'Phiên đăng nhập đã hết hạn');
    error.sessionExpired = true;
    onSessionExpired?.();
    throw error;
  }

  if (!response.ok || !result?.success) {
    throw new ApiError(
      response.status,
      result?.message || 'Có lỗi xảy ra, vui lòng thử lại',
      result?.data ?? null
    );
  }

  return result;
}

// Báo lỗi API qua antd message, bỏ qua lỗi hết phiên vì đã được xử lý chung.
export const notifyApiError = (messageApi, error, fallback = 'Có lỗi xảy ra, vui lòng thử lại') => {
  if (error?.sessionExpired || error?.name === 'AbortError') return;
  messageApi.error(error?.message || fallback);
};
