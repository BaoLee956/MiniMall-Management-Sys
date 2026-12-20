'use client';

import { useState } from 'react';
import { Button, Form, Input, InputNumber, Modal } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';

// Xuất hủy một phần hoặc toàn bộ lô (hết hạn, hư hỏng...).
export default function WriteOffModal({ batch, initialValues, messageApi, onClose, onDone }) {
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (values) => {
    if (!batch) return;
    setSubmitting(true);
    try {
      const result = await apiRequest(`/inventory/batches/${batch._id}/dispose`, {
        method: 'POST',
        body: {
          disposeQuantity: Number(values.disposeQuantity),
          reason: values.reason.trim(),
        },
      });
      messageApi.success(result.message || 'Xuất hủy lô hàng thành công!');
      onClose();
      onDone();
    } catch (error) {
      notifyApiError(messageApi, error, 'Xuất hủy lô hàng thất bại!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={batch ? `Xuất hủy lô: ${batch.batchCode}` : 'Xuất hủy lô hàng'}
      open={Boolean(batch)}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      {batch && (
        <Form layout="vertical" initialValues={initialValues} onFinish={handleSubmit} style={{ marginTop: 12 }}>
          <p style={{ marginBottom: 12 }}>
            Sản phẩm: <strong>{batch.productId?.name}</strong> (Tồn hiện tại:{' '}
            <strong>{batch.quantity}</strong>)
          </p>
          <Form.Item
            name="disposeQuantity"
            label="Số lượng xuất hủy"
            rules={[{ required: true, message: 'Vui lòng nhập số lượng xuất hủy!' }]}
          >
            <InputNumber style={{ width: '100%' }} min={1} max={batch.quantity} precision={0} />
          </Form.Item>
          <Form.Item
            name="reason"
            label="Lý do xuất hủy"
            rules={[
              { required: true, message: 'Vui lòng nhập lý do xuất hủy!' },
              { min: 3, message: 'Lý do phải có ít nhất 3 ký tự!' },
            ]}
          >
            <Input.TextArea rows={3} placeholder="Ví dụ: Hết hạn sử dụng / bao bì hư hỏng" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={onClose}>Hủy</Button>
            <Button type="primary" danger htmlType="submit" loading={submitting}>
              Xác nhận xuất hủy
            </Button>
          </div>
        </Form>
      )}
    </Modal>
  );
}
