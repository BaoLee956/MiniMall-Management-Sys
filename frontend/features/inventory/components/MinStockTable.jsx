'use client';

import { Button, Space, Table, Tag } from 'antd';

// Định mức tồn tối thiểu theo sản phẩm (chỉ màn Kiểm kho).
export default function MinStockTable({ products, loading, onSetMinStock, onImport }) {
  const columns = [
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
        if (stock === 0) return <Tag color="red">Hết hàng</Tag>;
        if (stock <= minStock) return <Tag color="orange">Dưới định mức</Tag>;
        return <Tag color="green">Đủ hàng</Tag>;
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
