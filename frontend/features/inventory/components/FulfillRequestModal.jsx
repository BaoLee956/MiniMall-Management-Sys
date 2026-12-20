'use client';

import { useState } from 'react';
import { Button, Form, Input, InputNumber, Modal } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';

// Nhập một lô mới để đáp ứng đề xuất của Thu ngân (POST /restock-requests/:id/fulfill).
export default function FulfillRequestModal({ request, initialValues, messageApi, onClose, onDone }) {
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (values) => {
    if (!request) return;
    setSubmitting(true);
    try {
      const result = await apiRequest(`/restock-requests/${request._id}/fulfill`, {
        method: 'POST',
        body: {
          batchCode: values.batchCode.trim(),
          quantity: Number(values.quantity),
          costPrice: Number(values.costPrice),
          expirationDate: values.expirationDate ? values.expirationDate : null,
          resolutionNote: values.resolutionNote ? values.resolutionNote.trim() : '',
        },
      });
      messageApi.success(result.message || 'Đã nhập hàng và hoàn tất đề xuất!');
      onClose();
      onDone();
    } catch (error) {
      notifyApiError(messageApi, error, 'Không thể xử lý đề xuất nhập hàng!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        request
          ? `Nhập hàng theo đề xuất: ${request.productId?.name || ''}`
          : 'Nhập hàng theo đề xuất'
      }
      open={Boolean(request)}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      {request && (
        <Form layout="vertical" initialValues={initialValues} onFinish={handleSubmit} style={{ marginTop: 12 }}>
          <p style={{ marginBottom: 12 }}>
            Thu ngân đề xuất: <strong>{request.requestedBy?.username}</strong> - SL đề xuất:{' '}
            <strong>{request.requestedQuantity}</strong>
          </p>
          <Form.Item
            name="batchCode"
            label="Mã lô hàng"
            rules={[{ required: true, message: 'Vui lòng nhập mã lô hàng!' }]}
          >
            <Input placeholder="Ví dụ: LO-20261219-101" />
          </Form.Item>
          <Form.Item
            name="quantity"
            label="Số lượng thực nhập"
            rules={[{ required: true, message: 'Vui lòng nhập số lượng!' }]}
          >
            <InputNumber style={{ width: '100%' }} min={1} precision={0} />
          </Form.Item>
          <Form.Item
            name="costPrice"
            label="Giá vốn đơn vị (VNĐ)"
            rules={[{ required: true, message: 'Vui lòng nhập giá vốn!' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              placeholder="Nhập giá vốn"
              formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
            />
          </Form.Item>
          <Form.Item name="expirationDate" label="Hạn sử dụng (để trống nếu không có)">
            <Input type="date" />
          </Form.Item>
          <Form.Item name="resolutionNote" label="Phản hồi gửi quầy">
            <Input placeholder="Ví dụ: Đã nhập hàng và đưa lên kệ" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={onClose}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Nhập kho & Hoàn tất đề xuất
            </Button>
          </div>
        </Form>
      )}
    </Modal>
  );
}
