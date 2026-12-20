'use client';

import { useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';

const EMPTY_STOCK = { totalStock: 0, batches: [] };
const EMPTY_SUMMARY = {
  totalRequests: 0,
  pendingCount: 0,
  fulfilledCount: 0,
  rejectedCount: 0,
  avgLeadTimeMinutes: 0,
};

const INITIAL_DATA = {
  products: [],
  lowStockItems: [],
  fefoBatches: [],
  batchesData: EMPTY_STOCK,
  logs: [],
  restockRequests: [],
  restockSummary: EMPTY_SUMMARY,
};

/**
 * Tải dữ liệu kho dùng chung cho màn Kiểm kho và tab Giám sát kho của Admin.
 *
 * - productSearch: undefined thì không tải /products (Admin không cần).
 * - includeExpired: undefined thì không gửi tham số (Admin dùng mặc định của backend).
 * - withSummary: tải thêm KPI đề xuất nhập hàng (/restock-requests/summary).
 * - partialOnNetworkError: lỗi kết nối vẫn cập nhật các nguồn tải được (Admin);
 *   mặc định bỏ qua cả lượt tải như màn Kiểm kho.
 *
 * Mỗi nguồn lỗi riêng (không phải lỗi kết nối) thì giữ dữ liệu cũ của nguồn đó.
 */
export function useInventoryData({
  messageApi,
  productSearch,
  fefoDays,
  includeExpired,
  logAction,
  logLimit = 100,
  restockLimit = 100,
  withSummary = false,
  partialOnNetworkError = false,
}) {
  const [data, setData] = useState(INITIAL_DATA);

  const { loading, reload } = useAsync(
    async (signal) => {
      const sources = {
        lowStockItems: apiRequest('/inventory/low-stock', { signal }),
        fefoBatches: apiRequest('/inventory/fefo', { query: { days: fefoDays }, signal }),
        batchesData: apiRequest('/inventory', {
          query: { includeExpired: includeExpired === undefined ? undefined : String(includeExpired) },
          signal,
        }),
        logs: apiRequest('/inventory/logs', { query: { limit: logLimit, action: logAction }, signal }),
        restockRequests: apiRequest('/restock-requests', { query: { limit: restockLimit }, signal }),
      };
      if (productSearch !== undefined) {
        sources.products = apiRequest('/products', {
          query: { includeStock: 'true', search: productSearch.trim() },
          signal,
        });
      }
      if (withSummary) {
        sources.restockSummary = apiRequest('/restock-requests/summary', { signal });
      }

      const keys = Object.keys(sources);
      const results = await Promise.allSettled(Object.values(sources));
      // Bộ lọc đã đổi trong lúc tải: bỏ kết quả cũ, lần tải mới sẽ cập nhật.
      if (signal.aborted) return;

      const failures = results.filter((res) => res.status === 'rejected').map((res) => res.reason);
      // Hết phiên đã được xử lý chung trong apiRequest.
      if (failures.some((error) => error?.sessionExpired)) return;

      const networkFailed = partialOnNetworkError
        ? failures.some((error) => error?.status === 0)
        : failures.some((error) => !error?.status);
      if (networkFailed && !partialOnNetworkError) {
        messageApi.error('Lỗi kết nối máy chủ khi tải dữ liệu kho');
        return;
      }

      const updates = {};
      results.forEach((res, index) => {
        if (res.status !== 'fulfilled') return;
        const key = keys[index];
        if (key === 'restockSummary') {
          if (res.value.data) updates.restockSummary = res.value.data;
        } else {
          updates[key] = res.value.data || INITIAL_DATA[key];
        }
      });
      setData((prev) => ({ ...prev, ...updates }));

      if (networkFailed) messageApi.error('Lỗi kết nối máy chủ khi tải dữ liệu kho');
    },
    [productSearch ?? null, fefoDays, includeExpired ?? null, logAction ?? null, logLimit, restockLimit, withSummary]
  );

  return { ...data, loading, reload };
}
