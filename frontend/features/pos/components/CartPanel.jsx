'use client';

import { Button } from 'antd';

// Cột phải, phần trên: tiêu đề giỏ, "Xóa hết" và danh sách món.
export default function CartPanel({ cart, onUpdateQuantity, onRemoveItem, onClear, isStacked }) {
  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 10,
          paddingBottom: 8,
          borderBottom: '1px solid #f0f0f0',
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
          <div style={{ color: '#999', textAlign: 'center', marginTop: 40 }}>
            Quét mã vạch hoặc chọn sản phẩm bên trái để thêm vào giỏ.
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item._id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '10px',
                borderBottom: '1px dashed #e8e8e8',
                paddingBottom: '8px',
                gap: 8,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14, wordBreak: 'break-word' }}>
                  {item.name}
                </div>
                <div style={{ fontSize: 12, color: '#888' }}>
                  {item.retailPrice.toLocaleString('vi-VN')} đ
                </div>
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
              <div style={{ fontWeight: 'bold', minWidth: 82, textAlign: 'right' }}>
                {(item.retailPrice * item.quantity).toLocaleString('vi-VN')} đ
              </div>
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
