'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Card, Input, Button, Tag, Alert, Spin, Typography } from 'antd';
import { apiRequest } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';

// Trang mở từ điện thoại khách: không đăng nhập (auth: false).
const sandboxRequest = (ref, action = '', options = {}) =>
  apiRequest(`/payments/sandbox/${encodeURIComponent(ref)}${action}`, { ...options, auth: false });

// Mất mạng thì dùng thông báo riêng của trang, còn lại dùng thông báo từ máy chủ.
const errorText = (error, fallback, networkText) =>
  error?.status === 0 ? networkText : error?.message || fallback;

const { Title, Text } = Typography;

function MomoSandboxContent() {
  const searchParams = useSearchParams();
  const ref = searchParams.get('ref') || '';
  const [submitting, setSubmitting] = useState(false);
  const [otp, setOtp] = useState('123456');
  const [actionFeedback, setFeedback] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const {
    data: session,
    loading,
    error: loadError,
    reload: loadSession,
    setData: setSession,
  } = useAsync(
    async (signal) => {
      const result = await sandboxRequest(ref, '', { signal });
      // Tải lại thành công thì bỏ thông báo cũ, giao diện hiển thị theo trạng thái mới.
      setFeedback(null);
      return result.data;
    },
    [ref],
    { enabled: Boolean(ref), initialData: null }
  );

  let feedback = actionFeedback;
  if (!ref) {
    feedback = { type: 'error', text: 'Thiếu mã giao dịch (?ref=...)' };
  } else if (!feedback && loadError) {
    feedback = {
      type: 'error',
      text: errorText(loadError, 'Không tìm thấy giao dịch', 'Không thể kết nối tới máy chủ MiniPOS'),
    };
  }

  useEffect(() => {
    if (!session?.expiresAt) return;
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [session?.expiresAt]);

  const handlePay = async (simulateMode) => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const result = await sandboxRequest(ref, '/pay', {
        method: 'POST',
        body: { otp, ...(simulateMode ? { simulate: simulateMode } : {}) },
      });
      setSession((prev) => ({
        ...prev,
        status: result.data.status,
        paidAt: result.data.paidAt,
        transId: result.data.transId,
      }));
      setFeedback({
        type: 'success',
        text: 'Thanh toán thành công! Quầy thu ngân đang tự động hoàn tất đơn.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: errorText(error, 'Thanh toán thất bại', 'Lỗi kết nối máy chủ khi thanh toán'),
      });
      // Giao dịch đã đổi trạng thái (hết hạn, bị hủy, đã trả) thì tải lại để hiển thị đúng.
      if (error?.status && /hết hạn|hủy|trước đó/i.test(error.message)) {
        loadSession();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      await sandboxRequest(ref, '/decline', { method: 'POST' });
      setSession((prev) => ({ ...prev, status: 'CANCELLED' }));
      setFeedback({ type: 'warning', text: 'Bạn đã từ chối giao dịch này.' });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: errorText(error, 'Không thể từ chối giao dịch', 'Lỗi kết nối máy chủ'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const isBanking = session?.method === 'BANKING';
  const primaryColor = isBanking ? '#006837' : '#a50064';
  const secondaryColor = isBanking ? '#0f9d58' : '#d82d8b';

  const statusTag = (status) => {
    if (status === 'PAID' || status === 'CONSUMED') return <Tag color="green">ĐÃ THANH TOÁN</Tag>;
    if (status === 'CANCELLED') return <Tag color="red">ĐÃ HỦY</Tag>;
    if (status === 'EXPIRED') return <Tag color="default">HẾT HẠN</Tag>;
    return <Tag color={isBanking ? 'green' : 'magenta'}>CHỜ THANH TOÁN</Tag>;
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: `linear-gradient(160deg, ${primaryColor} 0%, ${secondaryColor} 50%, #f5f5f5 50%)`,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 420,
          borderRadius: 16,
          boxShadow: '0 12px 32px rgba(0,0,0,0.18)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div
            style={{
              display: 'inline-block',
              padding: '6px 14px',
              borderRadius: 20,
              background: primaryColor,
              color: '#fff',
              fontWeight: 700,
              fontSize: 13,
              marginBottom: 8,
            }}
          >
            {isBanking ? 'VietQR / Banking Sandbox' : 'MoMo Payment Sandbox'}
          </div>
          <Title level={4} style={{ margin: '4px 0' }}>
            {isBanking
              ? 'Cổng chuyển khoản Ngân hàng (Mô phỏng)'
              : 'Cổng thanh toán ví điện tử (Mô phỏng)'}
          </Title>
          {session && statusTag(session.status)}
        </div>

        {loading && (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <Spin size="large" />
          </div>
        )}

        {!loading && feedback && (
          <Alert
            type={feedback.type}
            showIcon
            message={feedback.text}
            style={{ marginBottom: 16 }}
          />
        )}

        {!loading && session && (
          <div>
            <div
              style={{
                background: '#fafafa',
                border: '1px solid #f0f0f0',
                borderRadius: 10,
                padding: 14,
                marginBottom: 16,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Đơn vị nhận:</Text>
                <Text strong>{session.merchant}</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Hình thức:</Text>
                <Text strong>{isBanking ? 'Chuyển khoản nhanh 24/7' : 'Ví điện tử MoMo'}</Text>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Mã giao dịch:</Text>
                <code>{session.ref}</code>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text type="secondary">Số tiền thanh toán:</Text>
                <Text strong style={{ fontSize: 18, color: primaryColor }}>
                  {Number(session.amount || 0).toLocaleString('vi-VN')} đ
                </Text>
              </div>
              {session.status === 'PENDING' && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Text type="secondary">Hiệu lực còn:</Text>
                  <Text strong style={{ color: secondsLeft <= 30 ? '#cf1322' : '#333' }}>
                    {formatTimer(secondsLeft)}
                  </Text>
                </div>
              )}
              {session.transId && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                  <Text type="secondary">Mã chuẩn chi:</Text>
                  <code>{session.transId}</code>
                </div>
              )}
            </div>

            {session.status === 'PENDING' && secondsLeft > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
                    Nhập mã OTP SmartBanking (OTP test: <code>123456</code>):
                  </div>
                  <Input
                    size="large"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Nhập OTP 6 chữ số (123456)"
                    maxLength={6}
                  />
                </div>

                <Button
                  type="primary"
                  size="large"
                  block
                  loading={submitting}
                  onClick={() => handlePay()}
                  style={{ background: primaryColor, borderColor: primaryColor, fontWeight: 700 }}
                >
                  {isBanking
                    ? `Xác nhận chuyển khoản ${Number(session.amount || 0).toLocaleString('vi-VN')} đ`
                    : `Xác nhận thanh toán ${Number(session.amount || 0).toLocaleString('vi-VN')} đ`}
                </Button>

                <div style={{ display: 'flex', gap: 8 }}>
                  <Button
                    block
                    disabled={submitting}
                    onClick={() => handlePay('INSUFFICIENT_BALANCE')}
                  >
                    Thử số dư không đủ
                  </Button>
                  <Button block danger disabled={submitting} onClick={handleDecline}>
                    Từ chối / Hủy
                  </Button>
                </div>
              </div>
            )}

            {(session.status === 'PAID' || session.status === 'CONSUMED') && (
              <div style={{ textAlign: 'center', color: '#389e0d', fontWeight: 600 }}>
                Giao dịch đã hoàn tất. Bạn có thể đóng trang này.
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

export default function MomoSandboxPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 40, textAlign: 'center' }}>
          <Spin size="large" />
        </div>
      }
    >
      <MomoSandboxContent />
    </Suspense>
  );
}
