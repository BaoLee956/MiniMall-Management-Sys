'use client';

import { Button, Radio, theme } from 'antd';
import { MoneyText } from '@/components/ui';
import { colors } from '@/theme/theme';
import CashPaymentBox from '@/features/pos/components/CashPaymentBox';
import BankingPaymentBox from '@/features/pos/components/BankingPaymentBox';

// Cột phải, phần dưới: tổng tiền, phương thức thanh toán, nút Thanh toán / In hóa đơn.
export default function PaymentPanel({
  cartCount,
  totalAmount,
  checkout,
  vietqr,
  checkoutLoading,
  onPrintReceipt,
  canPrint,
}) {
  const {
    paymentMethod,
    setPaymentMethod,
    bankingMode,
    setBankingMode,
    amountReceived,
    setAmountReceived,
    paymentRef,
    numericAmountReceived,
    hasEnteredCash,
    isCashInsufficient,
    changeAmount,
    handleCheckout,
  } = checkout;
  const { token } = theme.useToken();
  const canCheckout = cartCount > 0 && !isCashInsufficient;

  return (
    <div
      style={{
        borderTop: `2px solid ${token.colorText}`,
        paddingTop: '12px',
        marginTop: '10px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '20px',
          fontWeight: 'bold',
          marginBottom: '10px',
        }}
      >
        <span>Tổng tiền:</span>
        <MoneyText value={totalAmount} tone="error" />
      </div>

      <div style={{ marginBottom: '10px' }}>
        <div style={{ fontWeight: 600, marginBottom: '6px', fontSize: '13px' }}>
          Phương thức thanh toán:
        </div>
        <Radio.Group
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value)}
        >
          <Radio value="CASH">Tiền mặt</Radio>
          <Radio value="BANKING">Ngân hàng (VietQR)</Radio>
          <Radio value="MOMO">Ví MoMo (Sandbox)</Radio>
        </Radio.Group>
      </div>

      {paymentMethod === 'CASH' && (
        <CashPaymentBox
          totalAmount={totalAmount}
          amountReceived={amountReceived}
          onAmountReceivedChange={setAmountReceived}
          hasEnteredCash={hasEnteredCash}
          numericAmountReceived={numericAmountReceived}
          changeAmount={changeAmount}
        />
      )}

      {paymentMethod === 'BANKING' && (
        <BankingPaymentBox
          bankingMode={bankingMode}
          onBankingModeChange={setBankingMode}
          vietqr={vietqr}
          totalAmount={totalAmount}
          paymentRef={paymentRef}
        />
      )}

      {paymentMethod === 'MOMO' && (
        <div
          style={{
            marginBottom: '10px',
            padding: '10px 12px',
            // Màu thương hiệu MoMo (bên thứ ba, ngoại lệ của design token).
            backgroundColor: '#fff0f6',
            borderRadius: '8px',
            border: '1px dashed #eb2f96',
            fontSize: 12,
          }}
        >
          <div style={{ fontWeight: 700, color: '#a50064', marginBottom: 4 }}>
            Thanh toán Ví MoMo Sandbox (Tạo QR thực tế)
          </div>
          <div style={{ color: token.colorTextSecondary }}>
            Bấm <strong>Thanh Toán</strong> để tạo mã QR trỏ sang trang mô phỏng ví MoMo.
            Đơn hàng sẽ tự hoàn tất ngay khi khách xác nhận trả tiền trên trang sandbox.
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '10px' }}>
        <Button
          type="primary"
          size="large"
          onClick={handleCheckout}
          loading={checkoutLoading}
          disabled={cartCount === 0 || isCashInsufficient}
          style={{
            flex: 1,
            height: 46,
            backgroundColor: canCheckout ? colors.success : undefined,
            borderColor: canCheckout ? colors.success : undefined,
            fontWeight: 'bold',
          }}
        >
          {paymentMethod === 'MOMO'
            ? 'Tạo QR MoMo'
            : paymentMethod === 'BANKING' && bankingMode === 'SANDBOX'
            ? 'Tạo QR Ngân hàng'
            : 'Thanh Toán'}
        </Button>
        <Button
          size="large"
          onClick={onPrintReceipt}
          disabled={!canPrint}
          style={{ flex: 1, height: 46, fontWeight: 'bold' }}
        >
          In Hóa Đơn
        </Button>
      </div>
    </div>
  );
}
