'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Row,
  Col,
  Card,
  Statistic,
  Table,
  Button,
  Modal,
  Form,
  Input,
  Tag,
  message,
} from 'antd';
import { getApiBase, getAuthHeaders } from '@/lib/api';

const getTodayVN = () => {
  const vnTime = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 10);
};

export default function ReportsTab({ onUnauthorized }) {
  const [selectedDate, setSelectedDate] = useState(getTodayVN);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelForm] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  const fetchDailyReport = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${getApiBase()}/orders/daily?date=${selectedDate}`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        setReport(result.data);
      } else {
        messageApi.error(result.message || 'Không thể tải báo cáo ngày');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi tải báo cáo');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, messageApi, onUnauthorized]);

  useEffect(() => {
    fetchDailyReport();
  }, [fetchDailyReport]);

  const handleViewOrder = async (orderId) => {
    setDetailLoading(true);
    try {
      const response = await fetch(`${getApiBase()}/orders/${orderId}`, {
        headers: getAuthHeaders(),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        setDetailData(result.data);
      } else {
        messageApi.error(result.message || 'Không thể xem chi tiết đơn hàng');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi xem chi tiết hóa đơn');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCancelOrder = async (values) => {
    if (!detailData?.order?._id) return;
    setCancelling(true);
    try {
      const response = await fetch(`${getApiBase()}/orders/${detailData.order._id}/cancel`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ cancelReason: values.cancelReason.trim() }),
      });
      if (response.status === 401) {
        if (onUnauthorized) onUnauthorized();
        return;
      }
      const result = await response.json();
      if (response.ok && result.success) {
        messageApi.success(result.message || 'Hủy hóa đơn thành công');
        setCancelOpen(false);
        setDetailData(null);
        cancelForm.resetFields();
        fetchDailyReport();
      } else {
        messageApi.error(result.message || 'Không thể hủy hóa đơn');
      }
    } catch {
      messageApi.error('Lỗi kết nối máy chủ khi hủy hóa đơn');
    } finally {
      setCancelling(false);
    }
  };

  const paymentColumns = [
    {
      title: 'Phương thức',
      dataIndex: 'method',
      key: 'method',
      render: (m) => <Tag color="blue">{m}</Tag>,
    },
    { title: 'Số đơn', dataIndex: 'orders', key: 'orders', align: 'right' },
    {
      title: 'Tổng tiền',
      dataIndex: 'amount',
      key: 'amount',
      align: 'right',
      render: (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`,
    },
  ];

  const topProductColumns = [
    { title: 'Sản phẩm', dataIndex: 'name', key: 'name' },
    { title: 'SL bán', dataIndex: 'quantity', key: 'quantity', align: 'right' },
    {
      title: 'Doanh thu',
      dataIndex: 'revenue',
      key: 'revenue',
      align: 'right',
      render: (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`,
    },
  ];

  const orderColumns = [
    {
      title: 'Số hóa đơn',
      dataIndex: 'orderNo',
      key: 'orderNo',
      render: (orderNo, record) => <code>{orderNo || record._id}</code>,
    },
    {
      title: 'Thời gian',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-'),
    },
    {
      title: 'Thu ngân',
      dataIndex: 'cashierId',
      key: 'cashierId',
      render: (c) => c?.username || '-',
    },
    {
      title: 'Thanh toán',
      dataIndex: 'paymentMethod',
      key: 'paymentMethod',
      render: (m) => <Tag>{m}</Tag>,
    },
    {
      title: 'Tổng tiền',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      align: 'right',
      render: (v) => <strong>{Number(v || 0).toLocaleString('vi-VN')} đ</strong>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_, record) => (
        <Button size="small" onClick={() => handleViewOrder(record._id)}>
          Xem chi tiết
        </Button>
      ),
    },
  ];

  const detailColumns = [
    {
      title: 'Sản phẩm',
      dataIndex: 'productId',
      key: 'productId',
      render: (p) => p?.name || 'Sản phẩm',
    },
    { title: 'SL', dataIndex: 'quantity', key: 'quantity', align: 'right' },
    {
      title: 'Đơn giá',
      dataIndex: 'unitPrice',
      key: 'unitPrice',
      align: 'right',
      render: (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`,
    },
    {
      title: 'Thành tiền',
      dataIndex: 'subTotal',
      key: 'subTotal',
      align: 'right',
      render: (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`,
    },
  ];

  return (
    <div>
      {contextHolder}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <span style={{ fontWeight: 600 }}>Chọn ngày báo cáo:</span>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) setSelectedDate(e.target.value);
          }}
          style={{
            padding: '6px 10px',
            border: '1px solid #d9d9d9',
            borderRadius: 6,
            fontSize: 14,
          }}
        />
        <Button onClick={fetchDailyReport} loading={loading}>
          Làm mới
        </Button>
      </div>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Doanh thu (COMPLETED)"
              value={report?.totalRevenue || 0}
              suffix="đ"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Lợi nhuận gộp"
              value={report?.grossProfit || 0}
              suffix="đ"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="Số đơn hoàn thành" value={report?.totalOrders || 0} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title={`Đơn đã hủy (${Number(report?.cancelled?.amount || 0).toLocaleString('vi-VN')} đ)`}
              value={report?.cancelled?.count || 0}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={24} md={12}>
          <Card title="Theo phương thức thanh toán" size="small">
            <Table
              rowKey="method"
              columns={paymentColumns}
              dataSource={report?.byPaymentMethod || []}
              scroll={{ x: 'max-content' }}
              pagination={false}
              size="small"
              loading={loading}
            />
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="Top 5 sản phẩm bán chạy" size="small">
            <Table
              rowKey="name"
              columns={topProductColumns}
              dataSource={report?.topProducts || []}
              scroll={{ x: 'max-content' }}
              pagination={false}
              size="small"
              loading={loading}
            />
          </Card>
        </Col>
      </Row>

      <Card title="Danh sách hóa đơn hoàn thành trong ngày" size="small">
        <Table
          rowKey="_id"
          columns={orderColumns}
          dataSource={report?.orders || []}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 8 }}
          bordered
        />
      </Card>

      <Modal
        title="Chi tiết hóa đơn"
        open={Boolean(detailData) || detailLoading}
        onCancel={() => setDetailData(null)}
        footer={
          detailData?.order?.status === 'COMPLETED'
            ? [
                <Button key="close" onClick={() => setDetailData(null)}>
                  Đóng
                </Button>,
                <Button
                  key="cancel"
                  danger
                  type="primary"
                  onClick={() => setCancelOpen(true)}
                >
                  Hủy hóa đơn
                </Button>,
              ]
            : [
                <Button key="close" onClick={() => setDetailData(null)}>
                  Đóng
                </Button>,
              ]
        }
        width={650}
        style={{ maxWidth: 'calc(100vw - 24px)' }}
        destroyOnHidden
      >
        {detailData && (
          <div>
            <p style={{ marginBottom: 6 }}>
              <strong>Số hóa đơn:</strong> {detailData.order.orderNo || detailData.order._id}
            </p>
            <p style={{ marginBottom: 6 }}>
              <strong>Thu ngân:</strong> {detailData.order.cashierId?.username || '-'} —{' '}
              <strong>Trạng thái:</strong>{' '}
              <Tag color={detailData.order.status === 'COMPLETED' ? 'green' : 'red'}>
                {detailData.order.status}
              </Tag>
            </p>
            <p style={{ marginBottom: 6 }}>
              <strong>Phương thức:</strong> {detailData.order.paymentMethod}
              {detailData.order.paymentRef ? ` (Mã tham chiếu: ${detailData.order.paymentRef})` : ''}
            </p>
            {detailData.order.amountReceived !== null &&
              detailData.order.amountReceived !== undefined && (
                <p style={{ marginBottom: 6 }}>
                  <strong>Khách đưa:</strong>{' '}
                  {Number(detailData.order.amountReceived).toLocaleString('vi-VN')} đ —{' '}
                  <strong>Tiền thối:</strong>{' '}
                  {Number(detailData.order.changeAmount || 0).toLocaleString('vi-VN')} đ
                </p>
              )}
            <Table
              rowKey="_id"
              columns={detailColumns}
              dataSource={detailData.details || []}
              scroll={{ x: 'max-content' }}
              pagination={false}
              size="small"
              bordered
              style={{ marginTop: 12 }}
            />
            <div style={{ textAlign: 'right', marginTop: 12, fontSize: 16, fontWeight: 'bold' }}>
              Tổng tiền: {Number(detailData.order.totalAmount || 0).toLocaleString('vi-VN')} đ
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="Hủy hóa đơn & Hoàn kho"
        open={cancelOpen}
        onCancel={() => {
          setCancelOpen(false);
          cancelForm.resetFields();
        }}
        footer={null}
        destroyOnHidden
      >
        <Form form={cancelForm} layout="vertical" onFinish={handleCancelOrder} style={{ marginTop: 12 }}>
          <Form.Item
            name="cancelReason"
            label="Lý do hủy hóa đơn"
            rules={[{ required: true, message: 'Vui lòng nhập lý do hủy hóa đơn!' }]}
          >
            <Input.TextArea rows={3} placeholder="Nhập lý do hủy đơn (bắt buộc)" />
          </Form.Item>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <Button
              onClick={() => {
                setCancelOpen(false);
                cancelForm.resetFields();
              }}
            >
              Đóng
            </Button>
            <Button type="primary" danger htmlType="submit" loading={cancelling}>
              Xác nhận hủy đơn
            </Button>
          </div>
        </Form>
      </Modal>
    </div>
  );
}
