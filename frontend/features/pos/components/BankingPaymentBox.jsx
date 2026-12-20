'use client';

import { Alert, Button, Input, Radio, theme } from 'antd';

// Phương thức Ngân hàng: chọn QR Sandbox hoặc VietQR thật (kèm form cấu hình tài khoản).
export default function BankingPaymentBox({
  bankingMode,
  onBankingModeChange,
  vietqr,
  totalAmount,
  paymentRef,
}) {
  const { token } = theme.useToken();
  const {
    vietqrConfig,
    showVietqrForm,
    toggleVietqrForm,
    failedVietqrUrl,
    setFailedVietqrUrl,
    handleSaveVietqrConfig,
  } = vietqr;

  const vietqrImageUrl = `https://img.vietqr.io/image/${vietqrConfig.bank}-${vietqrConfig.account}-compact2.png?amount=${totalAmount}&addInfo=${encodeURIComponent(
    paymentRef
  )}&accountName=${encodeURIComponent(vietqrConfig.name || '')}`;
  // Ảnh lỗi chỉ ẩn đúng URL đó; đổi số tiền / tài khoản thì thử tải lại.
  const vietqrImgError = failedVietqrUrl === vietqrImageUrl;

  return (
    <div
      style={{
        textAlign: 'center',
        marginBottom: '10px',
        padding: '10px',
        backgroundColor: token.colorFillAlter,
        borderRadius: '8px',
        border: `1px solid ${token.colorBorderSecondary}`,
      }}
    >
      <div style={{ marginBottom: 8 }}>
        <Radio.Group
          size="small"
          value={bankingMode}
          onChange={(e) => onBankingModeChange(e.target.value)}
        >
          <Radio.Button value="SANDBOX">QR Sandbox (Quét ĐT giả lập)</Radio.Button>
          <Radio.Button value="VIETQR">VietQR thật (NAPAS 247)</Radio.Button>
        </Radio.Group>
      </div>

      {bankingMode === 'SANDBOX' ? (
        <div style={{ fontSize: 12, color: token.colorTextSecondary, textAlign: 'left' }}>
          Bấm <strong>Tạo QR Ngân hàng</strong> để tạo mã QR trỏ sang trang chuyển khoản
          mô phỏng. Dùng Camera điện thoại quét QR (cùng Wi-Fi) để demo không mất tiền thật.
        </div>
      ) : (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 6,
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 'bold' }}>
              Quét bằng app Ngân hàng thật:
            </span>
            <Button size="small" type="link" onClick={toggleVietqrForm}>
              {showVietqrForm ? 'Đóng cấu hình' : 'Cấu hình TK'}
            </Button>
          </div>

          {showVietqrForm && (
            <form
              onSubmit={handleSaveVietqrConfig}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                marginBottom: 8,
                textAlign: 'left',
              }}
            >
              <Input
                name="bank"
                size="small"
                defaultValue={vietqrConfig.bank}
                placeholder="Mã ngân hàng (VD: 970436)"
                required
              />
              <Input
                name="account"
                size="small"
                defaultValue={vietqrConfig.account}
                placeholder="Số tài khoản nhận"
                required
              />
              <Input
                name="name"
                size="small"
                defaultValue={vietqrConfig.name}
                placeholder="Tên chủ tài khoản"
              />
              <Button size="small" type="primary" htmlType="submit">
                Lưu cấu hình VietQR
              </Button>
            </form>
          )}

          {vietqrConfig.bank && vietqrConfig.account ? (
            <>
              {!vietqrImgError ? (
                // eslint-disable-next-line @next/next/no-img-element -- ảnh VietQR tải từ dịch vụ ngoài img.vietqr.io
                <img
                  src={vietqrImageUrl}
                  alt="VietQR"
                  onError={() => setFailedVietqrUrl(vietqrImageUrl)}
                  style={{
                    width: '150px',
                    height: 'auto',
                    maxHeight: '150px',
                    objectFit: 'contain',
                  }}
                />
              ) : (
                <Alert
                  type="warning"
                  showIcon
                  title="Không tải được ảnh QR từ img.vietqr.io (kiểm tra mạng hoặc mã ngân hàng/STK)"
                  style={{ marginBottom: 6, textAlign: 'left' }}
                />
              )}
              <p style={{ margin: '4px 0 0', fontSize: '12px', fontWeight: 'bold' }}>
                NH: {vietqrConfig.bank} — STK: {vietqrConfig.account}
                {paymentRef ? ` — Nội dung: ${paymentRef}` : ''}
              </p>
            </>
          ) : (
            <Alert
              type="warning"
              showIcon
              title="Chưa cấu hình VietQR. Bấm 'Cấu hình TK' ở trên hoặc tạo frontend/.env.local"
              style={{ textAlign: 'left' }}
            />
          )}
        </>
      )}
    </div>
  );
}
