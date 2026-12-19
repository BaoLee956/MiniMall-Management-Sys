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
  Alert,
  Row,
  Col,
  message,
} from 'antd';
import { getApiBase, getAuthHeaders } from '@/lib/api';

const ACTION_LABELS = {
  IMPORT: { label: 'Nhập kho', color: 'green' },
  ADJUST: { label: 'Kiểm kê', color: 'blue' },
  DISPOSE: { label: 'Xuất hủy', color: 'red' },
};

export default function InventoryTab({ products, readOnly = false, onUnauthorized }) {
  const [fefoBatches, setFefoBatches] = useState([]);
  const [stockData, setStockData] = useState({ totalStock: 0, batches: [] });
  const [lowStockItems, setLowStockItems] = useState([]);
  const [logs, setLogs] = useState([]);
  const [restockRequests, setRestockRequests] = useState([]);
  const [restockSummary, setRestockSummary] = useState({
    totalRequests: 0,
    pendingCount: 0,
    fulfilledCount: 0,
    rejectedCount: 0,
    avgLeadTimeMinutes: 0,
  });
  const [fefoDays, setFefoDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  const fetchInventoryData = useCallback(async () => {
    setLoading(true);
    try {
      const apiBase = getApiBase();
      const [fefoRes, stockRes, lowRes, logsRes, restockRes, restockSummaryRes] = await Promise.all([
        fetch(`${apiBase}/inventory/fefo?days=${fefoDays}`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/inventory`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/inventory/low-stock`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/inventory/logs?limit=30`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/restock-requests?limit=30`, { headers: getAuthHeaders() }),
        fetch(`${apiBase}/restock-requests/summary`, { headers: getAuthHeaders() }),
      ]);

      if (
        fefoRes.status === 401 ||
        stockRes.status === 401 ||
        lowRes.status === 401 ||
        logsRes.status === 401 ||
        restockRes.status === 401 ||
        restockSummaryRes.status === 401
      ) {
        if (onUnauthorized) onUnauthorized();
        return;
      }

      const [fefoResult, stockResult, lowResult, logsResult, restockResult, restockSummaryResult] =
        await Promise.all([
          fefoRes.json(),
          stockRes.json(),
          lowRes.json(),
          logsRes.json(),
          restockRes.json(),
          restockSummaryRes.json(),
        ]);

      if (fefoRes.ok && fefoResult.success) {
        setFefoBatches(fefoResult.data || []);
      }
      if (stockRes.ok && stockResult.success) {
        setStockData(stockResult.data || { totalStock: 0, batches: [] });
      }
      if (lowRes.ok && lowResult.success) {
        setLowStockItems(lowResult.data || []);
      }
      if (logsRes.ok && logsResult.success) {
        setLogs(logsResult.data || []);
      }
      if (restockRes.ok && restockResult.success) {
        setRestockRequests(restockResult.data || []);
      }
      if (restockSummaryRes.ok && restockSummaryResult.success && restockSummaryResult.data) {
        setRestockSummary(restockSummaryResult.data);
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

      const response = await fetch(`${getApiBase()}/inventory/import`, {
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

  const lowStockColumns = [
    {
      title: 'Sản phẩm',
      key: 'name',
      render: (_, record) => (
        <div>
          <strong>{record.name}</strong>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>{record.barcode}</div>
        </div>
      ),
    },
    { title: 'Danh mục', dataIndex: 'categoryName', key: 'categoryName' },
    {
      title: 'Tồn khả dụng',
      dataIndex: 'stock',
      key: 'stock',
      align: 'right',
      render: (val) => (
        <strong style={{ color: val === 0 ? '#cf1322' : '#d46b08' }}>{val}</strong>
      ),
    },
    { title: 'Định mức tối thiểu', dataIndex: 'minStock', key: 'minStock', align: 'right' },
    {
      title: 'Cần nhập thêm',
      dataIndex: 'shortage',
      key: 'shortage',
      align: 'right',
      render: (val) => <strong>{val}</strong>,
    },
    {
      title: 'Mức độ',
      dataIndex: 'severity',
      key: 'severity',
      render: (severity) =>
        severity === 'OUT' ? (
          <Tag color="red">Hết hàng</Tag>
        ) : (
          <Tag color="orange">Sắp hết hàng</Tag>
        ),
    },
  ];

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

  const logColumns = [
    {
      title: 'Thời gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-'),
    },
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
    },
    { title: 'Mã lô', dataIndex: 'batchCode', key: 'batchCode' },
    {
      title: 'Nghiệp vụ',
      dataIndex: 'action',
      key: 'action',
      render: (action) => {
        const cfg = ACTION_LABELS[action] || { label: action, color: 'default' };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      title: 'Thay đổi',
      dataIndex: 'quantityChange',
      key: 'quantityChange',
      align: 'right',
      render: (v) => (
        <strong style={{ color: v > 0 ? '#389e0d' : '#cf1322' }}>
          {v > 0 ? `+${v}` : v}
        </strong>
      ),
    },
    { title: 'Tồn sau', dataIndex: 'newQty', key: 'newQty', align: 'right' },
    { title: 'Lý do', dataIndex: 'reason', key: 'reason' },
    {
      title: 'Người thực hiện',
      dataIndex: 'performedBy',
      key: 'performedBy',
      render: (u) => (u ? u.username : '-'),
    },
  ];

  const restockColumns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
    },
    {
      title: 'Thu ngân báo',
      dataIndex: 'requestedBy',
      key: 'requestedBy',
      render: (u) => (u ? <Tag color="cyan">{u.username}</Tag> : '-'),
    },
    { title: 'SL đề xuất', dataIndex: 'requestedQuantity', key: 'requestedQuantity', align: 'right' },
    {
      title: 'Kiểm kho xử lý',
      dataIndex: 'fulfilledBy',
      key: 'fulfilledBy',
      render: (u) => (u ? <Tag color="purple">{u.username}</Tag> : '-'),
    },
    {
      title: 'Mã lô / Ghi chú',
      key: 'note',
      render: (_, record) => (
        <div style={{ fontSize: 12 }}>
          {record.fulfilledBatchCode && <code>{record.fulfilledBatchCode}</code>}
          <div>{record.resolutionNote || record.note || '-'}</div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        if (status === 'PENDING') return <Tag color="gold">Chờ nhập</Tag>;
        if (status === 'FULFILLED') return <Tag color="green">Đã nhập bổ sung</Tag>;
        return <Tag color="red">Từ chối</Tag>;
      },
    },
    {
      title: 'Thời gian gửi',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-'),
    },
  ];

  const outOfStockCount = lowStockItems.filter((item) => item.severity === 'OUT').length;

  return (
    <div>
      {contextHolder}
      {readOnly && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          title="Chế độ xem giám sát của Admin"
          description="Admin theo dõi tồn kho, thiếu hàng và cảnh báo FEFO. Việc nhập kho, kiểm kê điều chỉnh và xuất hủy do tài khoản Kiểm kho thực hiện."
        />
      )}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic title="Tổng tồn khả dụng" value={stockData.totalStock || 0} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Sản phẩm dưới định mức / Hết hàng"
              value={lowStockItems.length}
              suffix={outOfStockCount > 0 ? `(${outOfStockCount} hết)` : ''}
              styles={{ content: { color: lowStockItems.length > 0 ? '#cf1322' : '#389e0d' } }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title={`Lô cảnh báo FEFO (${fefoDays} ngày)`}
              value={fefoBatches.length}
              styles={{ content: { color: fefoBatches.length > 0 ? '#d46b08' : '#389e0d' } }}
            />
          </Card>
        </Col>
      </Row>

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
        {!readOnly && (
          <Button type="primary" onClick={() => setImportOpen(true)}>
            Nhập kho theo lô
          </Button>
        )}
      </div>

      <Card
        title={`Cảnh báo thiếu hàng (${lowStockItems.length} sản phẩm chạm/dưới định mức)`}
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Table
          rowKey="_id"
          columns={lowStockColumns}
          dataSource={lowStockItems}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 6 }}
          bordered
        />
      </Card>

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
          scroll={{ x: 'max-content' }}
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
        style={{ marginBottom: 16 }}
      >
        <Table
          rowKey="_id"
          columns={stockColumns}
          dataSource={stockData.batches || []}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 8 }}
          bordered
        />
      </Card>

      <Card
        title="Theo dõi phối hợp Quầy (Thu ngân) - Kiểm kho"
        size="small"
        style={{ marginBottom: 16 }}
        extra={
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Tag color="gold">Chờ xử lý: {restockSummary.pendingCount}</Tag>
            <Tag color="green">Đã đáp ứng: {restockSummary.fulfilledCount}</Tag>
            <Tag color="red">Từ chối: {restockSummary.rejectedCount}</Tag>
            <Tag color="blue">TB xử lý: {restockSummary.avgLeadTimeMinutes} phút</Tag>
          </div>
        }
      >
        <Table
          rowKey="_id"
          columns={restockColumns}
          dataSource={restockRequests}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 6 }}
          bordered
        />
      </Card>

      <Card title="Nhật ký thao tác kho gần đây" size="small">
        <Table
          rowKey="_id"
          columns={logColumns}
          dataSource={logs}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 6 }}
          bordered
        />
      </Card>

      {!readOnly && (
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
      )}
    </div>
  );
}
