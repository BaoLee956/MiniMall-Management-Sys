'use client';

import { Button, theme } from 'antd';
import { EmptyState, MoneyText } from '@/components/ui';

// Cột phải, phần trên: tiêu đề giỏ, "Xóa hết" và danh sách món.
export default function CartPanel({ cart, onUpdateQuantity, onRemoveItem, onClear, isStacked }) {
  const { token } = theme.useToken();
  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
          paddingBottom: 8,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        }}
      >
        <h3 style={{ margin: 0, fontSize: 17 }}>Giỏ hàng thanh toán ({cart.length} món)</h3>
        {cart.length > 0 && (
          <Button
            size="small"
            danger
            type="text"
            onClick={onClear}
          >
            Xóa hết
          </Button>
        )}
      </div>

      <div style={{ flex: isStacked ? 'none' : 1, overflowY: isStacked ? 'visible' : 'auto', paddingRight: 4, maxHeight: isStacked ? 320 : 'none' }}>
        {cart.length === 0 ? (
          <EmptyState
            description="Quét mã vạch hoặc chọn sản phẩm bên trái để thêm vào giỏ."
            style={{ marginTop: 32 }}
          />
        ) : (
          cart.map((item) => (
            <div
              key={item._id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '10px',
                borderBottom: `1px dashed ${token.colorBorderSecondary}`,
                paddingBottom: '8px',
                gap: 8,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14, wordBreak: 'break-word' }}>
                  {item.name}
                </div>
                <MoneyText value={item.retailPrice} tone="muted" style={{ display: 'block', fontSize: 12 }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Button size="small" onClick={() => onUpdateQuantity(item._id, -1)}>
                  -
                </Button>
                <span style={{ fontWeight: 'bold', minWidth: 22, textAlign: 'center' }}>
                  {item.quantity}
                </span>
                <Button size="small" onClick={() => onUpdateQuantity(item._id, 1)}>
                  +
                </Button>
              </div>
              <MoneyText
                value={item.retailPrice * item.quantity}
                strong
                style={{ minWidth: 82, textAlign: 'right' }}
              />
              <Button
                size="small"
                type="text"
                danger
                onClick={() => onRemoveItem(item._id)}
              >
                ×
              </Button>
            </div>
          ))
        )}
      </div>
    </>
  );
}
