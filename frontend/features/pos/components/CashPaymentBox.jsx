'use client';

import { Button, InputNumber, theme } from 'antd';
import { formatVnd } from '@/components/ui';
import { colors } from '@/theme/theme';

// Ô nhập tiền khách đưa, các mệnh giá nhanh và tiền thối (phương thức Tiền mặt).
export default function CashPaymentBox({
  totalAmount,
  amountReceived,
  onAmountReceivedChange,
  hasEnteredCash,
  numericAmountReceived,
  changeAmount,
}) {
  const { token } = theme.useToken();
  const isShort = hasEnteredCash && numericAmountReceived < totalAmount;
  return (
    <div
      style={{
        marginBottom: '10px',
        padding: '10px',
        backgroundColor: token.colorFillAlter,
        borderRadius: '8px',
        border: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: '6px', fontSize: '13px' }}>
        Khách đưa:
      </div>
      <InputNumber
        style={{ width: '100%', marginBottom: '8px' }}
        min={0}
        value={amountReceived}
        onChange={(val) => onAmountReceivedChange(val)}
        placeholder="Nhập số tiền khách đưa (VNĐ)"
        formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
        parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
      />
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
        <Button size="small" onClick={() => onAmountReceivedChange(totalAmount)}>
          Đủ tiền
        </Button>
        {[50000, 100000, 200000, 500000].map((val) => (
          <Button key={val} size="small" onClick={() => onAmountReceivedChange(val)}>
            {val.toLocaleString('vi-VN')}
          </Button>
        ))}
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '14px',
          fontWeight: 'bold',
        }}
      >
        <span>Tiền thối:</span>
        <span style={{ color: isShort ? colors.error : token.colorInfo }}>
          {isShort ? `Thiếu ${formatVnd(totalAmount - numericAmountReceived)}` : formatVnd(changeAmount)}
        </span>
      </div>
    </div>
  );
}
