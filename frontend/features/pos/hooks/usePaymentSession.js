'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { apiRequest, notifyApiError } from '@/lib/api';

const buildSandboxUrlForHost = (sandboxPath, host) => {
  const portPart = window.location.port ? `:${window.location.port}` : '';
  return `${window.location.protocol}//${host}${portPart}${sandboxPath}`;
};

// Phiên thanh toán QR sandbox (MoMo / Ngân hàng): tạo phiên, sinh QR, đổi host LAN, hủy.
export function usePaymentSession({ cart, messageApi }) {
  const [momoSession, setMomoSession] = useState(null);
  const [momoQrUrl, setMomoQrUrl] = useState('');
  const [selectedQrHost, setSelectedQrHost] = useState('');
  const [momoModalOpen, setMomoModalOpen] = useState(false);
  const [momoCreating, setMomoCreating] = useState(false);
  const momoFinalizeLockRef = useRef(false);

  const handleChangeQrHost = async (nextHost) => {
    if (!momoSession) return;
    const nextUrl = buildSandboxUrlForHost(momoSession.sandboxPath, nextHost);
    const nextQr = await QRCode.toDataURL(nextUrl, { width: 220, margin: 2 });
    setSelectedQrHost(nextHost);
    setMomoSession((prev) => (prev ? { ...prev, sandboxUrl: nextUrl } : prev));
    setMomoQrUrl(nextQr);
  };

  const startMomoSandboxSession = async (method) => {
    setMomoCreating(true);
    momoFinalizeLockRef.current = false;
    try {
      const result = await apiRequest('/payments/momo-sandbox', {
        method: 'POST',
        body: {
          method,
          items: cart.map((item) => ({
            productId: item._id,
            quantity: item.quantity,
          })),
        },
      });
      const sessionData = result.data;
      const currentHost = window.location.hostname;
      const isLoopback = currentHost === 'localhost' || currentHost === '127.0.0.1';
      const preferredHost = isLoopback && sessionData.lanIp ? sessionData.lanIp : currentHost;
      const sandboxUrl = buildSandboxUrlForHost(sessionData.sandboxPath, preferredHost);
      const qrDataUrl = await QRCode.toDataURL(sandboxUrl, { width: 220, margin: 2 });
      setSelectedQrHost(preferredHost);
      setMomoSession({ ...sessionData, sandboxUrl });
      setMomoQrUrl(qrDataUrl);
      setMomoModalOpen(true);
    } catch (error) {
      notifyApiError(messageApi, error, 'Không tạo được phiên thanh toán QR');
    } finally {
      setMomoCreating(false);
    }
  };

  // Đóng modal và bỏ phiên (sau khi hủy hoặc khi đơn đã tạo xong).
  const closeSession = useCallback(() => {
    setMomoModalOpen(false);
    setMomoSession(null);
    setMomoQrUrl('');
  }, []);

  const handleCancelMomoModal = async () => {
    if (momoSession?.ref && momoSession.status === 'PENDING') {
      try {
        await apiRequest(`/payments/momo-sandbox/${momoSession.ref}/cancel`, {
          method: 'POST',
        });
      } catch {}
    }
    closeSession();
  };

  return {
    momoSession,
    setMomoSession,
    momoQrUrl,
    selectedQrHost,
    momoModalOpen,
    momoCreating,
    momoFinalizeLockRef,
    handleChangeQrHost,
    startMomoSandboxSession,
    handleCancelMomoModal,
    closeSession,
  };
}

// Hỏi trạng thái phiên mỗi 2 giây; PAID thì tạo đơn đúng một lần (khóa finalizeLockRef).
// Tách khỏi usePaymentSession vì cần submitOrder, mà submitOrder lại cần closeSession.
export function usePaymentPolling({
  momoModalOpen,
  momoSession,
  setMomoSession,
  momoFinalizeLockRef,
  submitOrder,
}) {
  useEffect(() => {
    if (!momoModalOpen || !momoSession?.ref || momoSession.status !== 'PENDING') {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const result = await apiRequest(`/payments/momo-sandbox/${momoSession.ref}`);

        const nextStatus = result.data.status;
        if (nextStatus === 'PAID' && !momoFinalizeLockRef.current) {
          momoFinalizeLockRef.current = true;
          clearInterval(timer);
          setMomoSession((prev) => (prev ? { ...prev, ...result.data } : prev));
          await submitOrder(momoSession.ref);
        } else if (nextStatus === 'CANCELLED' || nextStatus === 'EXPIRED') {
          clearInterval(timer);
          setMomoSession((prev) => (prev ? { ...prev, ...result.data } : prev));
        }
      } catch (error) {
        if (error?.sessionExpired) clearInterval(timer);
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [momoModalOpen, momoSession, submitOrder, setMomoSession, momoFinalizeLockRef]);
}
