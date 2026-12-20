'use client';

import { useState } from 'react';
import { Form } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';
import { useApiData } from '@/lib/useAsync';

// Đề xuất nhập hàng gửi Kiểm kho: danh sách, form "Báo nhập" và modal theo dõi.
export function useRestock({ messageApi }) {
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockHistoryOpen, setRestockHistoryOpen] = useState(false);
  const [restockSubmitting, setRestockSubmitting] = useState(false);
  const [restockForm] = Form.useForm();

  // Đề xuất nhập hàng tải nền, lỗi thì im lặng.
  const { data: restockRequests, reload: fetchRestockRequests } = useApiData('/restock-requests', {
    initialData: [],
  });

  const openRestockModal = (product) => {
    setRestockTarget(product);
    restockForm.setFieldsValue({
      requestedQuantity: Math.max(10, Number(product.minStock ?? 10) * 2),
      note: Number(product.stock ?? 0) === 0 ? 'Khách hỏi mua tại quầy nhưng đã hết hàng' : 'Hàng tại quầy sắp hết',
    });
  };

  const closeRestockModal = () => {
    setRestockTarget(null);
    restockForm.resetFields();
  };

  const handleSubmitRestock = async (values) => {
    if (!restockTarget) return;
    setRestockSubmitting(true);
    try {
      const result = await apiRequest('/restock-requests', {
        method: 'POST',
        body: {
          productId: restockTarget._id,
          requestedQuantity: Number(values.requestedQuantity),
          note: values.note ? values.note.trim() : '',
        },
      });
      messageApi.success(result.message || 'Đã gửi đề xuất nhập hàng tới Kiểm kho!');
      setRestockTarget(null);
      restockForm.resetFields();
      fetchRestockRequests();
    } catch (error) {
      notifyApiError(messageApi, error, 'Không thể gửi đề xuất nhập hàng');
    } finally {
      setRestockSubmitting(false);
    }
  };

  const openRestockHistory = () => {
    fetchRestockRequests();
    setRestockHistoryOpen(true);
  };

  const pendingRestockProductIds = new Set(
    restockRequests
      .filter((r) => r.status === 'PENDING')
      .map((r) => r.productId?._id || r.productId)
  );
  const pendingRestockCount = restockRequests.filter((r) => r.status === 'PENDING').length;

  return {
    restockRequests,
    fetchRestockRequests,
    pendingRestockProductIds,
    pendingRestockCount,
    restockTarget,
    restockForm,
    restockSubmitting,
    openRestockModal,
    closeRestockModal,
    handleSubmitRestock,
    restockHistoryOpen,
    openRestockHistory,
    closeRestockHistory: () => setRestockHistoryOpen(false),
  };
}
