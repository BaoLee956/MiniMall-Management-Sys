'use client';

import { useCallback, useState } from 'react';
import { apiRequest, notifyApiError } from '@/lib/api';
import { CART_STORAGE_KEY, generateIdempotencyKey } from '@/features/pos/utils';

// Phương thức thanh toán, tiền khách đưa, tạo đơn (POST /orders) và nút Thanh toán.
export function useCheckout({
  cart,
  idempotencyKey,
  totalAmount,
  clearCart,
  fetchProducts,
  setLastOrderData,
  paymentSession,
  messageApi,
}) {
  const { momoCreating, startMomoSandboxSession, closeSession } = paymentSession;
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [bankingMode, setBankingMode] = useState('SANDBOX');
  const [submitting, setSubmitting] = useState(false);
  const [confirmPaymentOpen, setConfirmPaymentOpen] = useState(false);
  const [amountReceived, setAmountReceived] = useState(null);

  const paymentRef = idempotencyKey ? `MINIPOS${idempotencyKey.slice(0, 6)}` : '';
  const numericAmountReceived = Number(amountReceived ?? 0);
  const hasEnteredCash = amountReceived !== null && amountReceived !== '';
  const isCashInsufficient =
    paymentMethod === 'CASH' && (!hasEnteredCash || numericAmountReceived < totalAmount);
  const changeAmount =
    paymentMethod === 'CASH' && hasEnteredCash && numericAmountReceived >= totalAmount
      ? numericAmountReceived - totalAmount
      : 0;

  const submitOrder = useCallback(
    async (overridePaymentRef) => {
      if (submitting) return;
      if (cart.length === 0) {
        messageApi.warning('Giỏ hàng đang trống!');
        return;
      }

      const activeKey = idempotencyKey || generateIdempotencyKey();
      const activePaymentRef =
        overridePaymentRef ||
        (paymentMethod === 'BANKING' ? `MINIPOS${activeKey.slice(0, 6)}` : '');

      const orderPayload = {
        paymentMethod,
        idempotencyKey: activeKey,
        ...(activePaymentRef ? { paymentRef: activePaymentRef } : {}),
        ...(paymentMethod === 'CASH' && hasEnteredCash
          ? { amountReceived: numericAmountReceived }
          : {}),
        items: cart.map((item) => ({
          productId: item._id,
          quantity: item.quantity,
        })),
      };

      setSubmitting(true);
      try {
        const result = await apiRequest('/orders', {
          method: 'POST',
          body: orderPayload,
        });

        const serverOrder = result.data?.order;
        const serverDetails = result.data?.details || [];

        setLastOrderData({
          orderId: serverOrder?.orderNo || serverOrder?._id || '',
          cashierName: serverOrder?.cashierId?.username || '',
          totalAmount: serverOrder?.totalAmount ?? totalAmount,
          date: serverOrder?.createdAt
            ? new Date(serverOrder.createdAt).toLocaleString('vi-VN')
            : new Date().toLocaleString('vi-VN'),
          paymentMethod: serverOrder?.paymentMethod || paymentMethod,
          paymentRef: serverOrder?.paymentRef || activePaymentRef,
          amountReceived: serverOrder?.amountReceived ?? null,
          changeAmount: serverOrder?.changeAmount ?? null,
          items:
            serverDetails.length > 0
              ? serverDetails.map((d) => ({
                  productId: d.productId?._id || d.productId,
                  name: d.productId?.name || 'Sản phẩm',
                  quantity: d.quantity,
                  subTotal: d.subTotal,
                }))
              : cart.map((c) => ({
                  productId: c._id,
                  name: c.name,
                  quantity: c.quantity,
                  subTotal: c.retailPrice * c.quantity,
                })),
        });
        clearCart();
        setAmountReceived(null);
        setConfirmPaymentOpen(false);
        closeSession();
        sessionStorage.removeItem(CART_STORAGE_KEY);
        fetchProducts();
        messageApi.success('Thanh toán thành công');
      } catch (error) {
        if (error?.sessionExpired) return;
        if (error?.status) {
          messageApi.error(`Lỗi thanh toán: ${error.message}`);
        } else {
          console.error('Lỗi kết nối máy chủ:', error);
          notifyApiError(messageApi, error, 'Lỗi kết nối máy chủ!');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [
      submitting,
      cart,
      idempotencyKey,
      paymentMethod,
      hasEnteredCash,
      numericAmountReceived,
      totalAmount,
      fetchProducts,
      messageApi,
      setLastOrderData,
      clearCart,
      closeSession,
    ]
  );

  const handleCheckout = () => {
    if (submitting || momoCreating) return;
    if (cart.length === 0) {
      messageApi.warning('Giỏ hàng đang trống!');
      return;
    }
    if (paymentMethod === 'CASH' && isCashInsufficient) {
      messageApi.warning('Vui lòng nhập đủ số tiền khách đưa!');
      return;
    }
    if (paymentMethod === 'BANKING') {
      if (bankingMode === 'SANDBOX') {
        startMomoSandboxSession('BANKING');
      } else {
        setConfirmPaymentOpen(true);
      }
      return;
    }
    if (paymentMethod === 'MOMO') {
      startMomoSandboxSession('MOMO');
      return;
    }
    submitOrder();
  };

  return {
    paymentMethod,
    setPaymentMethod,
    bankingMode,
    setBankingMode,
    submitting,
    confirmPaymentOpen,
    setConfirmPaymentOpen,
    amountReceived,
    setAmountReceived,
    paymentRef,
    numericAmountReceived,
    hasEnteredCash,
    isCashInsufficient,
    changeAmount,
    submitOrder,
    handleCheckout,
  };
}
