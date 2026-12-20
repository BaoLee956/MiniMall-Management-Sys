'use client';

import { Button, Table } from 'antd';
import { StatusTag } from '@/components/ui';
import { colors } from '@/theme/theme';

// Sản phẩm chạm/dưới định mức. readOnly (Admin) giữ nhãn riêng của màn giám sát và không có nút nhập.
export default function LowStockTable({ items, loading, readOnly = false, pageSize = 10, onImport }) {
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
    { title: 'Danh mục', dataIndex: 'categoryName', key: 'categoryName' },
    {
      title: readOnly ? 'Tồn khả dụng' : 'Tồn hiện tại',
      dataIndex: 'stock',
      key: 'stock',
      align: 'right',
      render: (val) => (
        <strong
          style={{ color: val === 0 ? colors.error : colors.warning, ...(readOnly ? {} : { fontSize: 15 }) }}
        >
          {val}
        </strong>
      ),
    },
    { title: 'Định mức tối thiểu', dataIndex: 'minStock', key: 'minStock', align: 'right' },
    {
      title: readOnly ? 'Cần nhập thêm' : 'Cần nhập tối thiểu',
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
          <StatusTag tone="error">Hết hàng</StatusTag>
        ) : (
          <StatusTag tone="warning">{readOnly ? 'Sắp hết hàng' : 'Chạm ngưỡng'}</StatusTag>
        ),
    },
  ];

  if (!readOnly) {
    columns.push({
      title: 'Hành động',
      key: 'action',
      render: (_, record) => (
        <Button type="primary" size="small" onClick={() => onImport(record._id)}>
          Nhập thêm
        </Button>
      ),
    });
  }

  return (
    <Table
      rowKey="_id"
      columns={columns}
      dataSource={items}
      loading={loading}
      scroll={{ x: 'max-content' }}
      pagination={{ pageSize }}
      bordered
    />
  );
}
