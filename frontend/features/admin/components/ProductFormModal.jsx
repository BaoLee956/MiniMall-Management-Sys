'use client';

import { useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';

// Giá trị ban đầu của form: sửa thì lấy từ sản phẩm, thêm mới thì định mức mặc định 10.
const initialValuesOf = (product) =>
  product
    ? {
        name: product.name,
        barcode: product.barcode,
        categoryId: product.categoryId?._id || product.categoryId,
        retailPrice: product.retailPrice,
        minStock: typeof product.minStock === 'number' ? product.minStock : 10,
        imageUrl: product.imageUrl || '',
      }
    : { minStock: 10 };

// Form nằm trong Modal destroyOnHidden: mỗi lần mở là một form mới với initialValues tương ứng.
function ProductForm({ product, categories, messageApi, onClose, onSaved }) {
  const [submitting, setSubmitting] = useState(false);
  const isEdit = Boolean(product);

  const handleFinish = async (values) => {
    setSubmitting(true);
    try {
      const trimmedBarcode = values.barcode ? values.barcode.trim() : '';

      const payload = {
        name: values.name.trim(),
        retailPrice: Number(values.retailPrice),
        minStock: values.minStock !== undefined && values.minStock !== null ? Number(values.minStock) : 10,
        imageUrl: values.imageUrl ? values.imageUrl.trim() : '',
        categoryId: values.categoryId,
        ...(isEdit || trimmedBarcode ? { barcode: trimmedBarcode } : {}),
      };

      const result = await apiRequest(isEdit ? `/products/${product._id}` : '/products', {
        method: isEdit ? 'PUT' : 'POST',
        body: payload,
      });
      messageApi.success(
        isEdit
          ? 'Cập nhật sản phẩm thành công!'
          : `Thêm sản phẩm thành công! Mã vạch: ${result.data?.barcode || ''}`
      );
      onClose();
      onSaved();
    } catch (error) {
      notifyApiError(messageApi, error, 'Lưu sản phẩm thất bại!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form layout="vertical" onFinish={handleFinish} initialValues={initialValuesOf(product)} style={{ marginTop: 16 }}>
      <Form.Item name="name" label="Tên sản phẩm" rules={[{ required: true, message: 'Vui lòng nhập tên sản phẩm!' }]}>
        <Input placeholder="Nhập tên sản phẩm" />
      </Form.Item>

      <Form.Item
        name="barcode"
        label={isEdit ? 'Mã vạch' : 'Mã vạch (để trống để tự sinh EAN-13)'}
        rules={isEdit ? [{ required: true, message: 'Vui lòng nhập mã vạch!' }] : []}
      >
        <Input placeholder="Để trống nếu muốn hệ thống tự sinh mã EAN-13" />
      </Form.Item>

      <Form.Item name="categoryId" label="Danh mục" rules={[{ required: true, message: 'Vui lòng chọn danh mục!' }]}>
        <Select placeholder="Chọn danh mục">
          {categories.map((category) => (
            <Select.Option key={category._id} value={category._id}>
              {category.name}
            </Select.Option>
          ))}
        </Select>
      </Form.Item>

      <Form.Item name="retailPrice" label="Giá bán" rules={[{ required: true, message: 'Vui lòng nhập giá bán!' }]}>
        <InputNumber
          style={{ width: '100%' }}
          min={0}
          placeholder="Nhập giá bán (VNĐ)"
          formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
          parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
        />
      </Form.Item>

      <Form.Item
        name="minStock"
        label="Ngưỡng cảnh báo tồn tối thiểu"
        rules={[{ required: true, message: 'Vui lòng nhập ngưỡng tồn tối thiểu!' }]}
      >
        <InputNumber style={{ width: '100%' }} min={0} precision={0} placeholder="Mặc định 10" />
      </Form.Item>

      <Form.Item name="imageUrl" label="Link hình ảnh">
        <Input placeholder="Nhập URL hình ảnh (không bắt buộc)" />
      </Form.Item>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 24 }}>
        <Button onClick={onClose}>Hủy</Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          Lưu Sản phẩm
        </Button>
      </div>
    </Form>
  );
}

// Modal thêm / sửa sản phẩm. product = null: thêm mới.
export default function ProductFormModal({ open, product, categories, messageApi, onClose, onSaved }) {
  return (
    <Modal
      title={product ? 'Cập nhật Sản phẩm' : 'Thêm Sản phẩm Mới'}
      open={open}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      {open && (
        <ProductForm
          product={product}
          categories={categories}
          messageApi={messageApi}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}
