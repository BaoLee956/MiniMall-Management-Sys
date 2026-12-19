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
  Tag,
  Card,
  Statistic,
  message,
} from 'antd';

const API_BASE = 'http://127.0.0.1:5000/api';

export default function InventoryTab({ products, onUnauthorized }) {
  const [fefoBatches, setFefoBatches] = useState([]);
  const [stockData, setStockData] = useState({ totalStock: 0, batches: [] });
  const [fefoDays, setFefoDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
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

  const fetchInventoryData = useCallback(async () => {
    setLoading(true);
    try {
      const [fefoRes, stockRes] = await Promise.all([
        fetch(`${API_BASE}/inventory/fefo?days=${fefoDays}`, { headers: getAuthHeaders() }),
        fetch(`${API_BASE}/inventory`, { headers: getAuthHeaders() }),
      ]);

      if (fefoRes.status === 401 || stockRes.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const fefoResult = await fefoRes.json();
      const stockResult = await stockRes.json();

      if (fefoRes.ok && fefoResult.success) {
        setFefoBatches(fefoResult.data || []);
      }
      if (stockRes.ok && stockResult.success) {
        setStockData(stockResult.data || { totalStock: 0, batches: [] });
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi tải dữ liệu kho');
    } finally {
      setLoading(false);
    }
  }, [fefoDays, messageApi, onUnauthorized]);

  useEffect(() => {
    fetchInventoryData();
  }, [fetchInventoryData]);

  const handleImport = async (values) => {
    setSubmitting(true);
    try {
      const payload = {
        productId: values.productId,
        batchCode: values.batchCode.trim(),
        quantity: Number(values.quantity),
        costPrice: Number(values.costPrice),
        expirationDate: values.expirationDate ? values.expirationDate : null,
      };

      const response = await fetch(`${API_BASE}/inventory/import`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });

      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Nhập kho thành công!');
        setImportOpen(false);
        form.resetFields();
        fetchInventoryData();
      } else {
        messageApi.error(result.message || 'Nhập kho thất bại!');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi nhập kho!');
    } finally {
      setSubmitting(false);
    }
  };

  const getExpiryStatus = (expDate) => {
    const now = Date.now();
    const expTime = new Date(expDate).getTime();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (expTime <= now) {
      return { label: 'Đã hết hạn', color: 'red', bg: '#fff1f0' };
    }
    if (expTime <= now + sevenDaysMs) {
      return { label: 'Sắp hết hạn (<= 7 ngày)', color: 'orange', bg: '#fffbe6' };
    }
    return { label: `Hết hạn trong ${fefoDays} ngày`, color: 'blue', bg: '' };
  };

  const fefoColumns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
    },
    { title: 'Mã lô', dataIndex: 'batchCode', key: 'batchCode' },
    { title: 'SL còn', dataIndex: 'quantity', key: 'quantity', align: 'right' },
    {
      title: 'Giá nhập',
      dataIndex: 'costPrice',
      key: 'costPrice',
      align: 'right',
      render: (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`,
    },
    {
      title: 'Hạn sử dụng',
      dataIndex: 'expirationDate',
      key: 'expirationDate',
      render: (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : 'Không HSD'),
    },
    {
      title: 'Cảnh báo',
      key: 'warning',
      render: (_, record) => {
        const status = getExpiryStatus(record.expirationDate);
        return <Tag color={status.color}>{status.label}</Tag>;
      },
    },
  ];

  const stockColumns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
    },
    { title: 'Mã lô', dataIndex: 'batchCode', key: 'batchCode' },
    { title: 'SL tồn', dataIndex: 'quantity', key: 'quantity', align: 'right' },
    {
      title: 'Giá vốn',
      dataIndex: 'costPrice',
      key: 'costPrice',
      align: 'right',
      render: (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`,
    },
    {
      title: 'Hạn sử dụng',
      dataIndex: 'expirationDate',
      key: 'expirationDate',
      render: (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : 'Không có HSD'),
    },
  ];

  return (
    <div>
      {contextHolder}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span>Ngưỡng cảnh báo FEFO:</span>
          <Select value={fefoDays} onChange={(v) => setFefoDays(v)} style={{ width: 140 }}>
            <Select.Option value={7}>7 ngày tới</Select.Option>
            <Select.Option value={30}>30 ngày tới</Select.Option>
            <Select.Option value={90}>90 ngày tới</Select.Option>
          </Select>
          <Button onClick={fetchInventoryData} loading={loading}>
            Làm mới
          </Button>
        </div>
        <Button type="primary" onClick={() => setImportOpen(true)}>
          Nhập kho theo lô
        </Button>
      </div>

      <Card
        title={`Cảnh báo lô hàng sắp hết hạn / đã hết hạn (${fefoDays} ngày)`}
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Table
          rowKey="_id"
          columns={fefoColumns}
          dataSource={fefoBatches}
          loading={loading}
          pagination={{ pageSize: 6 }}
          bordered
          onRow={(record) => {
            const status = getExpiryStatus(record.expirationDate);
            return status.bg ? { style: { backgroundColor: status.bg } } : {};
          }}
        />
      </Card>

      <Card
        title="Danh sách lô hàng khả dụng trong kho"
        size="small"
        extra={<Statistic title="Tổng tồn khả dụng" value={stockData.totalStock || 0} />}
      >
        <Table
          rowKey="_id"
          columns={stockColumns}
          dataSource={stockData.batches || []}
          loading={loading}
          pagination={{ pageSize: 8 }}
          bordered
        />
      </Card>

      <Modal
        title="Nhập kho theo lô"
        open={importOpen}
        onCancel={() => {
          setImportOpen(false);
          form.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" onFinish={handleImport} style={{ marginTop: 12 }}>
          <Form.Item
            name="productId"
            label="Sản phẩm"
            rules={[{ required: true, message: 'Vui lòng chọn sản phẩm!' }]}
          >
            <Select showSearch optionFilterProp="children" placeholder="Chọn sản phẩm">
              {products.map((p) => (
                <Select.Option key={p._id} value={p._id}>
                  {p.name} ({p.barcode})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            name="batchCode"
            label="Mã lô hàng"
            rules={[{ required: true, message: 'Vui lòng nhập mã lô hàng!' }]}
          >
            <Input placeholder="Ví dụ: LO-202612-01" />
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

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button
              onClick={() => {
                setImportOpen(false);
                form.resetFields();
              }}
            >
              Hủy
            </Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Lưu phiếu nhập
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
