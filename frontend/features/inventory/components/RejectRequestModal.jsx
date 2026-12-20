'use client';

import { useState } from 'react';
import { Button, Form, Input, Modal } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';

// Từ chối đề xuất nhập hàng của Thu ngân, kèm lý do gửi lại quầy.
export default function RejectRequestModal({ request, initialValues, messageApi, onClose, onDone }) {
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (values) => {
    if (!request) return;
    setSubmitting(true);
    try {
      const result = await apiRequest(`/restock-requests/${request._id}/reject`, {
        method: 'POST',
        body: { resolutionNote: values.resolutionNote.trim() },
      });
      messageApi.success(result.message || 'Đã từ chối đề xuất nhập hàng');
      onClose();
      onDone();
    } catch (error) {
      notifyApiError(messageApi, error, 'Không thể từ chối đề xuất!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        request
          ? `Từ chối đề xuất: ${request.productId?.name || ''}`
          : 'Từ chối đề xuất nhập hàng'
      }
      open={Boolean(request)}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      {request && (
        <Form layout="vertical" initialValues={initialValues} onFinish={handleSubmit} style={{ marginTop: 12 }}>
          <Form.Item
            name="resolutionNote"
            label="Lý do từ chối"
            rules={[
              { required: true, message: 'Vui lòng nhập lý do từ chối!' },
              { min: 3, message: 'Lý do phải có ít nhất 3 ký tự!' },
            ]}
          >
            <Input.TextArea rows={3} placeholder="Ví dụ: Nhà cung cấp tạm hết hàng, ngưng nhập tuần này" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={onClose}>Hủy</Button>
            <Button type="primary" danger htmlType="submit" loading={submitting}>
              Xác nhận từ chối
            </Button>
          </div>
        </Form>
      )}
    </Modal>
  );
}
