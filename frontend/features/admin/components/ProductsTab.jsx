'use client';

import { useEffect, useState } from 'react';
import { Button, Input, Select, Space, Table, message, theme } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { StatusTag, formatVnd, stockTone } from '@/components/ui';
import BarcodeLabelModal from '@/features/admin/components/BarcodeLabelModal';
import ProductFormModal from '@/features/admin/components/ProductFormModal';

// Tab "Hàng hóa" của Admin: tìm kiếm, lọc danh mục, thêm/sửa, ẩn/hiện và in tem mã vạch.
export default function ProductsTab({ categories }) {
  const { token } = theme.useToken();
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  // null: đóng; { product: null } thêm mới; { product } sửa.
  const [formState, setFormState] = useState(null);
  const [barcodeProduct, setBarcodeProduct] = useState(null);
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const {
    data: products,
    loading,
    reload: fetchProducts,
  } = useAsync(
    async (signal) => {
      const search = debouncedSearch.trim();
      try {
        const result = await apiRequest('/products', {
          query: { includeInactive: 'true', includeStock: 'true', search, categoryId: selectedCategory },
          signal,
        });
        return result.data;
      } catch (error) {
        notifyApiError(messageApi, error, 'Không thể lấy danh sách sản phẩm');
        throw error;
      }
    },
    [debouncedSearch, selectedCategory],
    { initialData: [] }
  );

  const handleToggleProductActive = async (product) => {
    try {
      await apiRequest(`/products/${product._id}`, {
        method: 'PUT',
        body: { isActive: !product.isActive },
      });
      messageApi.success(!product.isActive ? 'Đã hiện sản phẩm trở lại!' : 'Đã ẩn sản phẩm!');
      fetchProducts();
    } catch (error) {
      notifyApiError(messageApi, error, 'Cập nhật trạng thái sản phẩm thất bại!');
    }
  };

  const thumbStyle = {
    width: 36,
    height: 36,
    borderRadius: 4,
    border: `1px solid ${token.colorBorderSecondary}`,
    flexShrink: 0,
  };

  const columns = [
    {
      title: 'Tên sản phẩm',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {record.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- ảnh sản phẩm là URL bất kỳ do Admin nhập, next/image không tối ưu được
            <img
              src={record.imageUrl}
              alt={text}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              style={{ ...thumbStyle, objectFit: 'cover' }}
            />
          ) : (
            <div
              style={{
                ...thumbStyle,
                background: token.colorFillTertiary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                fontWeight: 700,
                color: token.colorTextTertiary,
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
      render: formatVnd,
    },
    {
      title: 'Tồn / Định mức',
      key: 'stockInfo',
      align: 'center',
      render: (_, record) => {
        const stock = Number(record.stock ?? 0);
        const minStock = Number(record.minStock ?? 10);
        return (
          <StatusTag tone={stockTone(stock, minStock)}>
            {stock} / {minStock}
          </StatusTag>
        );
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive) => (
        <StatusTag tone={isActive ? 'success' : 'default'}>{isActive ? 'Đang bán' : 'Đã ẩn'}</StatusTag>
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
          <Button size="small" onClick={() => setFormState({ product: record })}>
            Sửa
          </Button>
          <Button size="small" danger={record.isActive} onClick={() => handleToggleProductActive(record)}>
            {record.isActive ? 'Ẩn' : 'Hiện'}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <>
      {contextHolder}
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
        <div style={{ display: 'flex', gap: 10, flex: '1 1 280px', minWidth: 0, flexWrap: 'wrap' }}>
          <Input
            placeholder="Tìm tên sản phẩm (không cần gõ dấu, VD: dau, sua tuoi)..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            allowClear
            style={{ flex: '2 1 220px', minWidth: 0, maxWidth: 360 }}
          />
          <Select value={selectedCategory} onChange={(val) => setSelectedCategory(val)} style={{ minWidth: 180 }}>
            <Select.Option value="">Tất cả danh mục</Select.Option>
            {categories.map((cat) => (
              <Select.Option key={cat._id} value={cat._id}>
                {cat.name}
              </Select.Option>
            ))}
          </Select>
        </div>
        <Button type="primary" onClick={() => setFormState({ product: null })}>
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

      <BarcodeLabelModal product={barcodeProduct} onClose={() => setBarcodeProduct(null)} />

      <ProductFormModal
        open={Boolean(formState)}
        product={formState?.product || null}
        categories={categories}
        messageApi={messageApi}
        onClose={() => setFormState(null)}
        onSaved={fetchProducts}
      />
    </>
  );
}
