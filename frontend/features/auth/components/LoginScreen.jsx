'use client';

import { useState } from 'react';
import { Card, Form, Input, Button, Typography, message } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';
import { saveSession } from '@/features/auth/session';
import { colors } from '@/theme/theme';

const { Title } = Typography;

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();

  const handleSubmit = async (values) => {
    setLoading(true);
    try {
      // auth: false: sai mật khẩu cũng trả 401 nhưng không phải hết phiên.
      const result = await apiRequest('/auth/login', {
        method: 'POST',
        body: { username: values.username, password: values.password },
        auth: false,
      });
      // Lưu phiên làm màn hình gốc chuyển sang màn của vai trò tương ứng.
      saveSession({
        token: result.token,
        role: result.role,
        username: result.data?.username || values.username,
      });
    } catch (error) {
      notifyApiError(messageApi, error, 'Sai tài khoản hoặc mật khẩu');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {contextHolder}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
          padding: 16,
          background: colors.pageBg,
          boxSizing: 'border-box',
        }}
      >
        <Card style={{ width: '100%', maxWidth: 400, boxShadow: '0 4px 24px rgba(0,0,0,0.1)', borderRadius: 12 }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <Title level={3} style={{ margin: 0 }}>Đăng nhập hệ thống</Title>
            <p style={{ color: colors.textMuted, marginTop: 4 }}>MiniMall POS</p>
          </div>
          <Form layout="vertical" onFinish={handleSubmit} autoComplete="off">
            <Form.Item
              label="Tên đăng nhập"
              name="username"
              rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập!' }]}
            >
              <Input size="large" placeholder="Nhập tên đăng nhập" />
            </Form.Item>
            <Form.Item
              label="Mật khẩu"
              name="password"
              rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
            >
              <Input.Password size="large" placeholder="Nhập mật khẩu" />
            </Form.Item>
            <Form.Item style={{ marginBottom: 0 }}>
              <Button type="primary" htmlType="submit" size="large" block loading={loading}>
                Đăng nhập
              </Button>
            </Form.Item>
          </Form>
        </Card>
      </div>
    </>
  );
}
