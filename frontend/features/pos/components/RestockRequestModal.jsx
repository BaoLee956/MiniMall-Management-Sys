'use client';

import { Button, Form, Input, InputNumber, Modal } from 'antd';

// Form "Báo nhập" gửi đề xuất nhập bổ sung tới Kiểm kho.
export default function RestockRequestModal({ target: restockTarget, form: restockForm, submitting, onSubmit, onClose }) {
  return (
    <Modal
      title={
        restockTarget
          ? `Đề xuất nhập bổ sung: ${restockTarget.name}`
          : 'Đề xuất nhập bổ sung'
      }
      open={Boolean(restockTarget)}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      {restockTarget && (
        <Form
          form={restockForm}
          layout="vertical"
          onFinish={onSubmit}
          style={{ marginTop: 12 }}
        >
          <p style={{ marginBottom: 12 }}>
            Tồn hiện tại ở quầy: <strong>{restockTarget.stock ?? 0}</strong> (Định mức:{' '}
            <strong>{restockTarget.minStock ?? 10}</strong>)
          </p>
          <Form.Item
            name="requestedQuantity"
            label="Số lượng đề xuất nhập thêm"
            rules={[{ required: true, message: 'Vui lòng nhập số lượng đề xuất!' }]}
          >
            <InputNumber style={{ width: '100%' }} min={1} precision={0} />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú gửi bộ phận Kiểm kho">
            <Input.TextArea rows={3} placeholder="Ví dụ: Khách hỏi mua nhiều nhưng quầy đã hết" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button
              onClick={onClose}
            >
              Hủy
            </Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Gửi đề xuất
            </Button>
          </div>
        </Form>
      )}
    </Modal>
  );
}
