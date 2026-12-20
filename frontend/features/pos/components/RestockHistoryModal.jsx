'use client';

import { Button, Modal, Table, Tag } from 'antd';

// Theo dõi các đề xuất nhập hàng đã gửi và phản hồi từ Kiểm kho.
export default function RestockHistoryModal({ open, onClose, onRefresh, restockRequests, isMobile }) {
  return (
    <Modal
      title="Theo dõi đề xuất nhập hàng gửi Kiểm kho"
      open={open}
      onCancel={onClose}
      footer={[
        <Button
          key="refresh"
          onClick={onRefresh}
        >
          Làm mới tồn & trạng thái
        </Button>,
        <Button key="close" type="primary" onClick={onClose}>
          Đóng
        </Button>,
      ]}
      width={isMobile ? '95%' : 780}
      style={{ maxWidth: 'calc(100vw - 24px)' }}
      destroyOnHidden
    >
      <Table
        rowKey="_id"
        size="small"
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 6 }}
        dataSource={restockRequests}
        columns={[
          {
            title: 'Sản phẩm',
            dataIndex: 'productId',
            key: 'productId',
            render: (p) => (p ? `${p.name} (${p.barcode})` : '-'),
          },
          {
            title: 'SL đề xuất',
            dataIndex: 'requestedQuantity',
            key: 'requestedQuantity',
            align: 'right',
          },
          {
            title: 'Trạng thái',
            dataIndex: 'status',
            key: 'status',
            render: (status) => {
              if (status === 'PENDING') return <Tag color="gold">Chờ Kiểm kho</Tag>;
              if (status === 'FULFILLED') return <Tag color="green">Đã nhập bổ sung</Tag>;
              return <Tag color="red">Từ chối</Tag>;
            },
          },
          {
            title: 'Phản hồi từ Kiểm kho',
            key: 'resolution',
            render: (_, record) => (
              <div style={{ fontSize: 12 }}>
                {record.fulfilledBy?.username && (
                  <div>
                    <strong>{record.fulfilledBy.username}</strong>
                    {record.fulfilledBatchCode && ` - Lô: ${record.fulfilledBatchCode}`}
                  </div>
                )}
                <div>{record.resolutionNote || record.note || '-'}</div>
              </div>
            ),
          },
          {
            title: 'Thời gian',
            dataIndex: 'createdAt',
            key: 'createdAt',
            render: (v) => (v ? new Date(v).toLocaleString('vi-VN') : '-'),
          },
        ]}
      />
    </Modal>
  );
}
