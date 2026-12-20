'use client';

import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { apiRequest, notifyApiError } from './api';

/**
 * Chạy một tác vụ bất đồng bộ (thường là gọi API) khi `deps` đổi, và mỗi lần gọi `reload()`.
 *
 * - load(signal): trả về Promise dữ liệu; signal bị abort khi deps đổi hoặc component unmount,
 *   nên kết quả của lần tải cũ không ghi đè lần mới.
 * - deps: mảng giá trị quyết định khi nào tải lại (so sánh qua JSON, nên chỉ dùng giá trị đơn giản).
 * - enabled = false: không tải (data giữ nguyên).
 *
 * Trả về { data, error, loading, reload, setData }. `loading` được suy ra (kết quả đang có
 * thuộc về lần tải hiện tại hay chưa), nên effect không phải setState đồng bộ.
 * Khi lỗi, data giữ giá trị của lần tải thành công gần nhất.
 */
export function useAsync(load, deps = [], { enabled = true, initialData } = {}) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState({ token: null, data: initialData, error: null });
  const runLoad = useEffectEvent((signal) => load(signal));

  const token = enabled ? `${JSON.stringify(deps)}#${tick}` : null;

  useEffect(() => {
    if (token === null) return undefined;
    const controller = new AbortController();
    runLoad(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ token, data, error: null });
      },
      (error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return;
        setResult((prev) => ({ token, data: prev.data, error }));
      }
    );
    return () => controller.abort();
  }, [token]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  // Cập nhật dữ liệu tại chỗ (ví dụ sau khi sửa một dòng) mà không cần tải lại.
  const setData = useCallback(
    (updater) =>
      setResult((prev) => ({
        ...prev,
        data: typeof updater === 'function' ? updater(prev.data) : updater,
      })),
    []
  );

  return {
    data: result.data,
    error: result.error,
    loading: token !== null && result.token !== token,
    reload,
    setData,
  };
}

/**
 * Tải `data` từ một endpoint GET. Lỗi được báo qua messageApi (bỏ qua nếu không truyền
 * messageApi, tức tải nền im lặng), trừ lỗi hết phiên đã được xử lý chung.
 */
export function useApiData(path, { query, messageApi, errorMessage, initialData, enabled = true } = {}) {
  return useAsync(
    async (signal) => {
      try {
        return (await apiRequest(path, { query, signal })).data;
      } catch (error) {
        if (messageApi) notifyApiError(messageApi, error, errorMessage);
        throw error;
      }
    },
    [path, query ?? null],
    { enabled, initialData }
  );
}
