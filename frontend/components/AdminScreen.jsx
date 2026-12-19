'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Tabs,
  Tag,
  Space,
  message,
  Typography,
} from 'antd';
import UsersTab from '@/components/UsersTab';
import ReportsTab from '@/components/ReportsTab';
import InventoryTab from '@/components/InventoryTab';
import CategoriesTab from '@/components/CategoriesTab';
import ChangePasswordModal from '@/components/ChangePasswordModal';

const { Title } = Typography;
const API_BASE = 'http://127.0.0.1:5000/api';

export default function AdminScreen({ onUnauthorized }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  const getAuthHeaders = () => {
    const token = localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/products?includeInactive=true`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (result.success) {
        setProducts(result.data);
      } else {
        messageApi.error(result.message || 'Không thể lấy danh sách sản phẩm');
      }
    } catch (error) {
      messageApi.error('Lỗi kết nối máy chủ khi lấy danh sách sản phẩm');
    } finally {
      setLoading(false);
    }
  }, [messageApi, onUnauthorized]);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/categories`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (result.success) {
        setCategories(result.data);
      } else {
        messageApi.error(result.message || 'Không thể lấy danh sách danh mục');
      }
    } catch (error) {
      messageApi.error('Lỗi kết nối máy chủ khi lấy danh sách danh mục');
    }
  }, [messageApi, onUnauthorized]);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  const handleOpenModal = () => {
    setEditingProduct(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (product) => {
    setEditingProduct(product);
    form.setFieldsValue({
      name: product.name,
      barcode: product.barcode,
      categoryId: product.categoryId?._id || product.categoryId,
      retailPrice: product.retailPrice,
      imageUrl: product.imageUrl || '',
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
    form.resetFields();
  };

  const handleToggleProductActive = async (product) => {
    try {
      const response = await fetch(`${API_BASE}/products/${product._id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isActive: !product.isActive }),
      });

      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(
          !product.isActive ? 'Đã hiện sản phẩm trở lại!' : 'Đã ẩn sản phẩm!'
        );
        fetchProducts();
      } else {
        messageApi.error(result.message || 'Cập nhật trạng thái sản phẩm thất bại!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi cập nhật sản phẩm!');
    }
  };

  const handleFinish = async (values) => {
    setSubmitting(true);
    try {
      const payload = {
        name: values.name.trim(),
        barcode: values.barcode.trim(),
        retailPrice: Number(values.retailPrice),
        imageUrl: values.imageUrl ? values.imageUrl.trim() : '',
        categoryId: values.categoryId,
      };

      const isEdit = Boolean(editingProduct);
      const url = isEdit
        ? `${API_BASE}/products/${editingProduct._id}`
        : `${API_BASE}/products`;

      const response = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const result = await response.json();

      if (response.ok && result.success) {
        messageApi.success(
          isEdit ? 'Cập nhật sản phẩm thành công!' : 'Thêm sản phẩm mới thành công!'
        );
        handleCloseModal();
        fetchProducts();
      } else {
        messageApi.error(result.message || 'Lưu sản phẩm thất bại!');
      }
    } catch (error) {
      messageApi.error('Lỗi kết nối máy chủ khi lưu sản phẩm!');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Hình ảnh',
      dataIndex: 'imageUrl',
      key: 'imageUrl',
      width: 100,
      align: 'center',
      render: (url, record) => (
        <img
          src={
            url ||
            `https://placehold.co/60x60?text=${encodeURIComponent(
              record.name ? record.name.substring(0, 3) : 'SP'
            )}`
          }
          alt={record.name}
          style={{
            width: 50,
            height: 50,
            objectFit: 'cover',
            borderRadius: 4,
            border: '1px solid #f0f0f0',
          }}
        />
      ),
    },
    {
      title: 'Tên sản phẩm',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: 'Mã vạch (barcode)',
      dataIndex: 'barcode',
      key: 'barcode',
    },
    {
      title: 'Danh mục',
      dataIndex: 'categoryId',
      key: 'categoryId',
      render: (cat) => (cat && cat.name ? cat.name : 'Chưa phân loại'),
    },
    {
      title: 'Giá bán',
      dataIndex: 'retailPrice',
      key: 'retailPrice',
      align: 'right',
      render: (price) => `${Number(price || 0).toLocaleString('vi-VN')} đ`,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'default'}>
          {isActive ? 'Đang bán' : 'Đã ẩn'}
        </Tag>
      ),
    },
    {
      title: 'Hành động',
      key: 'actions',
      render: (_, record) => (
        <Space size="small">
          <Button size="small" onClick={() => handleOpenEditModal(record)}>
            Sửa
          </Button>
          <Button
            size="small"
            danger={record.isActive}
            onClick={() => handleToggleProductActive(record)}
          >
            {record.isActive ? 'Ẩn' : 'Hiện'}
          </Button>
        </Space>
      ),
    },
  ];

  const productTabContent = (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
        <Button type="primary" onClick={handleOpenModal}>
          Thêm Sản phẩm
        </Button>
      </div>

      <Table
        rowKey="_id"
        columns={columns}
        dataSource={products}
        loading={loading}
        pagination={{ pageSize: 8 }}
        bordered
      />
    </>
  );

  const tabItems = [
    {
      key: 'products',
      label: 'Hàng hóa',
      children: productTabContent,
    },
    {
      key: 'categories',
      label: 'Danh mục',
      children: (
        <CategoriesTab
          categories={categories}
          onRefresh={fetchCategories}
          onUnauthorized={onUnauthorized}
        />
      ),
    },
    {
      key: 'inventory',
      label: 'Kho & FEFO',
      children: <InventoryTab products={products} onUnauthorized={onUnauthorized} />,
    },
    {
      key: 'users',
      label: 'Nhân viên',
      children: <UsersTab onUnauthorized={onUnauthorized} />,
    },
    {
      key: 'reports',
      label: 'Báo cáo',
      children: <ReportsTab onUnauthorized={onUnauthorized} />,
    },
  ];

  return (
    <div style={{ padding: '24px', backgroundColor: '#fff', minHeight: '100vh' }}>
      {contextHolder}

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
          paddingBottom: '12px',
          paddingRight: '120px',
          borderBottom: '1px solid #f0f0f0',
        }}
      >
        <Title level={3} style={{ margin: 0 }}>
          Quản trị Hệ thống MiniPOS
        </Title>
        <Button onClick={() => setChangePasswordOpen(true)}>
          Đổi mật khẩu
        </Button>
      </div>

      <Tabs defaultActiveKey="products" items={tabItems} />

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onUnauthorized={onUnauthorized}
      />

      <Modal
        title={editingProduct ? 'Cập nhật Sản phẩm' : 'Thêm Sản phẩm Mới'}
        open={isModalOpen}
        onCancel={handleCloseModal}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          style={{ marginTop: '16px' }}
        >
          <Form.Item
            name="name"
            label="Tên sản phẩm"
            rules={[{ required: true, message: 'Vui lòng nhập tên sản phẩm!' }]}
          >
            <Input placeholder="Nhập tên sản phẩm" />
          </Form.Item>

          <Form.Item
            name="barcode"
            label="Mã vạch"
            rules={[{ required: true, message: 'Vui lòng nhập mã vạch!' }]}
          >
            <Input placeholder="Nhập mã vạch sản phẩm" />
          </Form.Item>

          <Form.Item
            name="categoryId"
            label="Danh mục"
            rules={[{ required: true, message: 'Vui lòng chọn danh mục!' }]}
          >
            <Select placeholder="Chọn danh mục">
              {categories.map((category) => (
                <Select.Option key={category._id} value={category._id}>
                  {category.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="retailPrice"
            label="Giá bán"
            rules={[{ required: true, message: 'Vui lòng nhập giá bán!' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              placeholder="Nhập giá bán (VNĐ)"
              formatter={(value) =>
                `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
              }
              parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
            />
          </Form.Item>

          <Form.Item name="imageUrl" label="Link hình ảnh">
            <Input placeholder="Nhập URL hình ảnh (ví dụ: https://...)" />
          </Form.Item>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              marginTop: '24px',
            }}
          >
            <Button onClick={handleCloseModal}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Lưu Sản phẩm
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
