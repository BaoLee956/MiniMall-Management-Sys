'use client';

import { useCallback, useState } from 'react';
import { apiRequest, notifyApiError } from '@/lib/api';

// "Đơn của tôi": tải hóa đơn của thu ngân theo ngày và in lại một hóa đơn.
export function useMyOrders({ messageApi, reprintOrder }) {
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [myOrdersDate, setMyOrdersDate] = useState(() =>
    new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [myOrders, setMyOrders] = useState([]);
  const [loadingMyOrders, setLoadingMyOrders] = useState(false);
  const [reprintingId, setReprintingId] = useState(null);

  const fetchMyOrders = useCallback(
    async (targetDate = myOrdersDate) => {
      setLoadingMyOrders(true);
      try {
        const result = await apiRequest('/orders', {
          query: { mine: 'true', date: targetDate },
        });
        setMyOrders(result.data || []);
      } catch (error) {
        notifyApiError(messageApi, error, 'Không thể tải danh sách hóa đơn');
      } finally {
        setLoadingMyOrders(false);
      }
    },
    [messageApi, myOrdersDate]
  );

  const openMyOrders = () => {
    setMyOrdersOpen(true);
    fetchMyOrders(myOrdersDate);
  };

  const changeMyOrdersDate = (nextDate) => {
    setMyOrdersDate(nextDate);
    fetchMyOrders(nextDate);
  };

  const handleReprintOrder = async (orderId) => {
    setReprintingId(orderId);
    try {
      const result = await apiRequest(`/orders/${orderId}`);
      if (result.data?.order) {
        const serverOrder = result.data.order;
        const serverDetails = result.data.details || [];
        reprintOrder({
          orderId: serverOrder.orderNo || serverOrder._id || '',
          cashierName: serverOrder.cashierId?.username || '',
          totalAmount: serverOrder.totalAmount ?? 0,
          date: serverOrder.createdAt
            ? new Date(serverOrder.createdAt).toLocaleString('vi-VN')
            : new Date().toLocaleString('vi-VN'),
          paymentMethod: serverOrder.paymentMethod || '',
          paymentRef: serverOrder.paymentRef || '',
          amountReceived: serverOrder.amountReceived ?? null,
          changeAmount: serverOrder.changeAmount ?? null,
          items: serverDetails.map((d) => ({
            productId: d.productId?._id || d.productId,
            name: d.productId?.name || 'Sản phẩm',
            quantity: d.quantity,
            subTotal: d.subTotal,
          })),
        });
      } else {
        messageApi.error(result.message || 'Không thể tải chi tiết hóa đơn để in lại');
      }
    } catch (error) {
      notifyApiError(messageApi, error, 'Không thể tải chi tiết hóa đơn để in lại');
    } finally {
      setReprintingId(null);
    }
  };

  return {
    myOrdersOpen,
    closeMyOrders: () => setMyOrdersOpen(false),
    openMyOrders,
    myOrdersDate,
    changeMyOrdersDate,
    myOrders,
    loadingMyOrders,
    reprintingId,
    fetchMyOrders,
    handleReprintOrder,
  };
}
