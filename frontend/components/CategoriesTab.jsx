'use client';

import React, { useState } from 'react';
import { Table, Button, Modal, Form, Input, message } from 'antd';

const API_BASE = 'http://127.0.0.1:5000/api';

export default function CategoriesTab({ categories, onRefresh, onUnauthorized }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  const handleCreate = async (values) => {
    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE}/categories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: values.name.trim(),
          description: values.description ? values.description.trim() : '',
        }),
      });

      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Tạo danh mục mới thành công!');
        setModalOpen(false);
        form.resetFields();
        if (onRefresh) onRefresh();
      } else {
        messageApi.error(result.message || 'Không thể tạo danh mục!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi tạo danh mục!');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Tên danh mục',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (text) => text || '-',
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-'),
    },
  ];

  return (
    <div>
      {contextHolder}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Button type="primary" onClick={() => setModalOpen(true)}>
          Thêm Danh mục
        </Button>
      </div>

      <Table
        rowKey="_id"
        columns={columns}
        dataSource={categories}
        pagination={{ pageSize: 8 }}
        bordered
      />

      <Modal
        title="Thêm Danh mục Mới"
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          form.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleCreate} style={{ marginTop: 12 }}>
          <Form.Item
            name="name"
            label="Tên danh mục"
            rules={[{ required: true, message: 'Vui lòng nhập tên danh mục!' }]}
          >
            <Input placeholder="Ví dụ: Đồ uống, Bánh kẹo" />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} placeholder="Nhập mô tả danh mục (không bắt buộc)" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button
              onClick={() => {
                setModalOpen(false);
                form.resetFields();
              }}
            >
              Hủy
            </Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Lưu Danh mục
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
