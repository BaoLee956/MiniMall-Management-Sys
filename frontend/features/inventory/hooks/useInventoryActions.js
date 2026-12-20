'use client';

import { useCallback, useState } from 'react';
import { buildSuggestedBatchCode } from '@/features/inventory/utils';

// Modal nghiệp vụ đang mở (mỗi lúc một modal) cùng giá trị điền sẵn của form.
// Giá trị điền sẵn (mã lô ngẫu nhiên, ngày hiện tại) được tính lúc bấm nút, không tính khi render.
export function useInventoryActions() {
  const [action, setAction] = useState(null);

  const open = (kind, target, initialValues) => setAction({ kind, target, initialValues });
  const close = useCallback(() => setAction(null), []);

  return {
    action,
    close,
    openImport: (productId = undefined) =>
      open('import', null, { productId, batchCode: buildSuggestedBatchCode(), quantity: 20 }),
    openFulfill: (request) =>
      open('fulfill', request, {
        batchCode: buildSuggestedBatchCode(),
        quantity: request.requestedQuantity || 20,
        resolutionNote: `Đã nhập đáp ứng đề xuất của ${request.requestedBy?.username || 'thu ngân'}`,
      }),
    openReject: (request) => open('reject', request, { resolutionNote: '' }),
    openStocktake: (batch) => open('stocktake', batch, { actualQuantity: batch.quantity, reason: '' }),
    openWriteOff: (batch) => {
      const isExpired = batch.expirationDate && new Date(batch.expirationDate) <= new Date();
      open('writeOff', batch, {
        disposeQuantity: batch.quantity,
        reason: isExpired ? 'Xuất hủy hàng hết hạn sử dụng' : '',
      });
    },
    openMinStock: (product) =>
      open('minStock', product, {
        minStock: typeof product.minStock === 'number' ? product.minStock : 10,
      }),
  };
}
