'use client';

import React, { useMemo, useRef } from 'react';
import { Modal, Button } from 'antd';
import JsBarcode from 'jsbarcode';
import { useReactToPrint } from 'react-to-print';
import { MoneyText } from '@/components/ui';
import { colors } from '@/theme/theme';

const drawToCanvas = (code, format) => {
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

// Vẽ mã vạch thành ảnh PNG: mã 13 số dùng EAN-13, còn lại (hoặc EAN-13 lỗi checksum) dùng CODE128.
const renderBarcode = (product) => {
  if (!product) return { barcodeDataUrl: '', renderError: '' };
  const code = String(product.barcode || '').trim();
  if (!code) return { barcodeDataUrl: '', renderError: 'Sản phẩm chưa có mã vạch' };

  const formats = /^\d{13}$/.test(code) ? ['EAN13', 'CODE128'] : ['CODE128'];
  for (const format of formats) {
    try {
      return { barcodeDataUrl: drawToCanvas(code, format), renderError: '' };
    } catch {
      // thử định dạng tiếp theo
    }
  }
  return { barcodeDataUrl: '', renderError: `Không thể tạo hình mã vạch cho mã "${code}"` };
};

export default function BarcodeLabelModal({ product, onClose }) {
  const printRef = useRef(null);
  const { barcodeDataUrl, renderError } = useMemo(() => renderBarcode(product), [product]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: product ? `Tem_${product.barcode}` : 'Tem_Ma_Vach',
  });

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
            <MoneyText
              value={product.retailPrice}
              tone="error"
              style={{ display: 'block', fontSize: 14, fontWeight: 700, marginBottom: 6 }}
            />
            {barcodeDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- ảnh mã vạch là data URL vẽ từ canvas
              <img
                src={barcodeDataUrl}
                alt={product.barcode}
                style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }}
              />
            ) : (
              <div style={{ color: colors.error, fontSize: 12, padding: 12 }}>
                {renderError || 'Đang tạo mã vạch...'}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
