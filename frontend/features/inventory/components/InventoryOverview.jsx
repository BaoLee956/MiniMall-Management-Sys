'use client';

import { Alert, Button, Card, Col, Row, Statistic } from 'antd';

// Cảnh báo và KPI phía trên mọi mục của màn Kiểm kho.
export default function InventoryOverview({ pendingRestockCount, lowStockItems, fefoBatches, totalStock, onNavigate }) {
  const outOfStockCount = lowStockItems.filter((item) => item.severity === 'OUT').length;
  const expiredBatchCount = fefoBatches.filter(
    (b) => b.expirationDate && new Date(b.expirationDate) <= new Date()
  ).length;

  return (
    <>
      {pendingRestockCount > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          title={`Yêu cầu từ Quầy: Có ${pendingRestockCount} đề xuất bổ sung hàng do Thu ngân gửi đang chờ Kiểm kho xử lý!`}
          action={
            <Button size="small" type="primary" onClick={() => onNavigate('requests')}>
              Xử lý ngay
            </Button>
          }
        />
      )}
      {lowStockItems.length > 0 && (
        <Alert
          type={outOfStockCount > 0 ? 'error' : 'warning'}
          showIcon
          style={{ marginBottom: 16 }}
          title={`Cảnh báo tồn kho: Có ${lowStockItems.length} sản phẩm chạm hoặc dưới ngưỡng tối thiểu (${outOfStockCount} sản phẩm đã hết hàng)!`}
          action={
            <Button size="small" type="primary" onClick={() => onNavigate('alerts')}>
              Xem hàng cần nhập
            </Button>
          }
        />
      )}

      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Cảnh báo thiếu hàng"
              value={lowStockItems.length}
              suffix="SP"
              styles={{ content: { color: lowStockItems.length > 0 ? '#cf1322' : '#389e0d' } }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic
              title="Lô cảnh báo FEFO / Hết hạn"
              value={fefoBatches.length}
              suffix={expiredBatchCount > 0 ? `(${expiredBatchCount} hết hạn)` : 'lô'}
              styles={{ content: { color: fefoBatches.length > 0 ? '#d46b08' : '#389e0d' } }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card size="small">
            <Statistic title="Tổng số lượng tồn kho" value={totalStock || 0} />
          </Card>
        </Col>
      </Row>
    </>
  );
}
