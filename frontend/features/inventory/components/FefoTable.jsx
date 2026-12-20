'use client';

import { Button, Table, theme } from 'antd';
import { StatusTag, formatVnd } from '@/components/ui';
import {
  expiryRowProps,
  formatProduct,
  getExpiryStatus,
  getFefoWindowStatus,
} from '@/features/inventory/utils';

// Lô sắp hết hạn / đã hết hạn. readOnly (Admin) có thêm cột giá nhập, nhãn cảnh báo theo số ngày
// FEFO và không có nút xuất hủy.
export default function FefoTable({ batches, loading, fefoDays, readOnly = false, pageSize = 10, onWriteOff }) {
  const { token } = theme.useToken();
  const statusOf = (record) =>
    readOnly ? getFefoWindowStatus(record.expirationDate, fefoDays) : getExpiryStatus(record.expirationDate);

  const columns = [
    { title: 'Sản phẩm', dataIndex: 'productId', key: 'productId', render: formatProduct },
    {
      title: 'Mã lô',
      dataIndex: 'batchCode',
      key: 'batchCode',
      ...(readOnly ? {} : { render: (v) => <code>{v}</code> }),
    },
    { title: 'SL còn', dataIndex: 'quantity', key: 'quantity', align: 'right' },
    ...(readOnly
      ? [{ title: 'Giá nhập', dataIndex: 'costPrice', key: 'costPrice', align: 'right', render: formatVnd }]
      : []),
    {
      title: 'Hạn sử dụng',
      dataIndex: 'expirationDate',
      key: 'expirationDate',
      render: (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : readOnly ? 'Không HSD' : '-'),
    },
    {
      title: 'Cảnh báo',
      key: 'warning',
      render: (_, record) => {
        const status = statusOf(record);
        return <StatusTag tone={status.tone}>{status.label}</StatusTag>;
      },
    },
  ];

  if (!readOnly) {
    columns.push({
      title: 'Xử lý',
      key: 'action',
      render: (_, record) => (
        <Button size="small" danger onClick={() => onWriteOff(record)}>
          Xuất hủy lô
        </Button>
      ),
    });
  }

  return (
    <Table
      rowKey="_id"
      columns={columns}
      dataSource={batches}
      loading={loading}
      scroll={{ x: 'max-content' }}
      pagination={{ pageSize }}
      bordered
      onRow={(record) => expiryRowProps(statusOf(record), token)}
    />
  );
}
