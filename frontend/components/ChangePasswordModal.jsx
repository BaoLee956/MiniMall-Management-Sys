'use client';

import { useState } from 'react';
import { Modal, Form, Input, Button, message } from 'antd';

const API_BASE = 'http://127.0.0.1:5000/api';

export default function ChangePasswordModal({ open, onClose, onUnauthorized }) {
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values) => {
    if (values.newPassword !== values.confirmPassword) {
      messageApi.error('Mật khẩu xác nhận không khớp!');
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          oldPassword: values.oldPassword,
          newPassword: values.newPassword,
        }),
      });

      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Đổi mật khẩu thành công!');
        handleClose();
      } else {
        messageApi.error(result.message || 'Đổi mật khẩu thất bại!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi đổi mật khẩu!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {contextHolder}
      <Modal
        title="Đổi mật khẩu"
        open={open}
        onCancel={handleClose}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit} style={{ marginTop: 12 }}>
          <Form.Item
            name="oldPassword"
            label="Mật khẩu hiện tại"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại!' }]}
          >
            <Input.Password placeholder="Nhập mật khẩu hiện tại" />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu mới!' },
              { min: 8, message: 'Mật khẩu mới phải có ít nhất 8 ký tự!' },
            ]}
          >
            <Input.Password placeholder="Nhập mật khẩu mới (tối thiểu 8 ký tự)" />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Xác nhận mật khẩu mới"
            rules={[{ required: true, message: 'Vui lòng xác nhận mật khẩu mới!' }]}
          >
            <Input.Password placeholder="Nhập lại mật khẩu mới" />
          </Form.Item>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button onClick={handleClose}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Cập nhật mật khẩu
            </Button>
          </div>
        </Form>
      </Modal>
    </>
  );
}
