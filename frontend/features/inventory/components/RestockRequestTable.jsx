'use client';

import { Button, Space, Table, Tag } from 'antd';
import { StatusTag, restockStatusTone } from '@/components/ui';
import { colors } from '@/theme/theme';
import { formatDateTime, formatProduct } from '@/features/inventory/utils';

const requestedByColumn = {
  title: 'Thu ngân báo',
  dataIndex: 'requestedBy',
  key: 'requestedBy',
  render: (u) => (u ? <Tag color="cyan">{u.username}</Tag> : '-'),
};

const statusColumn = {
  title: 'Trạng thái',
  dataIndex: 'status',
  key: 'status',
  render: (status) => (
    <StatusTag tone={restockStatusTone(status)}>
      {status === 'PENDING' ? 'Chờ nhập' : status === 'FULFILLED' ? 'Đã nhập bổ sung' : 'Từ chối'}
    </StatusTag>
  ),
};

// Mã lô đã nhập (nếu có) và ghi chú kết quả.
const Resolution = ({ record, note }) => (
  <div style={{ fontSize: 12 }}>
    {record.fulfilledBatchCode && <code>{record.fulfilledBatchCode}</code>}
    <div>{note || '-'}</div>
  </div>
);

// Admin theo dõi phối hợp Quầy - Kho: ai xử lý, khi nào gửi.
const monitorColumns = [
  { title: 'Sản phẩm', dataIndex: 'productId', key: 'productId', render: formatProduct },
  requestedByColumn,
  { title: 'SL đề xuất', dataIndex: 'requestedQuantity', key: 'requestedQuantity', align: 'right' },
  {
    title: 'Kiểm kho xử lý',
    dataIndex: 'fulfilledBy',
    key: 'fulfilledBy',
    render: (u) => (u ? <Tag color="purple">{u.username}</Tag> : '-'),
  },
  {
    title: 'Mã lô / Ghi chú',
    key: 'note',
    render: (_, record) => <Resolution record={record} note={record.resolutionNote || record.note} />,
  },
  statusColumn,
  { title: 'Thời gian gửi', dataIndex: 'createdAt', key: 'createdAt', render: formatDateTime },
];

const buildManageColumns = ({ onFulfill, onReject }) => [
  {
    title: 'Sản phẩm',
    dataIndex: 'productId',
    key: 'productId',
    render: (p) => (
      <div>
        <strong>{p?.name || '-'}</strong>
        {p?.barcode && <div style={{ fontSize: 12, color: colors.textMuted }}>{p.barcode}</div>}
      </div>
    ),
  },
  requestedByColumn,
  { title: 'Tồn lúc báo', dataIndex: 'stockAtRequest', key: 'stockAtRequest', align: 'right' },
  {
    title: 'SL đề xuất',
    dataIndex: 'requestedQuantity',
    key: 'requestedQuantity',
    align: 'right',
    render: (v) => <strong>{v}</strong>,
  },
  { title: 'Ghi chú từ quầy', dataIndex: 'note', key: 'note' },
  statusColumn,
  {
    title: 'Xử lý / Phản hồi',
    key: 'resolution',
    render: (_, record) => {
      if (record.status === 'PENDING') {
        return (
          <Space size="small">
            <Button type="primary" size="small" onClick={() => onFulfill(record)}>
              Nhập hàng ngay
            </Button>
            <Button size="small" danger onClick={() => onReject(record)}>
              Từ chối
            </Button>
          </Space>
        );
      }
      return <Resolution record={record} note={record.resolutionNote} />;
    },
  },
];

// Đề xuất nhập hàng từ Quầy. readOnly (Admin) dùng bộ cột giám sát, không có nút xử lý.
export default function RestockRequestTable({
  requests,
  loading,
  readOnly = false,
  pageSize = 10,
  onFulfill,
  onReject,
}) {
  return (
    <Table
      rowKey="_id"
      columns={readOnly ? monitorColumns : buildManageColumns({ onFulfill, onReject })}
      dataSource={requests}
      loading={loading}
      scroll={{ x: 'max-content' }}
      pagination={{ pageSize }}
      bordered
    />
  );
}
