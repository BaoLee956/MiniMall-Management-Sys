'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Layout,
  Menu,
  Drawer,
  Grid,
  Table,
  Button,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Tag,
  Space,
  message,
  Typography,
} from 'antd';
import { getApiBase, getAuthHeaders } from '@/lib/api';
import UsersTab from '@/components/UsersTab';
import ReportsTab from '@/components/ReportsTab';
import InventoryTab from '@/components/InventoryTab';
import CategoriesTab from '@/components/CategoriesTab';
import ChangePasswordModal from '@/components/ChangePasswordModal';
import BarcodeLabelModal from '@/components/BarcodeLabelModal';

const { Sider, Header, Content } = Layout;
const { Title } = Typography;

const SECTION_TITLES = {
  products: 'Quản lý Hàng hóa',
  categories: 'Quản lý Danh mục',
  inventory: 'Quản lý Kho & Cảnh báo FEFO',
  users: 'Quản lý Nhân viên',
  reports: 'Báo cáo Doanh thu & Hóa đơn',
};

export default function AdminScreen({ username, onLogout, onUnauthorized }) {
  const [activeMenu, setActiveMenu] = useState('products');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const screens = Grid.useBreakpoint();
  const isMobile = screens.md === false;
  const [products, setProducts] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [barcodeProduct, setBarcodeProduct] = useState(null);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ includeInactive: 'true', includeStock: 'true' });
      if (debouncedSearch.trim()) {
        params.set('search', debouncedSearch.trim());
      }
      if (selectedCategory) {
        params.set('categoryId', selectedCategory);
      }
      const response = await fetch(`${getApiBase()}/products?${params.toString()}`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (result.success) {
        setProducts(result.data);
        if (!debouncedSearch.trim() && !selectedCategory) {
          setAllProducts(result.data);
        }
      } else {
        messageApi.error(result.message || 'Không thể lấy danh sách sản phẩm');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi lấy danh sách sản phẩm');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, selectedCategory, messageApi, onUnauthorized]);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch(`${getApiBase()}/categories`, {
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
    } catch {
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
    form.setFieldsValue({ minStock: 10 });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (product) => {
    setEditingProduct(product);
    form.setFieldsValue({
      name: product.name,
      barcode: product.barcode,
      categoryId: product.categoryId?._id || product.categoryId,
      retailPrice: product.retailPrice,
      minStock: typeof product.minStock === 'number' ? product.minStock : 10,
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
      const response = await fetch(`${getApiBase()}/products/${product._id}`, {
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
      const isEdit = Boolean(editingProduct);
      const trimmedBarcode = values.barcode ? values.barcode.trim() : '';

      const payload = {
        name: values.name.trim(),
        retailPrice: Number(values.retailPrice),
        minStock: values.minStock !== undefined && values.minStock !== null ? Number(values.minStock) : 10,
        imageUrl: values.imageUrl ? values.imageUrl.trim() : '',
        categoryId: values.categoryId,
        ...(isEdit || trimmedBarcode ? { barcode: trimmedBarcode } : {}),
      };

      const url = isEdit
        ? `${getApiBase()}/products/${editingProduct._id}`
        : `${getApiBase()}/products`;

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
          isEdit
            ? 'Cập nhật sản phẩm thành công!'
            : `Thêm sản phẩm thành công! Mã vạch: ${result.data?.barcode || ''}`
        );
        handleCloseModal();
        fetchProducts();
      } else {
        messageApi.error(result.message || 'Lưu sản phẩm thất bại!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi lưu sản phẩm!');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Tên sản phẩm',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {record.imageUrl ? (
            <img
              src={record.imageUrl}
              alt={text}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              style={{
                width: 36,
                height: 36,
                objectFit: 'cover',
                borderRadius: 4,
                border: '1px solid #f0f0f0',
              }}
            />
          ) : (
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 4,
                background: '#f5f5f5',
                border: '1px solid #e8e8e8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                fontWeight: 700,
                color: '#8c8c8c',
                flexShrink: 0,
              }}
            >
              SP
            </div>
          )}
          <strong>{text}</strong>
        </div>
      ),
    },
    {
      title: 'Mã vạch (EAN-13 / Barcode)',
      dataIndex: 'barcode',
      key: 'barcode',
      render: (code) => <code>{code}</code>,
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
      title: 'Tồn / Định mức',
      key: 'stockInfo',
      align: 'center',
      render: (_, record) => {
        const stock = Number(record.stock ?? 0);
        const minStock = Number(record.minStock ?? 10);
        const color = stock === 0 ? 'red' : stock <= minStock ? 'orange' : 'green';
        return (
          <Tag color={color}>
            {stock} / {minStock}
          </Tag>
        );
      },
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
        <Space size="small" wrap>
          <Button size="small" onClick={() => setBarcodeProduct(record)}>
            Tem mã vạch
          </Button>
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

  const menuItems = [
    { key: 'products', label: 'Hàng hóa' },
    { key: 'categories', label: 'Danh mục' },
    { key: 'inventory', label: 'Giám sát kho' },
    { key: 'users', label: 'Nhân viên' },
    { key: 'reports', label: 'Báo cáo' },
  ];

  const renderContent = () => {
    if (activeMenu === 'categories') {
      return (
        <CategoriesTab
          categories={categories}
          onRefresh={fetchCategories}
          onUnauthorized={onUnauthorized}
        />
      );
    }
    if (activeMenu === 'inventory') {
      return (
        <InventoryTab
          products={allProducts.length > 0 ? allProducts : products}
          readOnly
          onUnauthorized={onUnauthorized}
        />
      );
    }
    if (activeMenu === 'users') {
      return <UsersTab onUnauthorized={onUnauthorized} />;
    }
    if (activeMenu === 'reports') {
      return <ReportsTab onUnauthorized={onUnauthorized} />;
    }
    return (
      <>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 10, flex: 1, minWidth: 280, flexWrap: 'wrap' }}>
            <Input
              placeholder="Tìm tên sản phẩm (không cần gõ dấu, VD: dau, sua tuoi)..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
              style={{ flex: 2, minWidth: 220, maxWidth: 360 }}
            />
            <Select
              value={selectedCategory}
              onChange={(val) => setSelectedCategory(val)}
              style={{ minWidth: 180 }}
            >
              <Select.Option value="">Tất cả danh mục</Select.Option>
              {categories.map((cat) => (
                <Select.Option key={cat._id} value={cat._id}>
                  {cat.name}
                </Select.Option>
              ))}
            </Select>
          </div>
          <Button type="primary" onClick={handleOpenModal}>
            Thêm Sản phẩm
          </Button>
        </div>

        <Table
          rowKey="_id"
          columns={columns}
          dataSource={products}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 8 }}
          bordered
        />
      </>
    );
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {contextHolder}
      {!isMobile && (
        <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} width={220}>
          <div
            style={{
              height: 56,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 700,
              fontSize: collapsed ? 14 : 17,
              borderBottom: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            {collapsed ? 'MPOS' : 'MiniMall Admin'}
          </div>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[activeMenu]}
            onClick={(e) => setActiveMenu(e.key)}
            items={menuItems}
          />
        </Sider>
      )}

      <Drawer
        placement="left"
        open={isMobile && mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        width={230}
        closable={false}
        styles={{ body: { padding: 0, background: '#001529' } }}
      >
        <div
          style={{
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontWeight: 700,
            fontSize: 17,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          MiniMall Admin
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[activeMenu]}
          onClick={(e) => {
            setActiveMenu(e.key);
            setMobileMenuOpen(false);
          }}
          items={menuItems}
        />
      </Drawer>

      <Layout style={{ minWidth: 0 }}>
        <Header
          style={{
            background: '#fff',
            padding: isMobile ? '10px 14px' : '8px 24px',
            height: 'auto',
            minHeight: 56,
            lineHeight: 'normal',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
            borderBottom: '1px solid #f0f0f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isMobile && (
              <Button size="small" onClick={() => setMobileMenuOpen(true)}>
                Menu
              </Button>
            )}
            <Title level={isMobile ? 5 : 4} style={{ margin: 0 }}>
              {SECTION_TITLES[activeMenu]}
            </Title>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {username && !isMobile && (
              <span style={{ fontSize: 13, color: '#595959' }}>
                Xin chào, <strong>{username}</strong>
              </span>
            )}
            <Button size="small" onClick={() => setChangePasswordOpen(true)}>
              Đổi mật khẩu
            </Button>
            {onLogout && (
              <Button size="small" danger type="primary" onClick={onLogout}>
                Đăng xuất
              </Button>
            )}
          </div>
        </Header>

        <Content
          style={{
            margin: isMobile ? 8 : 16,
            padding: isMobile ? 12 : 20,
            background: '#fff',
            borderRadius: 8,
            minWidth: 0,
          }}
        >
          {renderContent()}
        </Content>
      </Layout>

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onUnauthorized={onUnauthorized}
      />

      <BarcodeLabelModal
        product={barcodeProduct}
        onClose={() => setBarcodeProduct(null)}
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
            label={editingProduct ? 'Mã vạch' : 'Mã vạch (để trống để tự sinh EAN-13)'}
            rules={
              editingProduct
                ? [{ required: true, message: 'Vui lòng nhập mã vạch!' }]
                : []
            }
          >
            <Input placeholder="Để trống nếu muốn hệ thống tự sinh mã EAN-13" />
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

          <Form.Item
            name="minStock"
            label="Ngưỡng cảnh báo tồn tối thiểu"
            rules={[{ required: true, message: 'Vui lòng nhập ngưỡng tồn tối thiểu!' }]}
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              precision={0}
              placeholder="Mặc định 10"
            />
          </Form.Item>

          <Form.Item name="imageUrl" label="Link hình ảnh">
            <Input placeholder="Nhập URL hình ảnh (không bắt buộc)" />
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
    </Layout>
  );
}
