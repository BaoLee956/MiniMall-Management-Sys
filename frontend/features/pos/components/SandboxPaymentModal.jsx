'use client';

import { Alert, Button, Modal, Select, theme } from 'antd';
import { formatVnd } from '@/components/ui';

// Màu thương hiệu (bên thứ ba, ngoại lệ của design token): ngân hàng và MoMo.
const brandColor = (method) => (method === 'BANKING' ? '#006837' : '#a50064');

// Modal QR sandbox MoMo / Ngân hàng: QR, chọn host LAN và trạng thái phiên.
export default function SandboxPaymentModal({
  open,
  session: momoSession,
  qrUrl: momoQrUrl,
  selectedHost: selectedQrHost,
  onChangeHost,
  onCancel,
}) {
  const { token } = theme.useToken();
  return (
    <Modal
      title={
        momoSession?.method === 'BANKING'
          ? 'Quét mã QR Ngân hàng (Sandbox)'
          : 'Quét mã QR để thanh toán MoMo (Sandbox)'
      }
      open={open}
      onCancel={onCancel}
      footer={[
        <Button key="cancel" danger onClick={onCancel}>
          Hủy giao dịch
        </Button>,
      ]}
      destroyOnHidden
      width={440}
    >
      {momoSession && (
        <div style={{ textAlign: 'center' }}>
          <p style={{ marginBottom: 8 }}>
            Số tiền:{' '}
            <strong
              style={{
                fontSize: 18,
                color: brandColor(momoSession.method),
              }}
            >
              {formatVnd(momoSession.amount)}
            </strong>
          </p>
          {momoQrUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- mã QR là data URL sinh tại máy
            <img
              src={momoQrUrl}
              alt="QR Sandbox"
              style={{
                width: 220,
                height: 220,
                border: `1px solid ${token.colorBorderSecondary}`,
                borderRadius: 8,
                padding: 6,
              }}
            />
          )}
          <p style={{ margin: '8px 0 4px', fontSize: 13 }}>
            Mã giao dịch: <code>{momoSession.ref}</code>
          </p>
          {momoSession.sandboxUrl && (
            <p style={{ margin: '0 0 8px', fontSize: 11, color: token.colorTextSecondary, wordBreak: 'break-all' }}>
              Link trên QR: <code>{momoSession.sandboxUrl}</code>
            </p>
          )}
          {momoSession.lanIps && momoSession.lanIps.length > 0 && momoSession.status === 'PENDING' && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                marginBottom: 8,
              }}
            >
              <span style={{ fontSize: 12 }}>Host QR (dùng IP LAN cho ĐT):</span>
              <Select
                size="small"
                value={selectedQrHost}
                onChange={onChangeHost}
                style={{ width: 155 }}
              >
                {Array.from(new Set([...momoSession.lanIps, window.location.hostname])).map(
                  (host) => (
                    <Select.Option key={host} value={host}>
                      {host}
                    </Select.Option>
                  )
                )}
              </Select>
            </div>
          )}
          {momoSession.status === 'PENDING' && (
            <Alert
              type="info"
              showIcon
              title="Đang chờ khách quét QR bằng điện thoại (cùng Wi-Fi) hoặc mở link xác nhận..."
              style={{ margin: '10px 0', textAlign: 'left' }}
            />
          )}
          {momoSession.status === 'CANCELLED' && (
            <Alert
              type="error"
              showIcon
              title="Khách đã từ chối giao dịch này."
              style={{ margin: '10px 0', textAlign: 'left' }}
            />
          )}
          {momoSession.status === 'EXPIRED' && (
            <Alert
              type="warning"
              showIcon
              title="Giao dịch đã hết hạn, vui lòng hủy và tạo mã mới."
              style={{ margin: '10px 0', textAlign: 'left' }}
            />
          )}
          {momoSession.sandboxUrl && momoSession.status === 'PENDING' && (
            <Button
              type="primary"
              block
              onClick={() => window.open(momoSession.sandboxUrl, '_blank', 'noopener,noreferrer')}
              style={{
                background: brandColor(momoSession.method),
                borderColor: brandColor(momoSession.method),
                marginTop: 6,
              }}
            >
              Mở trang Thanh toán Sandbox trên trình duyệt này
            </Button>
          )}
        </div>
      )}
    </Modal>
  );
}
