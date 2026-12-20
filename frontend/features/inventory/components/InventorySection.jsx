'use client';

import { Button, Card, Input, Select, Space, Switch } from 'antd';
import LowStockTable from '@/features/inventory/components/LowStockTable';
import BatchTable from '@/features/inventory/components/BatchTable';
import FefoTable from '@/features/inventory/components/FefoTable';
import MinStockTable from '@/features/inventory/components/MinStockTable';
import StockLogTable from '@/features/inventory/components/StockLogTable';
import RestockRequestTable from '@/features/inventory/components/RestockRequestTable';

// Nội dung của mục đang chọn trên màn Kiểm kho: thẻ có bộ lọc + bảng tương ứng.
export default function InventorySection({ activeMenu, data, filters, actions }) {
  const { loading, reload } = data;

  const refreshButton = (
    <Button onClick={reload} loading={loading}>
      Làm mới
    </Button>
  );
  const importButton = (
    <Button type="primary" onClick={() => actions.openImport()}>
      Nhập kho theo lô
    </Button>
  );

  if (activeMenu === 'requests') {
    const filteredRequests = filters.restockStatus
      ? data.restockRequests.filter((r) => r.status === filters.restockStatus)
      : data.restockRequests;

    return (
      <Card
        title="Danh sách đề xuất nhập bổ sung từ Thu ngân"
        size="small"
        extra={
          <Space wrap>
            <Select value={filters.restockStatus} onChange={filters.setRestockStatus} style={{ width: 165 }}>
              <Select.Option value="">Tất cả trạng thái</Select.Option>
              <Select.Option value="PENDING">Đang chờ xử lý</Select.Option>
              <Select.Option value="FULFILLED">Đã nhập bổ sung</Select.Option>
              <Select.Option value="REJECTED">Đã từ chối</Select.Option>
            </Select>
            {refreshButton}
          </Space>
        }
      >
        <RestockRequestTable
          requests={filteredRequests}
          loading={loading}
          onFulfill={actions.openFulfill}
          onReject={actions.openReject}
        />
      </Card>
    );
  }

  if (activeMenu === 'batches') {
    return (
      <Card
        title="Danh sách Lô hàng trong kho"
        size="small"
        extra={
          <Space wrap>
            <span>Hiện cả lô đã hết hạn:</span>
            <Switch checked={filters.includeExpired} onChange={filters.setIncludeExpired} />
            {refreshButton}
            {importButton}
          </Space>
        }
      >
        <BatchTable
          batches={data.batchesData.batches || []}
          loading={loading}
          onStocktake={actions.openStocktake}
          onWriteOff={actions.openWriteOff}
        />
      </Card>
    );
  }

  if (activeMenu === 'fefo') {
    return (
      <Card
        title={`Cảnh báo lô hàng sắp hết hạn / đã hết hạn (${filters.fefoDays} ngày)`}
        size="small"
        extra={
          <Space wrap>
            <Select value={filters.fefoDays} onChange={filters.setFefoDays} style={{ width: 140 }}>
              <Select.Option value={7}>7 ngày tới</Select.Option>
              <Select.Option value={30}>30 ngày tới</Select.Option>
              <Select.Option value={90}>90 ngày tới</Select.Option>
            </Select>
            {refreshButton}
          </Space>
        }
      >
        <FefoTable
          batches={data.fefoBatches}
          loading={loading}
          fefoDays={filters.fefoDays}
          onWriteOff={actions.openWriteOff}
        />
      </Card>
    );
  }

  if (activeMenu === 'thresholds') {
    return (
      <Card
        title="Định mức tồn kho tối thiểu theo sản phẩm"
        size="small"
        extra={
          <Space wrap>
            <Input
              placeholder="Tìm tên sản phẩm (không cần gõ dấu)..."
              value={filters.productSearch}
              onChange={(e) => filters.setProductSearch(e.target.value)}
              allowClear
              style={{ width: 260 }}
            />
            {refreshButton}
          </Space>
        }
      >
        <MinStockTable
          products={data.products}
          loading={loading}
          onSetMinStock={actions.openMinStock}
          onImport={actions.openImport}
        />
      </Card>
    );
  }

  if (activeMenu === 'logs') {
    return (
      <Card
        title="Thẻ kho - Lịch sử biến động"
        size="small"
        extra={
          <Space wrap>
            <Select value={filters.logAction} onChange={filters.setLogAction} style={{ width: 160 }}>
              <Select.Option value="">Tất cả nghiệp vụ</Select.Option>
              <Select.Option value="IMPORT">Nhập kho</Select.Option>
              <Select.Option value="ADJUST">Kiểm kê</Select.Option>
              <Select.Option value="DISPOSE">Xuất hủy</Select.Option>
            </Select>
            {refreshButton}
          </Space>
        }
      >
        <StockLogTable logs={data.logs} loading={loading} />
      </Card>
    );
  }

  return (
    <Card
      title="Danh sách sản phẩm chạm ngưỡng hoặc hết hàng"
      size="small"
      extra={
        <Space>
          {refreshButton}
          {importButton}
        </Space>
      }
    >
      <LowStockTable items={data.lowStockItems} loading={loading} onImport={actions.openImport} />
    </Card>
  );
}
