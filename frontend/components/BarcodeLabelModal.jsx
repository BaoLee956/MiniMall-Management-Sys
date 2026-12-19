'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Modal, Button } from 'antd';
import JsBarcode from 'jsbarcode';
import { useReactToPrint } from 'react-to-print';

export default function BarcodeLabelModal({ product, onClose }) {
  const printRef = useRef(null);
  const [barcodeDataUrl, setBarcodeDataUrl] = useState('');
  const [renderError, setRenderError] = useState('');

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: product ? `Tem_${product.barcode}` : 'Tem_Ma_Vach',
  });

  useEffect(() => {
    if (!product) {
      setBarcodeDataUrl('');
      setRenderError('');
      return;
    }

    const code = String(product.barcode || '').trim();
    if (!code) {
      setBarcodeDataUrl('');
      setRenderError('Sản phẩm chưa có mã vạch');
      return;
    }

    const drawToCanvas = (format) => {
      const canvas = document.createElement('canvas');
      JsBarcode(canvas, code, {
        format,
        width: 2,
        height: 68,
        displayValue: true,
        fontSize: 15,
        margin: 12,
        background: '#ffffff',
        lineColor: '#000000',
      });
      return canvas.toDataURL('image/png');
    };

    const primaryFormat = /^\d{13}$/.test(code) ? 'EAN13' : 'CODE128';
    try {
      setBarcodeDataUrl(drawToCanvas(primaryFormat));
      setRenderError('');
    } catch {
      try {
        setBarcodeDataUrl(drawToCanvas('CODE128'));
        setRenderError('');
      } catch {
        setBarcodeDataUrl('');
        setRenderError(`Không thể tạo hình mã vạch cho mã "${code}"`);
      }
    }
  }, [product]);

  return (
    <Modal
      title="Tem mã vạch sản phẩm"
      open={Boolean(product)}
      onCancel={onClose}
      footer={[
        <Button key="close" onClick={onClose}>
          Đóng
        </Button>,
        <Button key="print" type="primary" disabled={!barcodeDataUrl} onClick={handlePrint}>
          In tem mã vạch
        </Button>,
      ]}
      destroyOnHidden
      width={380}
    >
      {product && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0' }}>
          <div
            ref={printRef}
            style={{
              width: '64mm',
              padding: '12px',
              border: '1px dashed #d9d9d9',
              background: '#fff',
              textAlign: 'center',
              borderRadius: 6,
            }}
          >
            <div style={{ fontSize: 11, color: '#666', fontWeight: 600 }}>MINIPOS STORE</div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                margin: '2px 0',
                color: '#111',
                wordBreak: 'break-word',
              }}
            >
              {product.name}
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#cf1322', marginBottom: 6 }}>
              {Number(product.retailPrice || 0).toLocaleString('vi-VN')} đ
            </div>
            {barcodeDataUrl ? (
              <img
                src={barcodeDataUrl}
                alt={product.barcode}
                style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }}
              />
            ) : (
              <div style={{ color: '#cf1322', fontSize: 12, padding: 12 }}>
                {renderError || 'Đang tạo mã vạch...'}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
