'use client';

import React, { useEffect, useRef } from 'react';
import { Modal, Button } from 'antd';
import JsBarcode from 'jsbarcode';
import { useReactToPrint } from 'react-to-print';

export default function BarcodeLabelModal({ product, onClose }) {
  const svgRef = useRef(null);
  const printRef = useRef(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: product ? `Tem_${product.barcode}` : 'Tem_Ma_Vach',
  });

  useEffect(() => {
    if (!product || !svgRef.current) return;
    const code = String(product.barcode || '').trim();
    if (!code) return;

    const format = /^\d{13}$/.test(code) ? 'EAN13' : 'CODE128';
    try {
      JsBarcode(svgRef.current, code, {
        format,
        width: 2,
        height: 64,
        displayValue: true,
        fontSize: 14,
        margin: 8,
        background: '#ffffff',
        lineColor: '#000000',
      });
    } catch {
      try {
        JsBarcode(svgRef.current, code, {
          format: 'CODE128',
          width: 2,
          height: 64,
          displayValue: true,
          fontSize: 14,
          margin: 8,
          background: '#ffffff',
          lineColor: '#000000',
        });
      } catch {}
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
        <Button key="print" type="primary" onClick={handlePrint}>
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
              width: '60mm',
              padding: '10px',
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
            <div style={{ fontSize: 14, fontWeight: 700, color: '#cf1322', marginBottom: 4 }}>
              {Number(product.retailPrice || 0).toLocaleString('vi-VN')} đ
            </div>
            <svg ref={svgRef} style={{ maxWidth: '100%', height: 'auto' }} />
          </div>
        </div>
      )}
    </Modal>
  );
}
