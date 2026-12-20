import { apiRequest, ApiError, notifyApiError, setSessionExpiredHandler } from '../lib/api.js';

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

let fetchMock;
let storage;

beforeEach(() => {
  storage = { token: 'tok123' };
  vi.stubGlobal('window', { location: { protocol: 'http:', hostname: 'pos.local' } });
  vi.stubGlobal('localStorage', { getItem: (k) => storage[k] ?? null });
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
  test('gắn token, dựng URL với query (bỏ giá trị rỗng) và gửi body JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true, message: 'ok', data: [1] }));

    const result = await apiRequest('/products', {
      method: 'POST',
      query: { search: 'trà', categoryId: '', includeStock: true },
      body: { a: 1 },
    });

    expect(result).toEqual({ success: true, message: 'ok', data: [1] });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://pos.local:5000/api/products?search=tr%C3%A0&includeStock=true');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer tok123' });
    expect(init.body).toBe('{"a":1}');
  });

  test('GET không có body thì không gửi Content-Type; auth: false thì không gửi token', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true, data: null }));

    await apiRequest('/payments/sandbox/MOMO1234ABCD', { auth: false });

    expect(fetchMock.mock.calls[0][1].headers).toEqual({});
  });

  test('lỗi HTTP ném ApiError mang mã và thông báo từ backend', async () => {
    fetchMock.mockResolvedValue(jsonResponse(409, { success: false, message: 'Tên sản phẩm đã tồn tại', data: null }));

    const error = await apiRequest('/products').catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, message: 'Tên sản phẩm đã tồn tại', sessionExpired: false });
  });

  test('HTTP 200 nhưng success=false vẫn là lỗi', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: false, message: 'Không hợp lệ' }));
    await expect(apiRequest('/x')).rejects.toMatchObject({ status: 200, message: 'Không hợp lệ' });
  });

  test('body không phải JSON thì dùng thông báo chung', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new SyntaxError('bad'); } });
    await expect(apiRequest('/x')).rejects.toMatchObject({ status: 502, message: 'Có lỗi xảy ra, vui lòng thử lại' });
  });

  test('mất mạng ném ApiError status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(apiRequest('/x')).rejects.toMatchObject({
      status: 0,
      message: 'Không thể kết nối tới máy chủ, vui lòng kiểm tra mạng',
    });
  });

  test('hủy request (AbortError) được ném nguyên vẹn', async () => {
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    fetchMock.mockRejectedValue(abort);
    await expect(apiRequest('/x')).rejects.toBe(abort);
  });
});

describe('Hết phiên (401)', () => {
  test('gọi handler đã đăng ký và đánh dấu sessionExpired', async () => {
    const handler = vi.fn();
    const unregister = setSessionExpiredHandler(handler);
    fetchMock.mockResolvedValue(jsonResponse(401, { success: false, message: 'Token hết hạn' }));

    const error = await apiRequest('/orders').catch((e) => e);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(error).toMatchObject({ status: 401, sessionExpired: true });
    unregister();
  });

  test('auth: false (đăng nhập sai mật khẩu) không coi là hết phiên', async () => {
    const handler = vi.fn();
    const unregister = setSessionExpiredHandler(handler);
    fetchMock.mockResolvedValue(jsonResponse(401, { success: false, message: 'Sai tài khoản hoặc mật khẩu' }));

    const error = await apiRequest('/auth/login', { method: 'POST', body: {}, auth: false }).catch((e) => e);

    expect(handler).not.toHaveBeenCalled();
    expect(error).toMatchObject({ status: 401, sessionExpired: false, message: 'Sai tài khoản hoặc mật khẩu' });
    unregister();
  });

  test('hủy đăng ký thì không gọi handler cũ nữa', async () => {
    const handler = vi.fn();
    setSessionExpiredHandler(handler)();
    fetchMock.mockResolvedValue(jsonResponse(401, { success: false }));

    await apiRequest('/x').catch(() => {});

    expect(handler).not.toHaveBeenCalled();
  });
});

describe('notifyApiError', () => {
  test('hiện thông báo lỗi, bỏ qua lỗi hết phiên', () => {
    const messageApi = { error: vi.fn() };

    notifyApiError(messageApi, new ApiError(400, 'Giá bán phải là số'), 'fallback');
    const expired = new ApiError(401, 'x');
    expired.sessionExpired = true;
    notifyApiError(messageApi, expired, 'fallback');
    notifyApiError(messageApi, new ApiError(500, ''), 'Lưu thất bại');

    expect(messageApi.error.mock.calls).toEqual([['Giá bán phải là số'], ['Lưu thất bại']]);
  });
});
