'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Tag,
  Space,
  message,
} from 'antd';
import { getApiBase, getAuthHeaders } from '@/lib/api';

export default function UsersTab({ onUnauthorized }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetUser, setResetUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [createForm] = Form.useForm();
  const [resetForm] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${getApiBase()}/users`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        setUsers(result.data);
      } else {
        messageApi.error(result.message || 'Không thể lấy danh sách nhân viên');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi tải nhân viên');
    } finally {
      setLoading(false);
    }
  }, [messageApi, onUnauthorized]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreateUser = async (values) => {
    setSubmitting(true);
    try {
      const response = await fetch(`${getApiBase()}/auth/register`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          username: values.username.trim(),
          password: values.password,
          role: values.role,
        }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Tạo tài khoản nhân viên thành công');
        setCreateOpen(false);
        createForm.resetFields();
        fetchUsers();
      } else {
        messageApi.error(result.message || 'Không thể tạo tài khoản');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi tạo tài khoản');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePatchUser = async (userId, payload) => {
    try {
      const response = await fetch(`${getApiBase()}/users/${userId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Cập nhật nhân viên thành công');
        fetchUsers();
      } else {
        messageApi.error(result.message || 'Cập nhật thất bại');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi cập nhật nhân viên');
    }
  };

  const handleResetPassword = async (values) => {
    if (!resetUser) return;
    setSubmitting(true);
    try {
      const response = await fetch(`${getApiBase()}/users/${resetUser._id}/reset-password`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ newPassword: values.newPassword }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Đặt lại mật khẩu thành công');
        setResetUser(null);
        resetForm.resetFields();
      } else {
        messageApi.error(result.message || 'Đặt lại mật khẩu thất bại');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi đặt lại mật khẩu');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Tên đăng nhập',
      dataIndex: 'username',
      key: 'username',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      render: (role) => {
        if (role === 'Admin') return <Tag color="blue">Admin</Tag>;
        if (role === 'Inventory') return <Tag color="purple">Kiểm kho</Tag>;
        return <Tag color="cyan">Thu ngân</Tag>;
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'red'}>
          {isActive ? 'Hoạt động' : 'Đã khóa'}
        </Tag>
      ),
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (val) => (val ? new Date(val).toLocaleString('vi-VN') : '-'),
    },
    {
      title: 'Hành động',
      key: 'actions',
      render: (_, record) => (
        <Space size="small" wrap>
          <Button
            size="small"
            danger={record.isActive}
            onClick={() => handlePatchUser(record._id, { isActive: !record.isActive })}
          >
            {record.isActive ? 'Khóa' : 'Mở khóa'}
          </Button>
          <Select
            size="small"
            value={record.role}
            style={{ width: 120 }}
            onChange={(val) => handlePatchUser(record._id, { role: val })}
          >
            <Select.Option value="Cashier">Thu ngân</Select.Option>
            <Select.Option value="Inventory">Kiểm kho</Select.Option>
            <Select.Option value="Admin">Admin</Select.Option>
          </Select>
          <Button
            size="small"
            onClick={() => {
              resetForm.resetFields();
              setResetUser(record);
            }}
          >
            Đặt lại mật khẩu
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      {contextHolder}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Button type="primary" onClick={() => setCreateOpen(true)}>
          Tạo nhân viên mới
        </Button>
      </div>

      <Table
        rowKey="_id"
        columns={columns}
        dataSource={users}
        loading={loading}
        pagination={{ pageSize: 8 }}
        bordered
      />

      <Modal
        title="Tạo tài khoản nhân viên"
        open={createOpen}
        onCancel={() => {
          setCreateOpen(false);
          createForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={createForm}
          layout="vertical"
          onFinish={handleCreateUser}
          initialValues={{ role: 'Cashier' }}
          style={{ marginTop: 12 }}
        >
          <Form.Item
            name="username"
            label="Tên đăng nhập"
            rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập!' }]}
          >
            <Input placeholder="Nhập tên đăng nhập" />
          </Form.Item>
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu!' }]}
          >
            <Input.Password placeholder="Nhập mật khẩu" />
          </Form.Item>
          <Form.Item
            name="role"
            label="Vai trò"
            rules={[{ required: true, message: 'Vui lòng chọn vai trò!' }]}
          >
            <Select>
              <Select.Option value="Cashier">Thu ngân (Cashier)</Select.Option>
              <Select.Option value="Inventory">Kiểm kho (Inventory)</Select.Option>
              <Select.Option value="Admin">Quản trị (Admin)</Select.Option>
            </Select>
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button
              onClick={() => {
                setCreateOpen(false);
                createForm.resetFields();
              }}
            >
              Hủy
            </Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Tạo tài khoản
            </Button>
          </div>
        </Form>
      </Modal>

      <Modal
        title={resetUser ? `Đặt lại mật khẩu: ${resetUser.username}` : 'Đặt lại mật khẩu'}
        open={Boolean(resetUser)}
        onCancel={() => {
          setResetUser(null);
          resetForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={resetForm}
          layout="vertical"
          onFinish={handleResetPassword}
          style={{ marginTop: 12 }}
        >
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
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button
              onClick={() => {
                setResetUser(null);
                resetForm.resetFields();
              }}
            >
              Hủy
            </Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Xác nhận đặt lại
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
