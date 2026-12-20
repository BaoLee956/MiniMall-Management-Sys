'use client';

import React from 'react';

const ReceiptTemplate = React.forwardRef(({ orderData }, ref) => {
  const items = orderData ? orderData.items : [];
  const totalAmount = orderData ? orderData.totalAmount : 0;
  const date = orderData ? orderData.date : '';
  const orderId = orderData ? orderData.orderId : '';
  const cashierName = orderData ? orderData.cashierName : '';
  const paymentRef = orderData ? orderData.paymentRef : '';
  const paymentMethod = orderData ? orderData.paymentMethod : '';
  const amountReceived = orderData ? orderData.amountReceived : null;
  const changeAmount = orderData ? orderData.changeAmount : null;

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
        {paymentMethod && (
          <p style={{ margin: '0 0 2px', fontSize: '11px' }}>
            Thanh toán: {paymentMethod}
          </p>
        )}
        {paymentRef && (
          <p style={{ margin: '0 0 2px', fontSize: '11px' }}>
            Mã tham chiếu: {paymentRef}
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
          margin: '10px 0 6px',
        }}
      >
        <span>Tổng tiền:</span>
        <span>{Number(totalAmount || 0).toLocaleString('vi-VN')} đ</span>
      </div>

      {amountReceived !== null && amountReceived !== undefined && (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12px',
              marginBottom: '4px',
            }}
          >
            <span>Khách đưa:</span>
            <span>{Number(amountReceived).toLocaleString('vi-VN')} đ</span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '12px',
              fontWeight: 'bold',
              marginBottom: '6px',
            }}
          >
            <span>Tiền thối:</span>
            <span>{Number(changeAmount || 0).toLocaleString('vi-VN')} đ</span>
          </div>
        </>
      )}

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

export default ReceiptTemplate;
