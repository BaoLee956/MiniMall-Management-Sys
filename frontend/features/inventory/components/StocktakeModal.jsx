'use client';

import { useState } from 'react';
import { Button, Form, Input, InputNumber, Modal } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';

// Kiểm kê: điều chỉnh tồn của một lô về số lượng đếm thực tế.
export default function StocktakeModal({ batch, initialValues, messageApi, onClose, onDone }) {
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (values) => {
    if (!batch) return;
    setSubmitting(true);
    try {
      const result = await apiRequest(`/inventory/batches/${batch._id}/adjust`, {
        method: 'POST',
        body: {
          actualQuantity: Number(values.actualQuantity),
          reason: values.reason.trim(),
        },
      });
      messageApi.success(result.message || 'Điều chỉnh kiểm kê thành công!');
      onClose();
      onDone();
    } catch (error) {
      notifyApiError(messageApi, error, 'Điều chỉnh kiểm kê thất bại!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={batch ? `Kiểm kê lô: ${batch.batchCode}` : 'Kiểm kê điều chỉnh tồn'}
      open={Boolean(batch)}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      {batch && (
        <Form layout="vertical" initialValues={initialValues} onFinish={handleSubmit} style={{ marginTop: 12 }}>
          <p style={{ marginBottom: 12 }}>
            Sản phẩm: <strong>{batch.productId?.name}</strong> (Tồn hệ thống:{' '}
            <strong>{batch.quantity}</strong>)
          </p>
          <Form.Item
            name="actualQuantity"
            label="Số lượng thực tế kiểm đếm"
            rules={[{ required: true, message: 'Vui lòng nhập số lượng thực tế!' }]}
          >
            <InputNumber style={{ width: '100%' }} min={0} precision={0} />
          </Form.Item>
          <Form.Item
            name="reason"
            label="Lý do chênh lệch / kiểm kê"
            rules={[
              { required: true, message: 'Vui lòng nhập lý do kiểm kê!' },
              { min: 3, message: 'Lý do phải có ít nhất 3 ký tự!' },
            ]}
          >
            <Input.TextArea rows={3} placeholder="Ví dụ: Kiểm kê cuối ngày lệch 2 lon do rách vỏ" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={onClose}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Xác nhận kiểm kê
            </Button>
          </div>
        </Form>
      )}
    </Modal>
  );
}
