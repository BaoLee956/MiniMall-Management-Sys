'use client';

import { Button, Space, Table } from 'antd';
import { StatusTag, stockTone } from '@/components/ui';
import { colors } from '@/theme/theme';

// Định mức tồn tối thiểu theo sản phẩm (chỉ màn Kiểm kho).
export default function MinStockTable({ products, loading, onSetMinStock, onImport }) {
  const columns = [
    {
      title: 'Sản phẩm',
      key: 'name',
      render: (_, record) => (
        <div>
          <strong>{record.name}</strong>
          <div style={{ fontSize: 12, color: colors.textMuted }}>{record.barcode}</div>
        </div>
      ),
    },
    {
      title: 'Danh mục',
      dataIndex: 'categoryId',
      key: 'categoryId',
      render: (c) => (c?.name ? c.name : '-'),
    },
    {
      title: 'Tồn khả dụng',
      dataIndex: 'stock',
      key: 'stock',
      align: 'right',
      render: (val) => <strong>{val ?? 0}</strong>,
    },
    {
      title: 'Định mức tối thiểu',
      dataIndex: 'minStock',
      key: 'minStock',
      align: 'right',
      render: (val) => val ?? 10,
    },
    {
      title: 'Tình trạng',
      key: 'state',
      render: (_, record) => {
        const stock = Number(record.stock ?? 0);
        const minStock = Number(record.minStock ?? 10);
        const tone = stockTone(stock, minStock);
        const label = { error: 'Hết hàng', warning: 'Dưới định mức', success: 'Đủ hàng' }[tone];
        return <StatusTag tone={tone}>{label}</StatusTag>;
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_, record) => (
        <Space size="small">
          <Button size="small" onClick={() => onSetMinStock(record)}>
            Đặt định mức
          </Button>
          <Button size="small" type="primary" onClick={() => onImport(record._id)}>
            Nhập kho
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Table
      rowKey="_id"
      columns={columns}
      dataSource={products}
      loading={loading}
      scroll={{ x: 'max-content' }}
      pagination={{ pageSize: 10 }}
      bordered
    />
  );
}
