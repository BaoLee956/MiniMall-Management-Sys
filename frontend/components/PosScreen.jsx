'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useReactToPrint } from 'react-to-print';
import { Radio, message } from 'antd';

const API_BASE = 'http://127.0.0.1:5000/api';
const CART_STORAGE_KEY = 'minipos_cart';

const generateIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const ReceiptTemplate = React.forwardRef(({ orderData }, ref) => {
  const items = orderData ? orderData.items : [];
  const totalAmount = orderData ? orderData.totalAmount : 0;
  const date = orderData ? orderData.date : '';
  const orderId = orderData ? orderData.orderId : '';
  const cashierName = orderData ? orderData.cashierName : '';

  return (
    <div
      ref={ref}
      style={{
        width: '72mm',
        padding: '12px',
        fontFamily: 'Arial, Helvetica, sans-serif',
        color: '#000',
        backgroundColor: '#fff',
        fontSize: '12px',
        lineHeight: '1.4',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: '10px' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: '17px', fontWeight: 'bold' }}>
          MINIPOS STORE
        </h3>
        {orderId && (
          <p style={{ margin: '0 0 2px', fontSize: '11px' }}>
            Mã đơn: {orderId}
          </p>
        )}
        {cashierName && (
          <p style={{ margin: '0 0 2px', fontSize: '11px' }}>
            Thu ngân: {cashierName}
          </p>
        )}
        <p style={{ margin: 0, fontSize: '11px' }}>
          Thời gian in: {date || new Date().toLocaleString('vi-VN')}
        </p>
      </div>

      <div style={{ borderBottom: '1px dashed #000', marginBottom: '8px' }}></div>

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #000' }}>
            <th style={{ textAlign: 'left', paddingBottom: '4px' }}>Tên món</th>
            <th style={{ textAlign: 'center', paddingBottom: '4px' }}>SL</th>
            <th style={{ textAlign: 'right', paddingBottom: '4px' }}>Giá</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => (
            <tr key={item.productId || idx} style={{ borderBottom: '1px dotted #ccc' }}>
              <td style={{ padding: '4px 0', maxWidth: '125px', wordBreak: 'break-word' }}>
                {item.name}
              </td>
              <td style={{ textAlign: 'center', padding: '4px 0' }}>
                {item.quantity}
              </td>
              <td style={{ textAlign: 'right', padding: '4px 0' }}>
                {Number(item.subTotal || 0).toLocaleString('vi-VN')} đ
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ borderBottom: '1px dashed #000', margin: '8px 0' }}></div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '15px',
          fontWeight: 'bold',
          margin: '10px 0',
        }}
      >
        <span>Tổng tiền:</span>
        <span>{Number(totalAmount || 0).toLocaleString('vi-VN')} đ</span>
      </div>

      <div style={{ borderBottom: '1px dashed #000', margin: '8px 0' }}></div>

      <div style={{ textAlign: 'center', marginTop: '10px', fontSize: '12px' }}>
        <p style={{ margin: 0, fontWeight: 'bold' }}>
          Cảm ơn quý khách
        </p>
      </div>
    </div>
  );
});

ReceiptTemplate.displayName = 'ReceiptTemplate';

export default function PosScreen({ onUnauthorized }) {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [lastOrderData, setLastOrderData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const componentRef = useRef(null);
  const [messageApi, contextHolder] = message.useMessage();

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: 'Hoa_Don_MINIPOS',
  });

  const handlePrintReceipt = () => {
    if (lastOrderData) {
      handlePrint();
    }
  };

  useEffect(() => {
    try {
      const savedCart = sessionStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) {
          setCart(parsed);
        }
      }
    } catch {
      sessionStorage.removeItem(CART_STORAGE_KEY);
    } finally {
      setCartHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart, cartHydrated]);

  const fetchProducts = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/products?includeStock=true`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (result.success) {
        setProducts(result.data);
      }
    } catch (error) {
      console.error('Lỗi khi tải sản phẩm:', error);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleAddToCart = (product) => {
    const stock = Number(product.stock ?? 0);
    if (stock <= 0) {
      messageApi.warning('Sản phẩm đã hết hàng');
      return;
    }

    const existingItem = cart.find((item) => item._id === product._id);
    if (existingItem && existingItem.quantity >= stock) {
      messageApi.warning(`Chỉ còn ${stock}`);
      return;
    }

    setCart((prevCart) => {
      const current = prevCart.find((item) => item._id === product._id);
      if (current) {
        if (current.quantity >= stock) {
          return prevCart;
        }
        return prevCart.map((item) =>
          item._id === product._id
            ? { ...item, quantity: item.quantity + 1, stock }
            : item
        );
      }
      return [...prevCart, { ...product, stock, quantity: 1 }];
    });
    setIdempotencyKey('');
  };

  const handleUpdateQuantity = (productId, amount) => {
    if (amount > 0) {
      const cartItem = cart.find((item) => item._id === productId);
      const productInList = products.find((p) => p._id === productId);
      const availableStock = Number(productInList?.stock ?? cartItem?.stock ?? 0);
      if (cartItem && cartItem.quantity + amount > availableStock) {
        messageApi.warning(`Chỉ còn ${availableStock}`);
        return;
      }
    }

    setCart((prevCart) => {
      return prevCart
        .map((item) => {
          if (item._id === productId) {
            return { ...item, quantity: item.quantity + amount };
          }
          return item;
        })
        .filter((item) => item.quantity > 0);
    });
    setIdempotencyKey('');
  };

  const totalAmount = cart.reduce((sum, item) => sum + item.retailPrice * item.quantity, 0);

  const handleCheckout = async () => {
    if (submitting) return;
    if (cart.length === 0) {
      alert('Giỏ hàng đang trống!');
      return;
    }

    const activeKey = idempotencyKey || generateIdempotencyKey();
    if (!idempotencyKey) {
      setIdempotencyKey(activeKey);
    }

    const orderPayload = {
      paymentMethod,
      idempotencyKey: activeKey,
      items: cart.map((item) => ({
        productId: item._id,
        quantity: item.quantity,
      })),
    };

    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(orderPayload),
      });

      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const result = await response.json();

      if ((response.status === 201 || response.ok) && result.success) {
        const serverOrder = result.data?.order;
        const serverDetails = result.data?.details || [];

        setLastOrderData({
          orderId: serverOrder?._id || '',
          cashierName: serverOrder?.cashierId?.username || '',
          totalAmount: serverOrder?.totalAmount ?? totalAmount,
          date: serverOrder?.createdAt
            ? new Date(serverOrder.createdAt).toLocaleString('vi-VN')
            : new Date().toLocaleString('vi-VN'),
          paymentMethod: serverOrder?.paymentMethod || paymentMethod,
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
        setCart([]);
        setIdempotencyKey('');
        sessionStorage.removeItem(CART_STORAGE_KEY);
        fetchProducts();
        alert('Thanh toán thành công');
      } else {
        alert(`Lỗi thanh toán: ${result.message}`);
      }
    } catch (error) {
      console.error('Lỗi kết nối máy chủ:', error);
      alert('Lỗi kết nối máy chủ!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', fontFamily: 'sans-serif' }}>
      {contextHolder}
      <div style={{ flex: 6, padding: '20px', backgroundColor: '#f0f2f5', overflowY: 'auto' }}>
        <h2>Màn hình Thu ngân (POS)</h2>
        <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
          {products.length === 0 ? <p>Đang tải dữ liệu sản phẩm...</p> : null}
          {products.map((product) => {
            const stock = Number(product.stock ?? 0);
            const isOutOfStock = stock <= 0;
            return (
              <div
                key={product._id}
                onClick={() => {
                  if (!isOutOfStock) {
                    handleAddToCart(product);
                  }
                }}
                style={{
                  backgroundColor: 'white',
                  padding: '15px',
                  borderRadius: '8px',
                  cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                  textAlign: 'center',
                  width: '150px',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                  opacity: isOutOfStock ? 0.5 : 1,
                }}
              >
                <img
                  src={
                    product.imageUrl ||
                    `https://placehold.co/100x100?text=${encodeURIComponent(
                      product.name.substring(0, 3)
                    )}`
                  }
                  alt={product.name}
                  style={{ width: '100px', height: '100px', objectFit: 'cover' }}
                />
                <h4 style={{ margin: '10px 0 5px', fontSize: '14px' }}>{product.name}</h4>
                <p style={{ margin: '0 0 4px', color: '#ff4d4f', fontWeight: 'bold' }}>
                  {product.retailPrice.toLocaleString('vi-VN')} đ
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: '12px',
                    fontWeight: 'bold',
                    color: isOutOfStock ? '#cf1322' : '#52c41a',
                  }}
                >
                  {isOutOfStock ? 'Hết hàng' : `Tồn: ${stock}`}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          flex: 4,
          padding: '20px',
          borderLeft: '1px solid #ddd',
          backgroundColor: 'white',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <h2>Giỏ hàng thanh toán</h2>

        <div style={{ flex: 1, overflowY: 'auto' }}>
          {cart.length === 0 ? (
            <p>Chưa có sản phẩm nào được chọn.</p>
          ) : (
            cart.map((item) => (
              <div
                key={item._id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '15px',
                  borderBottom: '1px dashed #ccc',
                  paddingBottom: '10px',
                }}
              >
                <div style={{ flex: 1 }}>
                  <h4 style={{ margin: '0 0 5px' }}>{item.name}</h4>
                  <p style={{ margin: 0, color: '#888' }}>
                    {item.retailPrice.toLocaleString('vi-VN')} đ
                  </p>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginRight: '15px',
                  }}
                >
                  <button
                    onClick={() => handleUpdateQuantity(item._id, -1)}
                    style={{ padding: '5px 10px', cursor: 'pointer' }}
                  >
                    -
                  </button>
                  <span
                    style={{
                      fontWeight: 'bold',
                      width: '20px',
                      textAlign: 'center',
                    }}
                  >
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => handleUpdateQuantity(item._id, 1)}
                    style={{ padding: '5px 10px', cursor: 'pointer' }}
                  >
                    +
                  </button>
                </div>
                <div
                  style={{
                    fontWeight: 'bold',
                    minWidth: '80px',
                    textAlign: 'right',
                  }}
                >
                  {(item.retailPrice * item.quantity).toLocaleString('vi-VN')} đ
                </div>
              </div>
            ))
          )}
        </div>

        <div
          style={{
            borderTop: '2px solid #333',
            paddingTop: '20px',
            marginTop: '20px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '20px',
              fontWeight: 'bold',
              marginBottom: '15px',
            }}
          >
            <span>Tổng tiền:</span>
            <span style={{ color: '#ff4d4f' }}>
              {totalAmount.toLocaleString('vi-VN')} đ
            </span>
          </div>

          <div style={{ marginBottom: '15px' }}>
            <div style={{ fontWeight: 'bold', marginBottom: '8px', fontSize: '14px' }}>
              Phương thức thanh toán:
            </div>
            <Radio.Group
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
            >
              <Radio value="CASH">Tiền mặt</Radio>
              <Radio value="BANKING">Ngân hàng</Radio>
              <Radio value="MOMO">Ví Momo</Radio>
            </Radio.Group>
          </div>

          {paymentMethod === 'BANKING' && (
            <div
              style={{
                textAlign: 'center',
                marginBottom: '15px',
                padding: '10px',
                backgroundColor: '#fafafa',
                borderRadius: '8px',
                border: '1px solid #eee',
              }}
            >
              <p style={{ margin: '0 0 8px', fontSize: '13px', fontWeight: 'bold' }}>
                Quét mã VietQR để thanh toán:
              </p>
              <img
                src={`https://img.vietqr.io/image/970436-123456789-compact2.png?amount=${totalAmount}&addInfo=ThanhToanDonHang`}
                alt="VietQR"
                style={{ width: '180px', height: 'auto', maxHeight: '180px', objectFit: 'contain' }}
              />
            </div>
          )}

          {paymentMethod === 'MOMO' && (
            <div
              style={{
                textAlign: 'center',
                marginBottom: '15px',
                padding: '10px',
                backgroundColor: '#fafafa',
                borderRadius: '8px',
                border: '1px solid #eee',
              }}
            >
              <p style={{ margin: '0 0 8px', fontSize: '13px', fontWeight: 'bold' }}>
                Quét mã Ví Momo để thanh toán:
              </p>
              <img
                src="https://placehold.co/180x180?text=MOMO+QR"
                alt="Momo QR"
                style={{ width: '160px', height: '160px', objectFit: 'contain' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={handleCheckout}
              disabled={submitting}
              style={{
                flex: 1,
                padding: '14px',
                backgroundColor: submitting ? '#95de64' : '#52c41a',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: submitting ? 'wait' : 'pointer',
              }}
            >
              {submitting ? 'Đang xử lý...' : 'Thanh Toán'}
            </button>
            <button
              onClick={handlePrintReceipt}
              disabled={!lastOrderData}
              style={{
                flex: 1,
                padding: '14px',
                backgroundColor: lastOrderData ? '#8c8c8c' : '#d9d9d9',
                color: lastOrderData ? 'white' : '#8c8c8c',
                border: 'none',
                borderRadius: '5px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: lastOrderData ? 'pointer' : 'not-allowed',
              }}
            >
              In Hóa Đơn
            </button>
          </div>
        </div>
      </div>

      <div style={{ display: 'none' }}>
        <ReceiptTemplate ref={componentRef} orderData={lastOrderData} />
      </div>
    </div>
  );
}
