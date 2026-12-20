'use client';

import { useState } from 'react';
import { Button, Form, InputNumber, Modal } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';

// Đặt ngưỡng cảnh báo tồn tối thiểu cho một sản phẩm.
export default function MinStockModal({ product, initialValues, messageApi, onClose, onDone }) {
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (values) => {
    if (!product) return;
    setSubmitting(true);
    try {
      const result = await apiRequest(`/inventory/products/${product._id}/min-stock`, {
        method: 'PATCH',
        body: { minStock: Number(values.minStock) },
      });
      messageApi.success(result.message || 'Cập nhật định mức tồn tối thiểu thành công!');
      onClose();
      onDone();
    } catch (error) {
      notifyApiError(messageApi, error, 'Cập nhật định mức thất bại!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={product ? `Đặt định mức tối thiểu: ${product.name}` : 'Đặt định mức tối thiểu'}
      open={Boolean(product)}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      {product && (
        <Form layout="vertical" initialValues={initialValues} onFinish={handleSubmit} style={{ marginTop: 12 }}>
          <Form.Item
            name="minStock"
            label="Ngưỡng cảnh báo tồn tối thiểu"
            rules={[{ required: true, message: 'Vui lòng nhập định mức!' }]}
          >
            <InputNumber style={{ width: '100%' }} min={0} precision={0} />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={onClose}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Lưu định mức
            </Button>
          </div>
        </Form>
      )}
    </Modal>
  );
}
