'use client';

import { useState } from 'react';
import { Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';

// Phiếu nhập kho theo lô. Mở khi có initialValues (sản phẩm chọn sẵn nếu bấm từ một dòng).
export default function ImportBatchModal({ initialValues, products, messageApi, onClose, onDone }) {
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      const result = await apiRequest('/inventory/import', {
        method: 'POST',
        body: {
          productId: values.productId,
          batchCode: values.batchCode.trim(),
          quantity: Number(values.quantity),
          costPrice: Number(values.costPrice),
          expirationDate: values.expirationDate ? values.expirationDate : null,
          reason: values.reason ? values.reason.trim() : 'Nhập kho lô mới',
        },
      });
      messageApi.success(result.message || 'Nhập kho thành công!');
      onClose();
      onDone();
    } catch (error) {
      notifyApiError(messageApi, error, 'Nhập kho thất bại!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Nhập kho theo lô"
      open={Boolean(initialValues)}
      onCancel={onClose}
      footer={null}
      destroyOnHidden
    >
      <Form
        layout="vertical"
        initialValues={initialValues ?? undefined}
        onFinish={handleSubmit}
        style={{ marginTop: 12 }}
      >
        <Form.Item
          name="productId"
          label="Sản phẩm"
          rules={[{ required: true, message: 'Vui lòng chọn sản phẩm!' }]}
        >
          <Select showSearch optionFilterProp="children" placeholder="Chọn sản phẩm">
            {products.map((p) => (
              <Select.Option key={p._id} value={p._id}>
                {p.name} ({p.barcode}) - Tồn: {p.stock ?? 0}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="batchCode"
          label="Mã lô hàng"
          rules={[{ required: true, message: 'Vui lòng nhập mã lô hàng!' }]}
        >
          <Input placeholder="Ví dụ: LO-20261219-101" />
        </Form.Item>

        <Form.Item
          name="quantity"
          label="Số lượng nhập"
          rules={[{ required: true, message: 'Vui lòng nhập số lượng!' }]}
        >
          <InputNumber style={{ width: '100%' }} min={1} precision={0} placeholder="Nhập số lượng" />
        </Form.Item>

        <Form.Item
          name="costPrice"
          label="Giá vốn đơn vị (VNĐ)"
          rules={[{ required: true, message: 'Vui lòng nhập giá vốn!' }]}
        >
          <InputNumber
            style={{ width: '100%' }}
            min={0}
            placeholder="Nhập giá vốn"
            formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={(value) => value.replace(/\$\s?|(,*)/g, '')}
          />
        </Form.Item>

        <Form.Item name="expirationDate" label="Hạn sử dụng (để trống nếu không có)">
          <Input type="date" />
        </Form.Item>

        <Form.Item name="reason" label="Ghi chú phiếu nhập">
          <Input placeholder="Ví dụ: Nhập bổ sung hàng tuần" />
        </Form.Item>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <Button onClick={onClose}>Hủy</Button>
          <Button type="primary" htmlType="submit" loading={submitting}>
            Lưu phiếu nhập
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
