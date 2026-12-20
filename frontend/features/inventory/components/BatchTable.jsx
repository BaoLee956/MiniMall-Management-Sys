'use client';

import { Button, Space, Table, theme } from 'antd';
import { StatusTag, formatVnd } from '@/components/ui';
import { expiryRowProps, formatProduct, getExpiryStatus } from '@/features/inventory/utils';

// Lô hàng trong kho. readOnly (Admin): không có cột trạng thái HSD, nút nghiệp vụ và tô màu dòng.
export default function BatchTable({ batches, loading, readOnly = false, pageSize = 10, onStocktake, onWriteOff }) {
  const { token } = theme.useToken();
  const columns = [
    { title: 'Sản phẩm', dataIndex: 'productId', key: 'productId', render: formatProduct },
    {
      title: 'Mã lô',
      dataIndex: 'batchCode',
      key: 'batchCode',
      ...(readOnly ? {} : { render: (v) => <code>{v}</code> }),
    },
    { title: 'SL tồn', dataIndex: 'quantity', key: 'quantity', align: 'right' },
    { title: 'Giá vốn', dataIndex: 'costPrice', key: 'costPrice', align: 'right', render: formatVnd },
    {
      title: 'Hạn sử dụng',
      dataIndex: 'expirationDate',
      key: 'expirationDate',
      render: (v) => (v ? new Date(v).toLocaleDateString('vi-VN') : 'Không có HSD'),
    },
  ];

  if (!readOnly) {
    columns.push(
      {
        title: 'Trạng thái HSD',
        key: 'status',
        render: (_, record) => {
          const status = getExpiryStatus(record.expirationDate);
          return <StatusTag tone={status.tone}>{status.label}</StatusTag>;
        },
      },
      {
        title: 'Nghiệp vụ kho',
        key: 'actions',
        render: (_, record) => (
          <Space size="small" wrap>
            <Button size="small" onClick={() => onStocktake(record)}>
              Kiểm kê
            </Button>
            <Button size="small" danger onClick={() => onWriteOff(record)}>
              Xuất hủy
            </Button>
          </Space>
        ),
      }
    );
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
      {...(readOnly ? {} : { onRow: (record) => expiryRowProps(getExpiryStatus(record.expirationDate), token) })}
    />
  );
}
