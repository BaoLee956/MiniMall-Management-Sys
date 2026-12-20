'use client';

import { useState } from 'react';
import { Row, Col, Card, Table, Button, Tag, message, theme } from 'antd';
import { apiRequest, notifyApiError } from '@/lib/api';
import { useApiData } from '@/lib/useAsync';
import { MoneyText, StatCard, formatVnd } from '@/components/ui';
import OrderDetailModal from '@/features/admin/components/OrderDetailModal';

const getTodayVN = () => {
  const vnTime = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 10);
};

export default function ReportsTab() {
  const [selectedDate, setSelectedDate] = useState(getTodayVN);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();
  const { token } = theme.useToken();

  const {
    data: report,
    loading,
    reload: fetchDailyReport,
  } = useApiData('/orders/daily', {
    query: { date: selectedDate },
    messageApi,
    errorMessage: 'Không thể tải báo cáo ngày',
    initialData: null,
  });

  const handleViewOrder = async (orderId) => {
    setDetailLoading(true);
    try {
      const result = await apiRequest(`/orders/${orderId}`);
      setDetailData(result.data);
    } catch (error) {
      notifyApiError(messageApi, error, 'Không thể xem chi tiết đơn hàng');
    } finally {
      setDetailLoading(false);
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
      render: formatVnd,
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
      render: formatVnd,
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
      render: (v) => <MoneyText value={v} strong />,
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
            border: `1px solid ${token.colorBorder}`,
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
          <StatCard title="Doanh thu (COMPLETED)" value={report?.totalRevenue} money />
        </Col>
        <Col xs={24} sm={12} md={6}>
          <StatCard title="Lợi nhuận gộp" value={report?.grossProfit} money />
        </Col>
        <Col xs={24} sm={12} md={6}>
          <StatCard title="Số đơn hoàn thành" value={report?.totalOrders} />
        </Col>
        <Col xs={24} sm={12} md={6}>
          <StatCard
            title={`Đơn đã hủy (${formatVnd(report?.cancelled?.amount)})`}
            value={report?.cancelled?.count}
          />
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

      <OrderDetailModal
        detailData={detailData}
        loading={detailLoading}
        messageApi={messageApi}
        onClose={() => setDetailData(null)}
        onCancelled={() => {
          setDetailData(null);
          fetchDailyReport();
        }}
      />
    </div>
  );
}
