'use client';

import { useState } from 'react';
import { Alert, Button, Card, Col, Row, Select, Statistic, Tag, message } from 'antd';
import LowStockTable from '@/features/inventory/components/LowStockTable';
import FefoTable from '@/features/inventory/components/FefoTable';
import BatchTable from '@/features/inventory/components/BatchTable';
import RestockRequestTable from '@/features/inventory/components/RestockRequestTable';
import StockLogTable from '@/features/inventory/components/StockLogTable';
import { useInventoryData } from '@/features/inventory/hooks/useInventoryData';

// Tab "Giám sát kho" của Admin: chỉ xem, mọi nghiệp vụ kho do tài khoản Kiểm kho thực hiện.
export default function InventoryTab() {
  const [fefoDays, setFefoDays] = useState(30);
  const [messageApi, contextHolder] = message.useMessage();
  const {
    fefoBatches,
    batchesData: stockData,
    lowStockItems,
    logs,
    restockRequests,
    restockSummary,
    loading,
    reload,
  } = useInventoryData({
    messageApi,
    fefoDays,
    logLimit: 30,
    restockLimit: 30,
    withSummary: true,
    partialOnNetworkError: true,
  });

  const outOfStockCount = lowStockItems.filter((item) => item.severity === 'OUT').length;

  return (
    <div>
      {contextHolder}
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        title="Chế độ xem giám sát của Admin"
        description="Admin theo dõi tồn kho, thiếu hàng và cảnh báo FEFO. Việc nhập kho, kiểm kê điều chỉnh và xuất hủy do tài khoản Kiểm kho thực hiện."
      />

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
          <Button onClick={reload} loading={loading}>
            Làm mới
          </Button>
        </div>
      </div>

      <Card
        title={`Cảnh báo thiếu hàng (${lowStockItems.length} sản phẩm chạm/dưới định mức)`}
        size="small"
        style={{ marginBottom: 16 }}
      >
        <LowStockTable items={lowStockItems} loading={loading} readOnly pageSize={6} />
      </Card>

      <Card
        title={`Cảnh báo lô hàng sắp hết hạn / đã hết hạn (${fefoDays} ngày)`}
        size="small"
        style={{ marginBottom: 16 }}
      >
        <FefoTable batches={fefoBatches} loading={loading} fefoDays={fefoDays} readOnly pageSize={6} />
      </Card>

      <Card
        title="Danh sách lô hàng khả dụng trong kho"
        size="small"
        style={{ marginBottom: 16 }}
      >
        <BatchTable batches={stockData.batches || []} loading={loading} readOnly pageSize={8} />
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
        <RestockRequestTable requests={restockRequests} loading={loading} readOnly pageSize={6} />
      </Card>

      <Card title="Nhật ký thao tác kho gần đây" size="small">
        <StockLogTable logs={logs} loading={loading} readOnly pageSize={6} />
      </Card>
    </div>
  );
}
