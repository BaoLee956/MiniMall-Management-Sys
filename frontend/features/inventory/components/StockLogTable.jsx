'use client';

import { Table } from 'antd';
import { StatusTag } from '@/components/ui';
import { colors } from '@/theme/theme';
import { ACTION_LABELS, formatDateTime, formatProduct } from '@/features/inventory/utils';

// Thẻ kho (lịch sử biến động). readOnly (Admin) là bản rút gọn: không có cột "Trước", nhãn cột riêng.
export default function StockLogTable({ logs, loading, readOnly = false, pageSize = 12 }) {
  const columns = [
    { title: 'Thời gian', dataIndex: 'createdAt', key: 'createdAt', render: formatDateTime },
    { title: 'Sản phẩm', dataIndex: 'productId', key: 'productId', render: formatProduct },
    {
      title: 'Mã lô',
      dataIndex: 'batchCode',
      key: 'batchCode',
      ...(readOnly ? {} : { render: (v) => <code>{v}</code> }),
    },
    {
      title: 'Nghiệp vụ',
      dataIndex: 'action',
      key: 'action',
      render: (action) => {
        const cfg = ACTION_LABELS[action] || { label: action, tone: 'default' };
        return <StatusTag tone={cfg.tone}>{cfg.label}</StatusTag>;
      },
    },
    ...(readOnly ? [] : [{ title: 'Trước', dataIndex: 'previousQty', key: 'previousQty', align: 'right' }]),
    {
      title: 'Thay đổi',
      dataIndex: 'quantityChange',
      key: 'quantityChange',
      align: 'right',
      render: (v) => (
        <strong style={{ color: v > 0 ? colors.success : colors.error }}>
          {v > 0 ? `+${v}` : v}
        </strong>
      ),
    },
    { title: readOnly ? 'Tồn sau' : 'Sau', dataIndex: 'newQty', key: 'newQty', align: 'right' },
    { title: readOnly ? 'Lý do' : 'Lý do / Ghi chú', dataIndex: 'reason', key: 'reason' },
    {
      title: readOnly ? 'Người thực hiện' : 'Nhân viên',
      dataIndex: 'performedBy',
      key: 'performedBy',
      render: (u) => (u ? u.username : '-'),
    },
  ];

  return (
    <Table
      rowKey="_id"
      columns={columns}
      dataSource={logs}
      loading={loading}
      scroll={{ x: 'max-content' }}
      pagination={{ pageSize }}
      bordered
    />
  );
}
